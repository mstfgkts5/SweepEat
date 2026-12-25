package com.mustafagoktas.sweepeat;

import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;
import java.util.Locale;

public class MainActivity extends BridgeActivity {

    // Last values sent to the page (dp), so the script only runs when they change.
    private int sentTop = -1;
    private int sentBottom = -1;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // WebView hata ayıklama modunu zorla aktif ediyoruz
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT) {
            WebView.setWebContentsDebuggingEnabled(true);
        }

        // Safe areas, measured here as a fallback (December 2026): on some phones the status
        // bar height reached the page as 0, so the header sat under the clock and the Arena
        // button under the navigation keys. We measure how much of the WebView the status bar
        // and the navigation bar really cover and give it to CSS as --kd-safe-top/bottom.
        // The CSS takes the largest of this, Capacitor's value and the WebView's own value.
        View decor = getWindow().getDecorView();
        decor.addOnLayoutChangeListener((v, l, t, r, b, ol, ot, or, ob) -> pushSafeArea(false));
        bridge.addWebViewListener(
            new WebViewListener() {
                @Override
                public void onPageLoaded(WebView webView) {
                    pushSafeArea(true);
                }
            }
        );
    }

    @Override
    public void onResume() {
        super.onResume();
        pushSafeArea(true);
    }

    private void pushSafeArea(boolean force) {
        if (bridge == null) return;
        WebView webView = bridge.getWebView();
        View decor = getWindow().getDecorView();
        if (webView == null || webView.getHeight() == 0) return;

        WindowInsetsCompat root = ViewCompat.getRootWindowInsets(decor);
        int statusTop = 0;
        int navBottom = 0;
        if (root != null) {
            Insets bars = root.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            statusTop = bars.top;
            navBottom = bars.bottom;
            if (statusTop == 0 && root.isVisible(WindowInsetsCompat.Type.statusBars())) statusTop = statusBarHeight();
        } else {
            statusTop = statusBarHeight();
        }

        // Where the WebView sits inside the window: anything above/below it is already
        // outside the bars (e.g. Capacitor padded the window), so only the overlap counts.
        int[] loc = new int[2];
        webView.getLocationInWindow(loc);
        int webTop = loc[1];
        int webBottomGap = decor.getHeight() - (webTop + webView.getHeight());
        int overlapTop = Math.max(0, statusTop - webTop);
        int overlapBottom = Math.max(0, navBottom - webBottomGap);

        float density = getResources().getDisplayMetrics().density;
        int topDp = Math.round(overlapTop / density);
        int bottomDp = Math.round(overlapBottom / density);
        if (!force && topDp == sentTop && bottomDp == sentBottom) return;
        sentTop = topDp;
        sentBottom = bottomDp;

        String js = String.format(
            Locale.US,
            "try{var s=document.documentElement.style;s.setProperty('--kd-safe-top','%dpx');s.setProperty('--kd-safe-bottom','%dpx');}catch(e){}",
            topDp,
            bottomDp
        );
        webView.post(() -> webView.evaluateJavascript(js, null));
    }

    private int statusBarHeight() {
        int id = getResources().getIdentifier("status_bar_height", "dimen", "android");
        return id > 0 ? getResources().getDimensionPixelSize(id) : 0;
    }
}
