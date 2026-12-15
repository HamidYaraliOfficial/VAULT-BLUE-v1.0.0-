.class public Lcom/hamidyarali/vaultblue/MainActivity$BackCb;
.super Ljava/lang/Object;
.source "MainActivity.java"

.implements Landroid/webkit/ValueCallback;

.field private final act:Landroid/app/Activity;

.method public constructor <init>(Landroid/app/Activity;)V
    .locals 0
    invoke-direct {p0}, Ljava/lang/Object;-><init>()V
    iput-object p1, p0, Lcom/hamidyarali/vaultblue/MainActivity$BackCb;->act:Landroid/app/Activity;
    return-void
.end method

# Result of window.__ic.back(): finish only for "exit" (or when the page returned null / is not ready).
.method public onReceiveValue(Ljava/lang/Object;)V
    .locals 3

    invoke-static {p1}, Ljava/lang/String;->valueOf(Ljava/lang/Object;)Ljava/lang/String;
    move-result-object v0

    const-string v1, "exit"
    invoke-virtual {v0, v1}, Ljava/lang/String;->contains(Ljava/lang/CharSequence;)Z
    move-result v2
    if-nez v2, :cond_finish

    const-string v1, "null"
    invoke-virtual {v1, v0}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z
    move-result v2
    if-eqz v2, :cond_done

    :cond_finish
    iget-object v0, p0, Lcom/hamidyarali/vaultblue/MainActivity$BackCb;->act:Landroid/app/Activity;
    invoke-virtual {v0}, Landroid/app/Activity;->finish()V

    :cond_done
    return-void
.end method
