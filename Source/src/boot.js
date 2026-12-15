/* boot.js - plain ES5, loaded BEFORE the app bundle.
   (a) polyfills for APIs missing from old Android System WebView versions
   (b) loading status + on-screen diagnostics if the app fails or takes too long */
(function () {
  'use strict';
  var w = window;
  if (typeof w.globalThis === 'undefined') { w.globalThis = w; }
  if (typeof w.WeakRef === 'undefined') {
    w.WeakRef = function (o) { this._o = o; };
    w.WeakRef.prototype.deref = function () { return this._o; };
  }
  if (typeof w.FinalizationRegistry === 'undefined') {
    w.FinalizationRegistry = function () {};
    w.FinalizationRegistry.prototype.register = function () {};
    w.FinalizationRegistry.prototype.unregister = function () {};
  }
  if (!Element.prototype.replaceChildren) {
    Element.prototype.replaceChildren = function () {
      while (this.firstChild) { this.removeChild(this.firstChild); }
      for (var i = 0; i < arguments.length; i++) {
        var a = arguments[i];
        this.appendChild(typeof a === 'string' ? document.createTextNode(a) : a);
      }
    };
  }
  function def(proto, name, fn) { if (!proto[name]) { Object.defineProperty(proto, name, { value: fn, writable: true, configurable: true }); } }
  def(Array.prototype, 'flat', function (d) {
    d = d === undefined ? 1 : d; var out = [];
    (function f(a, k) { for (var i = 0; i < a.length; i++) { if (Array.isArray(a[i]) && k > 0) { f(a[i], k - 1); } else { out.push(a[i]); } } })(this, d);
    return out;
  });
  def(Array.prototype, 'flatMap', function (fn, th) { return Array.prototype.map.call(this, fn, th).flat(1); });
  def(Array.prototype, 'at', function (i) { i = Math.trunc(i) || 0; if (i < 0) { i += this.length; } return this[i]; });
  def(String.prototype, 'at', function (i) { i = Math.trunc(i) || 0; if (i < 0) { i += this.length; } return this.charAt(i); });
  def(String.prototype, 'replaceAll', function (a, b) {
    if (a instanceof RegExp) { return this.replace(a, b); }
    return this.split(String(a)).join(b);
  });
  if (!Object.fromEntries) {
    Object.fromEntries = function (it) { var o = {}; var arr = Array.from(it); for (var i = 0; i < arr.length; i++) { o[arr[i][0]] = arr[i][1]; } return o; };
  }
  if (typeof Promise !== 'undefined' && !Promise.allSettled) {
    Promise.allSettled = function (ps) {
      return Promise.all(Array.from(ps).map(function (p) {
        return Promise.resolve(p).then(function (v) { return { status: 'fulfilled', value: v }; }, function (e) { return { status: 'rejected', reason: e }; });
      }));
    };
  }

  var stage = 'boot', errs = [], done = false, el = document.getElementById('boot'), txt = document.getElementById('boot-t');
  function chrome() { var m = /Chrome\/([\d.]+)/.exec(navigator.userAgent || ''); return m ? m[1] : 'unknown'; }
  function show() {
    if (done || !el) { return; }
    var info = 'Vault Blue boot diagnostics\n' +
      'stage: ' + stage + '\n' +
      'error: ' + (errs.length ? errs.join('\n       ') : '(none; still loading)') + '\n' +
      'WebView/Chrome: ' + chrome() + '\n' +
      'WebCrypto: ' + (w.crypto && w.crypto.subtle ? 'yes' : 'NO') + '  secureContext: ' + (w.isSecureContext ? 'yes' : 'NO') + '\n' +
      'screen: ' + w.innerWidth + 'x' + w.innerHeight + ' dpr ' + w.devicePixelRatio + '\n' +
      'UA: ' + navigator.userAgent;
    el.innerHTML = '';
    var h = document.createElement('div'); h.style.cssText = 'font-size:1.1rem;margin-bottom:10px'; h.textContent = 'Could not start / نتوانست اجرا شود';
    var pre = document.createElement('pre'); pre.textContent = info;
    var p = document.createElement('div'); p.style.cssText = 'margin-top:10px;font-size:.85rem;opacity:.85'; p.textContent = 'Please send a PHOTO of this screen (taken with another device: screenshots are blocked by design). / لطفاً با یک دستگاه دیگر از این صفحه عکس بگیرید و بفرستید (اسکرین‌شات عمداً بسته است).';
    el.appendChild(h); el.appendChild(pre); el.appendChild(p);
  }
  w.addEventListener('error', function (e) { errs.push(String(e.message || 'error') + (e.filename ? ' @' + String(e.filename).split('/').pop() + ':' + e.lineno : '')); setTimeout(show, 50); });
  w.addEventListener('unhandledrejection', function (e) { errs.push('promise: ' + String(e.reason && (e.reason.message || e.reason))); setTimeout(show, 50); });
  var timer = setTimeout(show, 12000);
  w.__boot = {
    stage: function (s) { stage = s; if (txt) { txt.textContent = 'Vault Blue… ' + s; } },
    ready: function () { if (done) { return; } done = true; clearTimeout(timer); if (el && el.parentNode) { el.parentNode.removeChild(el); } }
  };
  stage = 'polyfills ok';
}());
