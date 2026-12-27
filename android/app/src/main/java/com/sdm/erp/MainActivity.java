package com.sdm.erp;

import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private static final int LIGHT_BG = Color.parseColor("#F5F5F7");
    private static final int DARK_BG = Color.parseColor("#161617");

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        EdgeToEdge.enable(this);
        super.onCreate(savedInstanceState);

        // Apply exact safe-area padding (status bar, notch, gesture bar, keyboard)
        // so phone UI never overlaps system bars on any Android version.
        View rootView = findViewById(android.R.id.content);
        if (rootView != null) {
            ViewCompat.setOnApplyWindowInsetsListener(rootView, (v, windowInsets) -> {
                Insets bars = windowInsets.getInsets(
                    WindowInsetsCompat.Type.systemBars()
                        | WindowInsetsCompat.Type.displayCutout()
                        | WindowInsetsCompat.Type.ime()
                );
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsetsCompat.CONSUMED;
            });
            ViewCompat.requestApplyInsets(rootView);
        }

        // Initial system bar appearance matching device Light / Dark mode
        applySystemBarAppearance(isSystemInDarkMode());

        // Expose lightweight JS bridge so in-app theme switches update native Android bars live
        try {
            if (getBridge() != null && getBridge().getWebView() != null) {
                WebView webView = getBridge().getWebView();
                webView.addJavascriptInterface(new ThemeBridge(), "SDMNativeTheme");
            }
        } catch (Exception ignored) {
            // Safe fallback if bridge isn't initialized yet
        }
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        boolean dark = (newConfig.uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        applySystemBarAppearance(dark);
    }

    private boolean isSystemInDarkMode() {
        int mask = getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        return mask == Configuration.UI_MODE_NIGHT_YES;
    }

    private void applySystemBarAppearance(boolean isDark) {
        runOnUiThread(() -> {
            Window window = getWindow();
            if (window == null) return;
            int bg = isDark ? DARK_BG : LIGHT_BG;

            View rootView = findViewById(android.R.id.content);
            if (rootView != null) {
                rootView.setBackgroundColor(bg);
            }
            window.getDecorView().setBackgroundColor(bg);

            WindowInsetsControllerCompat controller = new WindowInsetsControllerCompat(window, window.getDecorView());
            // Light mode needs DARK icons; Dark mode needs LIGHT icons
            controller.setAppearanceLightStatusBars(!isDark);
            controller.setAppearanceLightNavigationBars(!isDark);
        });
    }

    private class ThemeBridge {
        @JavascriptInterface
        public void setSystemBars(boolean isDark) {
            applySystemBarAppearance(isDark);
        }
    }
}
