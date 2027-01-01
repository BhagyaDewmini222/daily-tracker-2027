package com.my2027.witchcat;

import android.Manifest;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Self-Healing Native Android Background Speech Recognizer for Luka.
 * - Runs 100% silently in the background (ZERO Google popup dialog!).
 * - Uses ONLY clean, rock-solid standard Android RecognizerIntent extras (removing unstable
 *   API-34 cloud language-switch flags that trigger false ERROR_NETWORK on Google Speech Services!).
 * - 4-Stage Automatic Recovery Cascade (if a phone/network hits ERROR_NETWORK / ERROR_SERVER /
 *   missing language pack, transparently falls back in ~180ms without bothering the user):
 *     Stage 0: Clean bilingual `si-LK` on standard SpeechRecognizer (hears Sinhala + English!)
 *     Stage 1: Clean `en-US` on standard SpeechRecognizer
 *     Stage 2: Offline-preferred (`EXTRA_PREFER_OFFLINE = true`) on standard SpeechRecognizer
 *     Stage 3: Android 12+ On-Device SpeechRecognizer (`createOnDeviceSpeechRecognizer`)
 * - Streams live partial words (`lukaPartial`) & live voice loudness (`lukaVoiceLevel`).
 */
@CapacitorPlugin(
    name = "LukaSpeech",
    permissions = {
        @Permission(strings = { Manifest.permission.RECORD_AUDIO }, alias = "microphone")
    }
)
public class LukaSpeechPlugin extends Plugin {

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final ExecutorService httpPool = Executors.newCachedThreadPool();
    private SpeechRecognizer recognizer;
    private PluginCall activeCall;
    private boolean isListening = false;
    private int currentStage = 0;
    private String primaryLocale = "si-LK";
    private String fallbackLocale = "en-US";
    private String activeLocale = "si-LK";
    private String lastPartialText = "";

    /**
     * Direct Native Android HTTPS JSON POST for Luka's NVIDIA NIM AI Brain.
     * - 100% immune to WebView CORS blocks and CapacitorHttp JSValue serialization quirks!
     * - Sends exact UTF-8 JSON bytes on a background thread and returns `{ status, body }`.
     */
    @PluginMethod
    public void postJson(PluginCall call) {
        final String urlStr = call.getString("url", "");
        final String apiKey = call.getString("apiKey", "");
        final String bodyJson = call.getString("bodyJson", "");
        final int timeoutMs = call.getInt("timeoutMs", 25000);

        if (urlStr == null || !urlStr.startsWith("https://")) {
            call.reject("Invalid HTTPS URL");
            return;
        }

        httpPool.execute(() -> {
            HttpURLConnection conn = null;
            try {
                URL url = new URL(urlStr);
                conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("POST");
                conn.setConnectTimeout(timeoutMs);
                conn.setReadTimeout(timeoutMs);
                conn.setDoInput(true);
                conn.setDoOutput(true);
                conn.setUseCaches(false);
                conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
                conn.setRequestProperty("Accept", "application/json");
                if (apiKey != null && !apiKey.isEmpty()) {
                    conn.setRequestProperty("Authorization", "Bearer " + apiKey);
                }

                byte[] payload = (bodyJson != null ? bodyJson : "{}").getBytes(StandardCharsets.UTF_8);
                conn.setFixedLengthStreamingMode(payload.length);
                try (OutputStream os = conn.getOutputStream()) {
                    os.write(payload);
                    os.flush();
                }

                int status = conn.getResponseCode();
                InputStream stream = (status >= 200 && status < 400) ? conn.getInputStream() : conn.getErrorStream();
                StringBuilder sb = new StringBuilder();
                if (stream != null) {
                    try (BufferedReader br = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
                        String line;
                        while ((line = br.readLine()) != null) {
                            sb.append(line);
                        }
                    }
                }

                JSObject res = new JSObject();
                res.put("status", status);
                res.put("body", sb.toString());
                call.resolve(res);
            } catch (Exception ex) {
                String msg = ex.getClass().getSimpleName() + ": " + (ex.getMessage() != null ? ex.getMessage() : "network error");
                call.reject(msg);
            } finally {
                if (conn != null) {
                    conn.disconnect();
                }
            }
        });
    }

    @PluginMethod
    public void available(PluginCall call) {
        boolean std = SpeechRecognizer.isRecognitionAvailable(getContext());
        boolean onDevice = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            onDevice = SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext());
        }
        JSObject ret = new JSObject();
        ret.put("available", std || onDevice);
        ret.put("onDevice", onDevice);
        call.resolve(ret);
    }

    @PluginMethod
    public void checkPermissions(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("microphone", getPermissionState("microphone").toString());
        call.resolve(ret);
    }

    @PluginMethod
    public void requestPermissions(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) {
            JSObject ret = new JSObject();
            ret.put("microphone", "granted");
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("microphone", call, "micPermissionCallback");
    }

    @PermissionCallback
    private void micPermissionCallback(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("microphone", getPermissionState("microphone").toString());
        call.resolve(ret);
    }

    @PluginMethod
    public void startBilingual(PluginCall call) {
        boolean std = SpeechRecognizer.isRecognitionAvailable(getContext());
        boolean onDevice = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
            SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext());
        if (!std && !onDevice) {
            call.reject("Speech recognition service is not available on this phone.");
            return;
        }
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            call.reject("Microphone permission is needed.");
            return;
        }

        primaryLocale = call.getString("primaryLanguage", "si-LK");
        fallbackLocale = call.getString("fallbackLanguage", "en-US");
        currentStage = std ? 0 : 3;
        lastPartialText = "";
        activeCall = call;

        startStage(currentStage);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        mainHandler.post(() -> {
            try {
                if (recognizer != null && isListening) {
                    recognizer.stopListening();
                }
            } catch (Exception ignored) {
                // ignore
            }
            isListening = false;
            emitState("stopped");
            if (activeCall != null) {
                if (!lastPartialText.isEmpty()) {
                    JSObject res = new JSObject();
                    JSArray arr = new JSArray();
                    arr.put(lastPartialText);
                    res.put("matches", arr);
                    res.put("language", activeLocale);
                    activeCall.resolve(res);
                } else {
                    activeCall.reject("Listening stopped.");
                }
                activeCall = null;
            }
            call.resolve();
        });
    }

    private void startStage(final int stage) {
        mainHandler.post(() -> {
            if (activeCall == null) return;
            try {
                destroyRecognizer();

                boolean useOnDevice = false;
                boolean preferOffline = false;
                String locale = primaryLocale;

                if (stage == 0) {
                    locale = primaryLocale; // Clean bilingual si-LK
                } else if (stage == 1) {
                    locale = fallbackLocale; // Clean en-US
                } else if (stage == 2) {
                    locale = fallbackLocale;
                    preferOffline = true; // Offline speech pack fallback
                } else if (stage == 3 && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    if (SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext())) {
                        locale = fallbackLocale;
                        useOnDevice = true; // Android 12+ On-Device Recognizer (zero cloud needed!)
                    } else {
                        failActiveCall("Speech service unavailable — try typing to Luka!");
                        return;
                    }
                } else {
                    failActiveCall("Couldn't connect to phone speech service — try typing to Luka!");
                    return;
                }

                if (useOnDevice && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    recognizer = SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext());
                } else {
                    recognizer = SpeechRecognizer.createSpeechRecognizer(getContext());
                }

                recognizer.setRecognitionListener(new LukaListener(stage));

                // Keep RecognizerIntent 100% clean & standard so Google Speech Services NEVER rejects with false ERROR_NETWORK!
                Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, locale);
                intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5);
                intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
                intent.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getActivity().getPackageName());
                if (preferOffline && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
                }

                activeLocale = locale;
                currentStage = stage;
                isListening = true;
                recognizer.startListening(intent);
                emitState("ready");
            } catch (Exception ex) {
                isListening = false;
                if (stage < 3) {
                    scheduleNextStage(stage + 1);
                } else {
                    failActiveCall(ex.getMessage() != null ? ex.getMessage() : "Could not start microphone.");
                }
            }
        });
    }

    private void scheduleNextStage(final int nextStage) {
        destroyRecognizer();
        mainHandler.postDelayed(() -> {
            if (activeCall != null) {
                startStage(nextStage);
            }
        }, 180L);
    }

    private void failActiveCall(String message) {
        isListening = false;
        emitState("stopped");
        if (activeCall != null) {
            activeCall.reject(message);
            activeCall = null;
        }
    }

    private void destroyRecognizer() {
        if (recognizer != null) {
            try {
                recognizer.cancel();
                recognizer.destroy();
            } catch (Exception ignored) {
                // ignore
            }
            recognizer = null;
        }
    }

    private void emitState(String status) {
        JSObject data = new JSObject();
        data.put("status", status);
        data.put("language", activeLocale);
        data.put("stage", currentStage);
        notifyListeners("listeningState", data);
    }

    private class LukaListener implements RecognitionListener {

        private final int stageAtStart;

        LukaListener(int stageAtStart) {
            this.stageAtStart = stageAtStart;
        }

        @Override
        public void onReadyForSpeech(Bundle params) {
            emitState("ready");
        }

        @Override
        public void onBeginningOfSpeech() {
            emitState("started");
        }

        @Override
        public void onRmsChanged(float rmsdB) {
            JSObject data = new JSObject();
            data.put("rms", Math.max(0f, Math.min(12f, rmsdB)));
            notifyListeners("lukaVoiceLevel", data);
        }

        @Override
        public void onBufferReceived(byte[] buffer) {}

        @Override
        public void onEndOfSpeech() {
            isListening = false;
            emitState("stopped");
        }

        @Override
        public void onError(int error) {
            isListening = false;

            // 1. Rescue any clear partial phrase already heard before timeout/no-match/network blip!
            if (!lastPartialText.isEmpty() && activeCall != null) {
                JSObject res = new JSObject();
                JSArray arr = new JSArray();
                arr.put(lastPartialText);
                res.put("matches", arr);
                res.put("language", activeLocale);
                activeCall.resolve(res);
                activeCall = null;
                emitState("stopped");
                return;
            }

            // 2. Self-heal transparently across Stages 0 -> 1 -> 2 -> 3 on network/server/locale errors!
            boolean recoverable =
                error == SpeechRecognizer.ERROR_NETWORK ||
                error == SpeechRecognizer.ERROR_NETWORK_TIMEOUT ||
                error == SpeechRecognizer.ERROR_SERVER ||
                error == SpeechRecognizer.ERROR_CLIENT ||
                error == SpeechRecognizer.ERROR_RECOGNIZER_BUSY ||
                error == 12 || // ERROR_LANGUAGE_NOT_SUPPORTED
                error == 13;   // ERROR_LANGUAGE_UNAVAILABLE

            if (recoverable && stageAtStart < 3 && activeCall != null) {
                int next = stageAtStart + 1;
                if (next == 3 && Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
                    failActiveCall(mapError(error));
                    return;
                }
                scheduleNextStage(next);
                return;
            }

            failActiveCall(mapError(error));
        }

        @Override
        public void onResults(Bundle results) {
            isListening = false;
            emitState("stopped");
            ArrayList<String> matches = results != null
                ? results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                : null;
            if ((matches == null || matches.isEmpty()) && !lastPartialText.isEmpty()) {
                matches = new ArrayList<>();
                matches.add(lastPartialText);
            }
            if (activeCall != null) {
                if (matches != null && !matches.isEmpty()) {
                    JSObject res = new JSObject();
                    res.put("matches", new JSArray(matches));
                    res.put("language", activeLocale);
                    activeCall.resolve(res);
                } else {
                    activeCall.reject("Didn't catch that — tap 🎤 and speak again!");
                }
                activeCall = null;
            }
        }

        @Override
        public void onPartialResults(Bundle partialResults) {
            ArrayList<String> matches = partialResults != null
                ? partialResults.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                : null;
            if (matches != null && !matches.isEmpty()) {
                String text = matches.get(0);
                if (text != null && !text.trim().isEmpty()) {
                    lastPartialText = text.trim();
                    JSObject data = new JSObject();
                    data.put("text", lastPartialText);
                    data.put("matches", new JSArray(matches));
                    notifyListeners("lukaPartial", data);
                }
            }
        }

        @Override
        public void onEvent(int eventType, Bundle params) {}

        private String mapError(int code) {
            switch (code) {
                case SpeechRecognizer.ERROR_NO_MATCH:
                    return "Luka didn't catch that — speak a bit closer!";
                case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                    return "Didn't hear voice yet — tap 🎤 and speak!";
                case SpeechRecognizer.ERROR_NETWORK:
                case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
                    return "Phone Google Speech service couldn't connect (err " + code + ") — check Google app network or type to Luka!";
                case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                    return "Microphone permission is needed.";
                case SpeechRecognizer.ERROR_RECOGNIZER_BUSY:
                    return "Mic is busy — wait a second and tap 🎤 again!";
                default:
                    return "Speech hiccup (err " + code + ") — tap 🎤 to try again!";
            }
        }
    }

    @Override
    protected void handleOnDestroy() {
        destroyRecognizer();
        httpPool.shutdownNow();
        super.handleOnDestroy();
    }
}
