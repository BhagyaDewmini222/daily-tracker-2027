package com.my2027.witchcat;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LukaSpeechPlugin.class);
        super.onCreate(savedInstanceState);
        // Allow async AI voice playback without WebView user-gesture expiry!
        try {
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false);
            }
        } catch (Exception ignored) {
            // ignore
        }
    }
}
