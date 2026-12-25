package com.mustafagoktas.sweepeat;

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // WebView hata ayıklama modunu zorla aktif ediyoruz
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT) {
            WebView.setWebContentsDebuggingEnabled(true);
        }

        // System bars, handled natively (December 2026).
        // Before, the page measured the status bar itself through CSS safe-area values. The
        // status-bar plugin puts the app under the bar at start-up, and on some phones those
        // values came through as 0, so the header sat under the clock. Now the app always
        // draws edge to edge and the WebView's parent gets the bars' height as padding, on
        // every Android version. SystemBars' own inset handling is off (capacitor.config.ts),
        // so the page sees no insets and needs no safe-area padding of its own.
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setAppearanceLightStatusBars(true);
        bars.setAppearanceLightNavigationBars(true);

        WebView webView = bridge.getWebView();
        View host = (View) webView.getParent();
        // The strips behind the status bar and the navigation keys: white like the header
        // and the bottom tab bar.
        host.setBackgroundColor(Color.WHITE);
        ViewCompat.setOnApplyWindowInsetsListener(host, (v, insets) -> {
            Insets sys = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            v.setPadding(sys.left, sys.top, sys.right, Math.max(sys.bottom, ime.bottom));
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(host);
    }
}
