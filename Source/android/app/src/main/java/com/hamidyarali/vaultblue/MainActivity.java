package com.hamidyarali.vaultblue;

import android.app.Activity;
import android.content.Context;
import android.net.Uri;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.MimeTypeMap;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;

/** Single-activity WebView shell. Reference implementation of apk-template/smali (which is what the shipped APK uses). */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private WebView web;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setGeolocationEnabled(false);
        s.setTextZoom(100);
        web.setBackgroundColor(0xFF071F42);
        web.setWebViewClient(new Client(this));
        setContentView(web);
        web.loadUrl("https://" + HOST + "/index.html");
    }

    @Override
    public void onBackPressed() {
        if (web == null) { finish(); return; }
        web.evaluateJavascript("(function(){try{return window.__ic.back()}catch(e){return 'exit'}})()", new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) {
                String r = String.valueOf(v);
                if (r.contains("exit") || "null".equals(r)) finish();
            }
        });
    }

    @Override protected void onPause() {
        super.onPause();
        if (web != null) { web.evaluateJavascript("try{window.__ic.pause()}catch(e){}", null); web.onPause(); }
    }
    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }
    @Override protected void onDestroy() { if (web != null) web.destroy(); super.onDestroy(); }

    static class Client extends WebViewClient {
        private final Context ctx;
        Client(Context c) { ctx = c; }

        private WebResourceResponse resp(int code, String reason) {
            return new WebResourceResponse("text/plain", "UTF-8", code, reason, new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!HOST.equals(u.getHost())) return resp(403, "Blocked");
            String p = u.getPath();
            if (p == null || "/".equals(p)) p = "/index.html";
            if (p.contains("..")) return resp(404, "Not Found");
            try {
                InputStream in = ctx.getAssets().open("www" + p);
                String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(MimeTypeMap.getFileExtensionFromUrl(p));
                return new WebResourceResponse(mime != null ? mime : "application/octet-stream", "UTF-8", in);
            } catch (IOException e) { return resp(404, "Not Found"); }
        }

        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
    }
}
