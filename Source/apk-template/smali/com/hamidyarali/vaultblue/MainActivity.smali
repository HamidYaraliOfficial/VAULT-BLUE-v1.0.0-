.class public Lcom/hamidyarali/vaultblue/MainActivity;
.super Landroid/app/Activity;
.source "MainActivity.java"

# Single-activity WebView shell for Vault Blue. See android/app/src/main/java/.../MainActivity.java for the equivalent Java.

.field private web:Landroid/webkit/WebView;

.method public constructor <init>()V
    .locals 0
    invoke-direct {p0}, Landroid/app/Activity;-><init>()V
    return-void
.end method

.method protected onCreate(Landroid/os/Bundle;)V
    .locals 5

    invoke-super {p0, p1}, Landroid/app/Activity;->onCreate(Landroid/os/Bundle;)V

    # FLAG_SECURE (0x2000): no screenshots, hidden in recent-apps preview
    invoke-virtual {p0}, Landroid/app/Activity;->getWindow()Landroid/view/Window;
    move-result-object v0
    const/16 v1, 0x2000
    invoke-virtual {v0, v1}, Landroid/view/Window;->addFlags(I)V

    new-instance v0, Landroid/webkit/WebView;
    invoke-direct {v0, p0}, Landroid/webkit/WebView;-><init>(Landroid/content/Context;)V
    iput-object v0, p0, Lcom/hamidyarali/vaultblue/MainActivity;->web:Landroid/webkit/WebView;

    invoke-virtual {v0}, Landroid/webkit/WebView;->getSettings()Landroid/webkit/WebSettings;
    move-result-object v1

    const/4 v2, 0x1
    const/4 v3, 0x0
    invoke-virtual {v1, v2}, Landroid/webkit/WebSettings;->setJavaScriptEnabled(Z)V
    invoke-virtual {v1, v2}, Landroid/webkit/WebSettings;->setDomStorageEnabled(Z)V
    invoke-virtual {v1, v3}, Landroid/webkit/WebSettings;->setAllowFileAccess(Z)V
    invoke-virtual {v1, v3}, Landroid/webkit/WebSettings;->setAllowContentAccess(Z)V
    invoke-virtual {v1, v3}, Landroid/webkit/WebSettings;->setGeolocationEnabled(Z)V
    const/16 v4, 0x64
    invoke-virtual {v1, v4}, Landroid/webkit/WebSettings;->setTextZoom(I)V

    const v4, 0xff071f42
    invoke-virtual {v0, v4}, Landroid/view/View;->setBackgroundColor(I)V

    new-instance v4, Lcom/hamidyarali/vaultblue/MainActivity$Client;
    invoke-direct {v4, p0}, Lcom/hamidyarali/vaultblue/MainActivity$Client;-><init>(Landroid/content/Context;)V
    invoke-virtual {v0, v4}, Landroid/webkit/WebView;->setWebViewClient(Landroid/webkit/WebViewClient;)V

    invoke-virtual {p0, v0}, Landroid/app/Activity;->setContentView(Landroid/view/View;)V

    const-string v4, "https://appassets.androidplatform.net/index.html"
    invoke-virtual {v0, v4}, Landroid/webkit/WebView;->loadUrl(Ljava/lang/String;)V

    return-void
.end method

# Back button: ask the web app (window.__ic.back()) -> 'exit' | 'menu' | 'busy'; only 'exit' finishes the activity.
.method public onBackPressed()V
    .locals 3

    iget-object v0, p0, Lcom/hamidyarali/vaultblue/MainActivity;->web:Landroid/webkit/WebView;
    if-nez v0, :cond_web

    invoke-virtual {p0}, Landroid/app/Activity;->finish()V
    return-void

    :cond_web
    const-string v1, "(function(){try{return window.__ic.back()}catch(e){return 'exit'}})()"
    new-instance v2, Lcom/hamidyarali/vaultblue/MainActivity$BackCb;
    invoke-direct {v2, p0}, Lcom/hamidyarali/vaultblue/MainActivity$BackCb;-><init>(Landroid/app/Activity;)V
    invoke-virtual {v0, v1, v2}, Landroid/webkit/WebView;->evaluateJavascript(Ljava/lang/String;Landroid/webkit/ValueCallback;)V
    return-void
.end method

.method protected onPause()V
    .locals 2
    invoke-super {p0}, Landroid/app/Activity;->onPause()V

    iget-object v0, p0, Lcom/hamidyarali/vaultblue/MainActivity;->web:Landroid/webkit/WebView;
    if-eqz v0, :cond_end

    const-string v1, "try{window.__ic.pause()}catch(e){}"
    const/4 v2, 0x0
    invoke-virtual {v0, v1, v2}, Landroid/webkit/WebView;->evaluateJavascript(Ljava/lang/String;Landroid/webkit/ValueCallback;)V
    invoke-virtual {v0}, Landroid/webkit/WebView;->onPause()V

    :cond_end
    return-void
.end method

.method protected onResume()V
    .locals 1
    invoke-super {p0}, Landroid/app/Activity;->onResume()V

    iget-object v0, p0, Lcom/hamidyarali/vaultblue/MainActivity;->web:Landroid/webkit/WebView;
    if-eqz v0, :cond_end
    invoke-virtual {v0}, Landroid/webkit/WebView;->onResume()V

    :cond_end
    return-void
.end method

.method protected onDestroy()V
    .locals 1

    iget-object v0, p0, Lcom/hamidyarali/vaultblue/MainActivity;->web:Landroid/webkit/WebView;
    if-eqz v0, :cond_end
    invoke-virtual {v0}, Landroid/webkit/WebView;->destroy()V

    :cond_end
    invoke-super {p0}, Landroid/app/Activity;->onDestroy()V
    return-void
.end method
