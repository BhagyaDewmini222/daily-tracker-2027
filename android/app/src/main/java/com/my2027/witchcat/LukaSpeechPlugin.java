package com.my2027.witchcat;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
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
import java.util.Iterator;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Unified Native Android Engine for Luka:
 * 1. Self-Healing 4-Stage Background Speech Recognizer (ZERO Google popup, releases mic immediately on finish!).
 * 2. Direct Native Speaker Chipmunk TTS (`speakChipmunk`) with `USAGE_MEDIA` AudioAttributes,
 *    AudioFocus management, post-mic audio settle, and automatic locale waterfall so Luka ALWAYS has sound!
 * 3. Direct Native HTTPS JSON POST (`postJson`) bypassing WebView CORS for NVIDIA NIM AI.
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
    private final Map<String, TtsAttempt> pendingTtsAttempts = new ConcurrentHashMap<>();

    private static class TtsAttempt {
        final PluginCall call;
        final String text;
        final String lang;
        final float pitch;
        final float rate;
        final boolean isRetry;
        final String voiceUsed;

        TtsAttempt(PluginCall call, String text, String lang, float pitch, float rate, boolean isRetry, String voiceUsed) {
            this.call = call;
            this.text = text;
            this.lang = lang;
            this.pitch = pitch;
            this.rate = rate;
            this.isRetry = isRetry;
            this.voiceUsed = voiceUsed;
        }
    }

    private SpeechRecognizer recognizer;
    private PluginCall activeCall;
    private boolean isListening = false;
    private int currentStage = 0;
    private String primaryLocale = "si-LK";
    private String fallbackLocale = "en-US";
    private String activeLocale = "si-LK";
    private String lastPartialText = "";
    private long lastMicEndedAtMs = 0L;

    private TextToSpeech nativeTts;
    private volatile boolean ttsReady = false;
    private AudioManager audioManager;
    private AudioFocusRequest focusRequest;

    @Override
    public void load() {
        super.load();
        audioManager = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        initNativeTts(null);
    }

    private void initNativeTts(final Runnable onReadyCallback) {
        mainHandler.post(() -> {
            if (nativeTts != null && ttsReady) {
                if (onReadyCallback != null) onReadyCallback.run();
                return;
            }
            try {
                if (nativeTts != null) {
                    try {
                        nativeTts.shutdown();
                    } catch (Exception ignored) {}
                    nativeTts = null;
                }
                ttsReady = false;
                nativeTts = new TextToSpeech(getContext().getApplicationContext(), status -> {
                    ttsReady = (status == TextToSpeech.SUCCESS);
                    if (ttsReady && nativeTts != null) {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                            AudioAttributes attrs = new AudioAttributes.Builder()
                                .setUsage(AudioAttributes.USAGE_MEDIA)
                                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                                .build();
                            nativeTts.setAudioAttributes(attrs);
                        }
                        nativeTts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                            @Override
                            public void onStart(String utteranceId) {}

                            @Override
                            public void onDone(String utteranceId) {
                                abandonAudioFocus();
                                TtsAttempt att = pendingTtsAttempts.remove(utteranceId);
                                if (att != null && att.call != null) {
                                    JSObject out = new JSObject();
                                    out.put("ok", true);
                                    out.put("voice", att.voiceUsed);
                                    out.put("retried", att.isRetry);
                                    att.call.resolve(out);
                                }
                            }

                            @Override
                            public void onError(String utteranceId) {
                                handleTtsUtteranceError(utteranceId, -1);
                            }

                            @Override
                            public void onError(String utteranceId, int errorCode) {
                                handleTtsUtteranceError(utteranceId, errorCode);
                            }
                        });
                    }
                    if (onReadyCallback != null) {
                        mainHandler.post(onReadyCallback);
                    }
                });
            } catch (Exception ignored) {
                ttsReady = false;
                if (onReadyCallback != null) mainHandler.post(onReadyCallback);
            }
        });
    }

    private void requestMediaAudioFocus() {
        if (audioManager == null) return;
        try {
            // Reset audio mode to NORMAL in case SpeechRecognizer left routing in communication/earpiece mode!
            if (audioManager.getMode() != AudioManager.MODE_NORMAL) {
                audioManager.setMode(AudioManager.MODE_NORMAL);
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build();
                focusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                    .setAudioAttributes(attrs)
                    .setWillPauseWhenDucked(false)
                    .build();
                audioManager.requestAudioFocus(focusRequest);
            } else {
                audioManager.requestAudioFocus(null, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK);
            }
        } catch (Exception ignored) {}
    }

    private void abandonAudioFocus() {
        if (audioManager == null) return;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && focusRequest != null) {
                audioManager.abandonAudioFocusRequest(focusRequest);
                focusRequest = null;
            }
        } catch (Exception ignored) {}
    }

    private void handleTtsUtteranceError(String utteranceId, int errorCode) {
        TtsAttempt att = pendingTtsAttempts.remove(utteranceId);
        if (att == null || att.call == null) {
            abandonAudioFocus();
            return;
        }
        // CRITICAL: If custom male voice or high pitch failed asynchronously (e.g. voice data error),
        // IMMEDIATELY retry with the phone's guaranteed-installed default voice at 1.58x chipmunk pitch!
        if (!att.isRetry && nativeTts != null && ttsReady) {
            mainHandler.post(() -> {
                try {
                    applyBestTtsLocale(nativeTts, att.lang);
                    nativeTts.setPitch(1.58f);
                    nativeTts.setSpeechRate(Math.max(0.84f, att.rate));
                    String retryId = "luka_retry_" + System.currentTimeMillis();
                    pendingTtsAttempts.put(retryId, new TtsAttempt(att.call, att.text, att.lang, 1.58f, att.rate, true, "default-retry"));
                    int r = speakWithBundle(nativeTts, att.text, retryId);
                    if (r != TextToSpeech.SUCCESS) {
                        pendingTtsAttempts.remove(retryId);
                        abandonAudioFocus();
                        att.call.reject("Native TTS retry failed (code " + errorCode + ")");
                    }
                } catch (Exception ex) {
                    abandonAudioFocus();
                    att.call.reject("Native TTS retry error: " + ex.getMessage());
                }
            });
            return;
        }
        abandonAudioFocus();
        att.call.reject("Native TTS playback error (code " + errorCode + ")");
    }

    private int speakWithBundle(TextToSpeech engine, String text, String utteranceId) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            Bundle params = new Bundle();
            params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, 1.0f);
            params.putString(TextToSpeech.Engine.KEY_PARAM_STREAM, String.valueOf(AudioManager.STREAM_MUSIC));
            return engine.speak(text, TextToSpeech.QUEUE_FLUSH, params, utteranceId);
        }
        return engine.speak(text, TextToSpeech.QUEUE_FLUSH, null);
    }

    /**
     * Picks an ACTUALLY INSTALLED local MALE voice on Android TTS when available and pitches it up (~1.74x) —
     * the exact classic "Alvin & the Chipmunks" boy-chipmunk studio effect!
     * Strictly skips any uninstalled (`notInstalled`) or network-only voice so playback NEVER silently fails!
     */
    private String selectBoyChipmunkVoice(TextToSpeech engine, Locale targetLocale) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.LOLLIPOP || engine == null || targetLocale == null) {
            return "default";
        }
        try {
            Set<Voice> voices = engine.getVoices();
            if (voices == null || voices.isEmpty()) return "default";

            String wantLang = targetLocale.getLanguage().toLowerCase(Locale.ROOT);
            Voice bestVoice = null;
            int bestScore = -1;

            for (Voice v : voices) {
                if (v == null || v.getLocale() == null) continue;
                String vLang = v.getLocale().getLanguage().toLowerCase(Locale.ROOT);
                if (!vLang.equals(wantLang)) continue;

                // CRITICAL: Skip uninstalled voices (`notInstalled`) and network-only voices that fail silently!
                Set<String> features = v.getFeatures();
                if (features != null && (features.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED) || features.contains("notInstalled"))) {
                    continue;
                }
                if (v.isNetworkConnectionRequired()) {
                    continue;
                }

                String name = v.getName() != null ? v.getName().toLowerCase(Locale.ROOT) : "";
                boolean isMale =
                    name.contains("male") ||
                    name.contains("boy") ||
                    name.contains("-tpd-") ||
                    name.contains("-iom-") ||
                    name.contains("-iol-") ||
                    name.contains("-iob-") ||
                    name.contains("-rjs-") ||
                    name.contains("-gbd-") ||
                    name.contains("-gbb-") ||
                    name.contains("-fis-") ||
                    name.contains("-sfg-") ||
                    name.contains("#male");

                if (!isMale) continue;

                int score = 20;
                if (v.getLocale().getCountry().equalsIgnoreCase(targetLocale.getCountry())) score += 6;
                if (v.getQuality() >= Voice.QUALITY_NORMAL) score += 3;

                if (score > bestScore) {
                    bestScore = score;
                    bestVoice = v;
                }
            }

            if (bestVoice != null) {
                int res = engine.setVoice(bestVoice);
                if (res == TextToSpeech.SUCCESS) {
                    return bestVoice.getName() != null ? bestVoice.getName() : "male-local";
                }
            }
        } catch (Exception ignored) {
            // Keep default installed locale voice safely
        }
        return "default";
    }

    private Locale applyBestTtsLocale(TextToSpeech engine, String requestedTag) {
        Locale[] candidates = new Locale[] {
            Locale.forLanguageTag(requestedTag != null && !requestedTag.isEmpty() ? requestedTag : "en-US"),
            Locale.US,
            Locale.UK,
            Locale.getDefault(),
        };
        for (Locale loc : candidates) {
            if (loc == null) continue;
            try {
                int avail = engine.isLanguageAvailable(loc);
                if (avail >= TextToSpeech.LANG_AVAILABLE) {
                    engine.setLanguage(loc);
                    return loc;
                }
            } catch (Exception ignored) {}
        }
        Locale def = Locale.getDefault();
        try {
            engine.setLanguage(def);
        } catch (Exception ignored) {}
        return def;
    }

    private String stripBrokenSurrogates(String raw) {
        if (raw == null || raw.isEmpty()) return "";
        StringBuilder sb = new StringBuilder(raw.length());
        for (int i = 0; i < raw.length(); i++) {
            char ch = raw.charAt(i);
            if (Character.isSurrogate(ch)) {
                sb.append(' ');
            } else {
                sb.append(ch);
            }
        }
        return sb.toString().replaceAll("\\s+", " ").trim();
    }

    /**
     * Direct Native Android Boy-Chipmunk ("Alvin") Speaker TTS (`USAGE_MEDIA` + AudioFocus + Male Voice Pitch-Shift).
     */
    @PluginMethod
    public void speakChipmunk(PluginCall call) {
        final String text = stripBrokenSurrogates(call.getString("text", ""));
        final String lang = call.getString("lang", "en-US");
        final float pitch = Math.max(0.5f, Math.min(2.0f, call.getFloat("pitch", 1.74f)));
        final float rate = Math.max(0.4f, Math.min(2.0f, call.getFloat("rate", 0.88f)));

        if (text.isEmpty()) {
            JSObject out = new JSObject();
            out.put("ok", false);
            call.resolve(out);
            return;
        }

        // Wait briefly if mic JUST closed so Android Audio HAL finishes switching back to speaker!
        long sinceMic = System.currentTimeMillis() - lastMicEndedAtMs;
        long delayMs = (sinceMic >= 0 && sinceMic < 260L) ? (260L - sinceMic) : 0L;

        Runnable doSpeak = () -> {
            if (nativeTts == null || !ttsReady) {
                call.reject("Android TTS engine not ready");
                return;
            }
            try {
                if (!isListening && recognizer != null) {
                    destroyRecognizer();
                }
                requestMediaAudioFocus();
                Locale chosenLoc = applyBestTtsLocale(nativeTts, lang);
                String voiceUsed = selectBoyChipmunkVoice(nativeTts, chosenLoc);
                nativeTts.setPitch(pitch);
                nativeTts.setSpeechRate(rate);

                String uttId = "luka_utt_" + System.currentTimeMillis();
                for (String k : pendingTtsAttempts.keySet()) {
                    TtsAttempt prev = pendingTtsAttempts.remove(k);
                    if (prev != null && prev.call != null) {
                        JSObject stopped = new JSObject();
                        stopped.put("ok", true);
                        prev.call.resolve(stopped);
                    }
                }
                pendingTtsAttempts.put(uttId, new TtsAttempt(call, text, lang, pitch, rate, false, voiceUsed));

                int result = speakWithBundle(nativeTts, text, uttId);

                // Immediate fallback retry with default installed voice if speak() rejected synchronously!
                if (result != TextToSpeech.SUCCESS) {
                    applyBestTtsLocale(nativeTts, lang);
                    nativeTts.setPitch(1.58f);
                    nativeTts.setSpeechRate(0.90f);
                    pendingTtsAttempts.put(uttId, new TtsAttempt(call, text, lang, 1.58f, 0.90f, true, "default-sync-retry"));
                    result = speakWithBundle(nativeTts, text, uttId);
                }

                if (result != TextToSpeech.SUCCESS) {
                    pendingTtsAttempts.remove(uttId);
                    abandonAudioFocus();
                    call.reject("Android TTS speak() returned error " + result);
                }
            } catch (Exception ex) {
                abandonAudioFocus();
                call.reject(ex.getMessage() != null ? ex.getMessage() : "TTS failed");
            }
        };

        mainHandler.postDelayed(() -> {
            if (nativeTts == null || !ttsReady) {
                initNativeTts(doSpeak);
            } else {
                doSpeak.run();
            }
        }, delayMs);
    }

    @PluginMethod
    public void stopSpeaking(PluginCall call) {
        mainHandler.post(() -> {
            try {
                if (nativeTts != null) {
                    nativeTts.stop();
                }
                abandonAudioFocus();
                for (String k : pendingTtsAttempts.keySet()) {
                    TtsAttempt prev = pendingTtsAttempts.remove(k);
                    if (prev != null && prev.call != null) {
                        JSObject stopped = new JSObject();
                        stopped.put("ok", true);
                        prev.call.resolve(stopped);
                    }
                }
            } catch (Exception ignored) {}
            call.resolve();
        });
    }

    /**
     * Direct Native Android HTTPS JSON POST for Luka's Multi-Provider AI Brain
     * (NVIDIA NIM, Google Gemini, OpenAI, DeepSeek, Anthropic Claude, xAI Grok).
     * - 100% immune to WebView CORS blocks and CapacitorHttp JSValue serialization quirks!
     * - Supports arbitrary custom headers (`x-api-key`, `x-goog-api-key`, `anthropic-version`, `Authorization`).
     */
    @PluginMethod
    public void postJson(PluginCall call) {
        final String urlStr = call.getString("url", "");
        final String apiKey = call.getString("apiKey", "");
        final JSObject customHeaders = call.getObject("headers");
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

                boolean hasAuthHeader = false;
                if (customHeaders != null) {
                    Iterator<String> it = customHeaders.keys();
                    while (it.hasNext()) {
                        String k = it.next();
                        if (k == null || k.trim().isEmpty()) continue;
                        String v = customHeaders.getString(k, "");
                        if (v != null && !v.isEmpty()) {
                            conn.setRequestProperty(k, v);
                            if (k.equalsIgnoreCase("Authorization") || k.equalsIgnoreCase("x-api-key") || k.equalsIgnoreCase("x-goog-api-key")) {
                                hasAuthHeader = true;
                            }
                        }
                    }
                }
                if (!hasAuthHeader && apiKey != null && !apiKey.isEmpty()) {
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

        // Stop any active TTS cleanly and wait 130ms so Android speaker tail NEVER echoes into the mic!
        boolean wasSpeaking = false;
        if (nativeTts != null) {
            try {
                wasSpeaking = nativeTts.isSpeaking();
                nativeTts.stop();
            } catch (Exception ignored) {}
        }

        primaryLocale = call.getString("primaryLanguage", "si-LK");
        fallbackLocale = call.getString("fallbackLanguage", "en-US");
        currentStage = std ? 0 : 3;
        lastPartialText = "";
        activeCall = call;

        if (wasSpeaking) {
            mainHandler.postDelayed(() -> startStage(currentStage), 140L);
        } else {
            startStage(currentStage);
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        mainHandler.post(() -> {
            isListening = false;
            lastMicEndedAtMs = System.currentTimeMillis();
            destroyRecognizer();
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
                    locale = primaryLocale;
                } else if (stage == 1) {
                    locale = fallbackLocale;
                } else if (stage == 2) {
                    locale = fallbackLocale;
                    preferOffline = true;
                } else if (stage == 3 && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    if (SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext())) {
                        locale = fallbackLocale;
                        useOnDevice = true;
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

                Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, locale);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, locale);
                intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 8);
                intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
                intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 1750L);
                intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 1350L);
                intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS, 2400L);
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
        lastMicEndedAtMs = System.currentTimeMillis();
        destroyRecognizer();
        emitState("stopped");
        if (activeCall != null) {
            activeCall.reject(message);
            activeCall = null;
        }
    }

    private void destroyRecognizer() {
        if (recognizer != null) {
            try {
                recognizer.stopListening();
            } catch (Exception ignored) {}
            try {
                recognizer.cancel();
            } catch (Exception ignored) {}
            try {
                recognizer.destroy();
            } catch (Exception ignored) {}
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
            lastMicEndedAtMs = System.currentTimeMillis();
            emitState("stopped");
        }

        @Override
        public void onError(int error) {
            isListening = false;
            lastMicEndedAtMs = System.currentTimeMillis();

            if (!lastPartialText.isEmpty() && activeCall != null) {
                destroyRecognizer();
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

            boolean recoverable =
                error == SpeechRecognizer.ERROR_NETWORK ||
                error == SpeechRecognizer.ERROR_NETWORK_TIMEOUT ||
                error == SpeechRecognizer.ERROR_SERVER ||
                error == SpeechRecognizer.ERROR_CLIENT ||
                error == SpeechRecognizer.ERROR_RECOGNIZER_BUSY ||
                error == 12 ||
                error == 13;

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
            lastMicEndedAtMs = System.currentTimeMillis();
            // CRITICAL: Immediately destroy SpeechRecognizer so Android releases mic & audio focus for TTS speaker playback!
            destroyRecognizer();
            emitState("stopped");
            ArrayList<String> matches = results != null
                ? results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                : null;
            float[] scores = results != null
                ? results.getFloatArray(SpeechRecognizer.CONFIDENCE_SCORES)
                : null;
            if ((matches == null || matches.isEmpty()) && !lastPartialText.isEmpty()) {
                matches = new ArrayList<>();
                matches.add(lastPartialText);
            }
            if (activeCall != null) {
                if (matches != null && !matches.isEmpty()) {
                    JSObject res = new JSObject();
                    res.put("matches", new JSArray(matches));
                    if (scores != null && scores.length > 0) {
                        JSArray confArr = new JSArray();
                        for (float sc : scores) {
                            try {
                                confArr.put((double) sc);
                            } catch (Exception ignored) {}
                        }
                        res.put("confidences", confArr);
                    }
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
                    String trimmed = text.trim();
                    // Keep the richest captured partial phrase so brief trailing noise never erases spoken words!
                    if (trimmed.length() >= lastPartialText.length() || lastPartialText.isEmpty()) {
                        lastPartialText = trimmed;
                    }
                    JSObject data = new JSObject();
                    data.put("text", trimmed);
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
        abandonAudioFocus();
        if (nativeTts != null) {
            try {
                nativeTts.shutdown();
            } catch (Exception ignored) {}
            nativeTts = null;
        }
        httpPool.shutdownNow();
        super.handleOnDestroy();
    }
}
