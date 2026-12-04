package com.shaktipanchang.app;

import android.Manifest;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebView;

import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.SystemBarStyle;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

import java.io.File;
import java.util.ArrayList;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        setTheme(R.style.AppTheme_NoActionBar);
        EdgeToEdge.enable(
            this,
            SystemBarStyle.dark(Color.TRANSPARENT),
            SystemBarStyle.dark(Color.TRANSPARENT)
        );
        boolean wipeWebCache = clearStaleWebCacheOnce();
        registerPlugin(UmaVoicePlugin.class);
        registerPlugin(UmaDevicePlugin.class);
        registerPlugin(PlayLicensePlugin.class);
        super.onCreate(savedInstanceState);

        WindowInsetsControllerCompat insetsController =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (insetsController != null) {
            insetsController.setAppearanceLightStatusBars(false);
            insetsController.setAppearanceLightNavigationBars(false);
        }

        View contentView = findViewById(android.R.id.content);
        if (contentView != null) {
            android.content.SharedPreferences bootPrefs = getSharedPreferences("shakti_boot", MODE_PRIVATE);
            String savedBarHex = bootPrefs.getString("system_bar_color", "#5c3a21");
            int barColor = Color.parseColor("#5c3a21");
            try {
                barColor = Color.parseColor(savedBarHex);
            } catch (Throwable ignored) {
                barColor = Color.parseColor("#5c3a21");
            }
            contentView.setBackgroundColor(barColor);
            ViewCompat.setOnApplyWindowInsetsListener(contentView, (v, windowInsets) -> {
                Insets bars = windowInsets.getInsets(
                    WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                );
                Insets ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime());
                v.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, ime.bottom));
                return WindowInsetsCompat.CONSUMED;
            });
            ViewCompat.requestApplyInsets(contentView);
        }

        if (wipeWebCache) {
            try {
                WebView webView = getBridge().getWebView();
                if (webView != null) webView.clearCache(true);
            } catch (Throwable ignored) {
                // Cache clearing must not stop the first screen.
            }
        }

        boolean isDebuggable = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        if (!isDebuggable) {
            WebView.setWebContentsDebuggingEnabled(false);
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            ArrayList<String> needed = new ArrayList<>();
            if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                needed.add(Manifest.permission.ACCESS_FINE_LOCATION);
                needed.add(Manifest.permission.ACCESS_COARSE_LOCATION);
            }
            if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                needed.add(Manifest.permission.RECORD_AUDIO);
            }
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                needed.add(Manifest.permission.POST_NOTIFICATIONS);
            }
            if (!needed.isEmpty()) {
                requestPermissions(needed.toArray(new String[0]), 4101);
            }
        }

        // Route Android hardware/gesture Back press into WebView so open modals, pickers,
        // drawers, and sub-screens return cleanly instead of exiting the app.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView webView = null;
                try {
                    if (getBridge() != null) {
                        webView = getBridge().getWebView();
                    }
                } catch (Throwable ignored) {
                    webView = null;
                }
                if (webView == null) {
                    moveTaskToBack(true);
                    return;
                }
                webView.evaluateJavascript(
                    "(function(){try{return typeof window.__shaktiHandleBack==='function'?!!window.__shaktiHandleBack():false;}catch(e){return false;}})()",
                    value -> {
                        if (!"true".equals(value)) {
                            moveTaskToBack(true);
                        }
                    }
                );
            }
        });
    }

    /** Drops only the web cache and service worker. Saved kundali stays. */
    private boolean clearStaleWebCacheOnce() {
        android.content.SharedPreferences prefs = getSharedPreferences("shakti_boot", MODE_PRIVATE);
        if (prefs.getInt("web_cache_gen", 0) >= 19) return false;
        File data = new File(getApplicationInfo().dataDir);
        deleteDir(new File(data, "app_webview/Service Worker"));
        deleteDir(new File(data, "app_webview/Cache"));
        deleteDir(new File(data, "app_webview/Code Cache"));
        deleteDir(new File(data, "app_webview/GPUCache"));
        deleteDir(new File(getCacheDir(), "WebView"));
        prefs.edit().putInt("web_cache_gen", 19).apply();
        return true;
    }

    private void deleteDir(File dir) {
        if (dir == null || !dir.exists()) return;
        File[] children = dir.listFiles();
        if (children != null) {
            for (File child : children) deleteDir(child);
        }
        dir.delete();
    }
}
