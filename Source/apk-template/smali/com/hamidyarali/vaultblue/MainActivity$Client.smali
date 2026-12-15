.class public Lcom/hamidyarali/vaultblue/MainActivity$Client;
.super Landroid/webkit/WebViewClient;
.source "MainActivity.java"

# Serves https://appassets.androidplatform.net/<path> from assets/www/<path>; every other host is blocked.

.field private final ctx:Landroid/content/Context;

.method public constructor <init>(Landroid/content/Context;)V
    .locals 0
    invoke-direct {p0}, Landroid/webkit/WebViewClient;-><init>()V
    iput-object p1, p0, Lcom/hamidyarali/vaultblue/MainActivity$Client;->ctx:Landroid/content/Context;
    return-void
.end method

# private WebResourceResponse resp(int status, String reason): empty body, given status
.method private resp(ILjava/lang/String;)Landroid/webkit/WebResourceResponse;
    .locals 9

    new-instance v0, Ljava/io/ByteArrayInputStream;
    const/4 v1, 0x0
    new-array v1, v1, [B
    invoke-direct {v0, v1}, Ljava/io/ByteArrayInputStream;-><init>([B)V

    new-instance v1, Ljava/util/HashMap;
    invoke-direct {v1}, Ljava/util/HashMap;-><init>()V

    new-instance v2, Landroid/webkit/WebResourceResponse;
    const-string v3, "text/plain"
    const-string v4, "UTF-8"
    move v5, p1
    move-object v6, p2
    move-object v7, v1
    move-object v8, v0
    invoke-direct/range {v2 .. v8}, Landroid/webkit/WebResourceResponse;-><init>(Ljava/lang/String;Ljava/lang/String;ILjava/lang/String;Ljava/util/Map;Ljava/io/InputStream;)V

    return-object v2
.end method

.method public shouldInterceptRequest(Landroid/webkit/WebView;Landroid/webkit/WebResourceRequest;)Landroid/webkit/WebResourceResponse;
    .locals 7

    invoke-interface {p2}, Landroid/webkit/WebResourceRequest;->getUrl()Landroid/net/Uri;
    move-result-object v0

    invoke-virtual {v0}, Landroid/net/Uri;->getHost()Ljava/lang/String;
    move-result-object v1

    const-string v2, "appassets.androidplatform.net"
    invoke-virtual {v2, v1}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z
    move-result v1
    if-nez v1, :cond_ours

    # foreign host: block
    const/16 v1, 0x193
    const-string v2, "Blocked"
    invoke-direct {p0, v1, v2}, Lcom/hamidyarali/vaultblue/MainActivity$Client;->resp(ILjava/lang/String;)Landroid/webkit/WebResourceResponse;
    move-result-object v0
    return-object v0

    :cond_ours
    invoke-virtual {v0}, Landroid/net/Uri;->getPath()Ljava/lang/String;
    move-result-object v1

    if-eqz v1, :cond_root
    const-string v2, "/"
    invoke-virtual {v2, v1}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z
    move-result v2
    if-eqz v2, :cond_haspath

    :cond_root
    const-string v1, "/index.html"

    :cond_haspath
    # refuse path traversal
    const-string v2, ".."
    invoke-virtual {v1, v2}, Ljava/lang/String;->contains(Ljava/lang/CharSequence;)Z
    move-result v2
    if-eqz v2, :cond_safe

    :cond_notfound
    const/16 v1, 0x194
    const-string v2, "Not Found"
    invoke-direct {p0, v1, v2}, Lcom/hamidyarali/vaultblue/MainActivity$Client;->resp(ILjava/lang/String;)Landroid/webkit/WebResourceResponse;
    move-result-object v0
    return-object v0

    :cond_safe
    new-instance v2, Ljava/lang/StringBuilder;
    invoke-direct {v2}, Ljava/lang/StringBuilder;-><init>()V
    const-string v3, "www"
    invoke-virtual {v2, v3}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;
    invoke-virtual {v2, v1}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;
    invoke-virtual {v2}, Ljava/lang/StringBuilder;->toString()Ljava/lang/String;
    move-result-object v2

    :try_start
    iget-object v3, p0, Lcom/hamidyarali/vaultblue/MainActivity$Client;->ctx:Landroid/content/Context;
    invoke-virtual {v3}, Landroid/content/Context;->getAssets()Landroid/content/res/AssetManager;
    move-result-object v3
    invoke-virtual {v3, v2}, Landroid/content/res/AssetManager;->open(Ljava/lang/String;)Ljava/io/InputStream;
    move-result-object v3
    :try_end
    .catch Ljava/io/IOException; {:try_start .. :try_end} :cond_notfound

    invoke-static {v1}, Landroid/webkit/MimeTypeMap;->getFileExtensionFromUrl(Ljava/lang/String;)Ljava/lang/String;
    move-result-object v4
    invoke-static {}, Landroid/webkit/MimeTypeMap;->getSingleton()Landroid/webkit/MimeTypeMap;
    move-result-object v5
    invoke-virtual {v5, v4}, Landroid/webkit/MimeTypeMap;->getMimeTypeFromExtension(Ljava/lang/String;)Ljava/lang/String;
    move-result-object v4
    if-nez v4, :cond_mime
    const-string v4, "application/octet-stream"

    :cond_mime
    new-instance v5, Landroid/webkit/WebResourceResponse;
    const-string v6, "UTF-8"
    invoke-direct {v5, v4, v6, v3}, Landroid/webkit/WebResourceResponse;-><init>(Ljava/lang/String;Ljava/lang/String;Ljava/io/InputStream;)V
    return-object v5
.end method

# Never navigate away from the app (blocks all link clicks / redirects).
.method public shouldOverrideUrlLoading(Landroid/webkit/WebView;Landroid/webkit/WebResourceRequest;)Z
    .locals 1
    const/4 v0, 0x1
    return v0
.end method
