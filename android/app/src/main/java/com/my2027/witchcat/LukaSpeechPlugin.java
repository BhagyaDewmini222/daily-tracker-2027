package com.my2027.witchcat;

import android.Manifest;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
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
import java.util.ArrayList;

/**
 * Custom Native Android Bilingual Background Speech Recognizer for Luka.
 * - Runs 100% silently in the background (ZERO Google popup dialog!).
 * - Simultaneously recognizes Sinhala (si-LK) AND English (en-US / en-LK) using Android's
 *   multi-language extras + Android 14+ automatic language detection & switching.
 * - Streams real-time partial transcripts (`lukaPartial`) and live mic loudness (`lukaVoiceLevel`)
 *   so Luka's mini-figure ears and soundwaves react live to your voice!
 * - Automatically falls back from `si-LK` to `en-US` if a phone lacks the Sinhala recognizer pack.
 */
@CapacitorPlugin(
    name = "LukaSpeech",
    permissions = {
        @Permission(strings = { Manifest.permission.RECORD_AUDIO }, alias = "microphone")
    }
)
public class LukaSpeechPlugin extends Plugin {

    private SpeechRecognizer recognizer;
    private PluginCall activeCall;
    private boolean isListening = false;
    private boolean triedFallback = false;
    private String lastPartialText = "";
    private String activeLocale = "si-LK";
    private String detectedLangTag = "";

    @PluginMethod
    public void available(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("available", SpeechRecognizer.isRecognitionAvailable(getContext()));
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
        if (!SpeechRecognizer.isRecognitionAvailable(getContext())) {
            call.reject("Speech recognition service is not available on this device.");
            return;
        }
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            call.reject("Microphone permission is needed.");
            return;
        }

        // Default primary = "si-LK" with additional ["en-US", "en-LK", "si-LK"] because
        // Google's Sri Lankan recognizer handles BOTH Sinhala & English code-switching!
        final String primary = call.getString("primaryLanguage", "si-LK");
        final String fallback = call.getString("fallbackLanguage", "en-US");

        triedFallback = false;
        lastPartialText = "";
        detectedLangTag = "";
        activeLocale = primary;
        activeCall = call;

        startInternal(primary, fallback);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getBridge().getWebView().post(() -> {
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
                    res.put("detectedLanguage", detectedLangTag);
                    activeCall.resolve(res);
                } else {
                    activeCall.reject("Listening stopped.");
                }
                activeCall = null;
            }
            call.resolve();
        });
    }

    private void startInternal(final String primaryLang, final String fallbackLang) {
        getBridge().getWebView().post(() -> {
            try {
                destroyRecognizer();
                recognizer = SpeechRecognizer.createSpeechRecognizer(getActivity());
                recognizer.setRecognitionListener(new LukaListener(fallbackLang));

                Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, primaryLang);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, primaryLang);
                intent.putExtra(RecognizerIntent.EXTRA_ONLY_RETURN_LANGUAGE_PREFERENCE, false);
                intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5);
                intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
                intent.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getActivity().getPackageName());

                // Multi-language bilingual hints supported by Google Speech Services across Android 7–15!
                intent.putExtra(
                    "android.speech.extra.EXTRA_ADDITIONAL_LANGUAGES",
                    new String[] { "en-US", "si-LK", "en-LK" }
                );

                // Generous natural speaking pauses so Sinhala/English sentences aren't cut off mid-thought
                intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 1900L);
                intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 1500L);
                intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS, 1200L);

                // Android 14+ (API 34+) official live language detection & automatic switching!
                if (Build.VERSION.SDK_INT >= 34) {
                    ArrayList<String> allowed = new ArrayList<>();
                    allowed.add("si-LK");
                    allowed.add("en-US");
                    intent.putExtra("android.speech.extra.ENABLE_LANGUAGE_DETECTION", true);
                    intent.putStringArrayListExtra("android.speech.extra.LANGUAGE_DETECTION_ALLOWED_LANGUAGES", allowed);
                    intent.putExtra("android.speech.extra.ENABLE_LANGUAGE_SWITCH", "high_precision");
                    intent.putStringArrayListExtra("android.speech.extra.LANGUAGE_SWITCH_ALLOWED_LANGUAGES", allowed);
                }

                activeLocale = primaryLang;
                isListening = true;
                recognizer.startListening(intent);
                emitState("ready");
            } catch (Exception ex) {
                isListening = false;
                if (activeCall != null) {
                    activeCall.reject(ex.getMessage() != null ? ex.getMessage() : "Could not start microphone.");
                    activeCall = null;
                }
            }
        });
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
        notifyListeners("listeningState", data);
    }

    private class LukaListener implements RecognitionListener {

        private final String fallbackLang;

        LukaListener(String fallbackLang) {
            this.fallbackLang = fallbackLang;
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
        public void onLanguageDetection(Bundle results) {
            if (results != null) {
                String lang = results.getString("detected_language", "");
                if (lang != null && !lang.isEmpty()) {
                    detectedLangTag = lang;
                }
            }
        }

        @Override
        public void onError(int error) {
            isListening = false;

            // If we already captured a clear partial phrase right before timeout/no-match, deliver it!
            if (
                (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) &&
                !lastPartialText.isEmpty() &&
                activeCall != null
            ) {
                JSObject res = new JSObject();
                JSArray arr = new JSArray();
                arr.put(lastPartialText);
                res.put("matches", arr);
                res.put("language", activeLocale);
                res.put("detectedLanguage", detectedLangTag);
                activeCall.resolve(res);
                activeCall = null;
                emitState("stopped");
                return;
            }

            // If Sinhala recognizer pack is unavailable on this phone, transparently retry with en-US!
            boolean langPackError = (error == 12 || error == 13); // ERROR_LANGUAGE_NOT_SUPPORTED / UNAVAILABLE
            if (langPackError && !triedFallback && fallbackLang != null && !fallbackLang.equals(activeLocale)) {
                triedFallback = true;
                startInternal(fallbackLang, null);
                return;
            }

            emitState("stopped");
            if (activeCall != null) {
                activeCall.reject(mapError(error));
                activeCall = null;
            }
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
                    res.put("detectedLanguage", detectedLangTag);
                    activeCall.resolve(res);
                } else {
                    activeCall.reject("Didn't catch that — speak again!");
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
                    return "Luka didn't catch that — try speaking a bit closer!";
                case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                    return "Didn't hear voice yet — tap 🎤 and speak!";
                case SpeechRecognizer.ERROR_NETWORK:
                case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
                    return "Voice recognition needs internet — check connection!";
                case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                    return "Microphone permission is needed.";
                case SpeechRecognizer.ERROR_RECOGNIZER_BUSY:
                    return "Mic is busy — wait a second and tap 🎤 again!";
                default:
                    return "Couldn't hear clearly — tap 🎤 to try again!";
            }
        }
    }

    @Override
    protected void handleOnDestroy() {
        destroyRecognizer();
        super.handleOnDestroy();
    }
}
