package app.then.timeahead;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.graphics.Insets;
import android.os.Build;
import android.os.Bundle;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.FrameLayout;

public class MainActivity extends Activity {

    private static final int BG_COLOR = 0xFF000000;

    private WebView web;
    private boolean lastKeyboardOpen = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(BG_COLOR);
        root.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT));

        web = new WebView(this);
        web.setBackgroundColor(BG_COLOR);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        // Disable general file:// and content:// access (bundled file:///android_asset/ remains allowed).
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);

        web.addJavascriptInterface(new NativeBridge(), "ThenNative");

        // On Android 11+ (including Android 15 edge-to-edge), pad the container by
        // system bars, display cutout, and keyboard insets, and notify the web UI
        // immediately whenever Gboard / IME opens or closes for dynamic compact mode.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                Insets bars = insets.getInsets(
                        WindowInsets.Type.systemBars()
                                | WindowInsets.Type.displayCutout()
                                | WindowInsets.Type.ime());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);

                boolean kbOpen = insets.isVisible(WindowInsets.Type.ime());
                if (kbOpen != lastKeyboardOpen && web != null) {
                    lastKeyboardOpen = kbOpen;
                    final String js = "window.__setKeyboardOpen && window.__setKeyboardOpen(" + kbOpen + ");";
                    web.post(() -> {
                        if (web != null) {
                            web.evaluateJavascript(js, null);
                        }
                    });
                }
                return WindowInsets.CONSUMED;
            });
        }

        web.setLayoutParams(new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT));
        web.setVerticalScrollBarEnabled(true);
        web.setHorizontalScrollBarEnabled(false);
        web.loadUrl("file:///android_asset/index.html");

        root.addView(web);
        setContentView(root);
    }

    private final class NativeBridge {
        @JavascriptInterface
        public boolean copyText(String text) {
            if (text == null) {
                return false;
            }
            ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            if (cm == null) {
                return false;
            }
            cm.setPrimaryClip(ClipData.newPlainText("Then", text));
            return true;
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) {
            web.onResume();
        }
    }

    @Override
    protected void onPause() {
        if (web != null) {
            web.onPause();
        }
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
