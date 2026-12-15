"""End-to-end tests of the production bundle in Chromium (Playwright), served from the same virtual
origin the Android shell uses (https://appassets.androidplatform.net/). Run: python3 tests/e2e.py"""
import base64, hashlib, hmac, mimetypes, os, struct, sys, time, pathlib, json
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
WWW = ROOT / 'dist' / 'assets' / 'www'
BASE = 'https://appassets.androidplatform.net/'
UA = 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36'
MASTER = 'Blue-Falcon-Orbit-7421!'
results, external, errors = [], [], []

def check(name, ok, extra=''):
    results.append((name, bool(ok)))
    print(('PASS ' if ok else 'FAIL ') + name + (' -> ' + str(extra) if (extra and not ok) else ''))

def totp(secret, t=None):
    key = base64.b32decode(secret)
    c = int((t or time.time()) // 30)
    h = hmac.new(key, struct.pack('>Q', c), hashlib.sha1).digest()
    o = h[-1] & 15
    return str((struct.unpack('>I', h[o:o + 4])[0] & 0x7fffffff) % 10**6).zfill(6)

def make_context(browser, w=393, h=851, init=None, break_app=False):
    ctx = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=True, has_touch=True, user_agent=UA, locale='fa-IR')
    ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=BASE.rstrip('/'))
    if init: ctx.add_init_script(init)
    def handler(route):
        url = route.request.url
        if not url.startswith(BASE):
            external.append(url); return route.abort()
        p = url[len(BASE):].split('?')[0].split('#')[0] or 'index.html'
        f = WWW / p
        if break_app and p == 'app.js':
            return route.fulfill(status=200, body='var x = {;', content_type='text/javascript')
        if not f.is_file(): return route.fulfill(status=404, body='')
        route.fulfill(body=f.read_bytes(), content_type=mimetypes.guess_type(str(f))[0] or 'application/octet-stream')
    ctx.route('**/*', handler)
    return ctx

def new_page(ctx):
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errors.append('console.error: ' + m.text) if m.type == 'error' else None)
    return pg

def overflow(pg):
    return pg.evaluate("document.documentElement.scrollWidth - window.innerWidth")

def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = make_context(browser)
        pg = new_page(ctx)
        pg.goto(BASE + 'index.html')
        pg.wait_for_selector('.welcome')
        check('boots from virtual origin, RTL fa', pg.evaluate("document.documentElement.dir") == 'rtl' and pg.evaluate("window.isSecureContext"))
        check('boot splash removed', pg.locator('#boot').count() == 0)
        check('welcome: no horizontal overflow', overflow(pg) <= 0)
        pg.click('.welcome .btn.primary')
        pg.wait_for_selector('input[type=password]')
        ins = pg.locator('input[type=password]')
        ins.nth(0).fill('abc'); check('weak master rejected', pg.locator('.btn.primary.block').is_disabled())
        ins.nth(0).fill(MASTER); ins.nth(1).fill(MASTER)
        pg.locator('.btn.primary.block:not([disabled])').wait_for()
        pg.click('.btn.primary.block')
        pg.wait_for_selector('.rk', timeout=30000)
        groups = [s.strip() for s in pg.locator('.rk span').all_inner_texts()]
        check('recovery key has 8 groups', len(groups) == 8 and all(len(g) == 4 for g in groups))
        key = '-'.join(groups)
        ci = pg.locator('.two input')
        ci.nth(0).fill(groups[2]); ci.nth(1).fill(groups[6])
        pg.click('.btn.primary.block')
        pg.wait_for_selector('.hero')
        check('dashboard visible after creation', True)
        check('storage holds no plaintext secrets', 'Blue-Falcon' not in pg.evaluate("JSON.stringify(Object.assign({}, localStorage))"))
        # add login
        pg.locator('.qa').first.click()
        pg.wait_for_selector('.form')
        f = pg.locator('.form input.input')
        f.nth(0).fill('Example Mail'); f.nth(1).fill('demo.user'); f.nth(3).fill('Demo-Pass-Only-4-Tests-193!'); f.nth(4).fill('https://mail.example.org')
        pg.click('.form .btn.primary.block')
        pg.wait_for_selector('.detail-h')
        check('detail shows username', 'demo.user' in pg.inner_text('.card'))
        pg.locator('.fld-a .icon-btn').nth(1).click()
        check('password revealed on request', 'Demo-Pass-Only-4-Tests-193!' in pg.inner_text('.card'))
        check('detail: no overflow', overflow(pg) <= 0)
        check('Back -> menu (detail to previous)', pg.evaluate("window.__ic.back()") == 'menu')
        check('Back at root -> exit', pg.evaluate("window.__ic.back()") == 'exit')
        # lock on background
        pg.evaluate("Object.defineProperty(document,'hidden',{value:true,configurable:true}); document.dispatchEvent(new Event('visibilitychange'))")
        pg.wait_for_selector('.unlock')
        check('vault locks when app goes to background', pg.locator('.hero').count() == 0)
        pg.evaluate("Object.defineProperty(document,'hidden',{value:false,configurable:true}); document.dispatchEvent(new Event('visibilitychange'))")
        pg.fill('.unlock input', 'wrong password!!'); pg.click('.unlock .btn.primary')
        pg.wait_for_selector('.err:not(:empty)', timeout=30000)
        check('wrong master password rejected', pg.locator('.hero').count() == 0)
        pg.fill('.unlock input', MASTER); pg.click('.unlock .btn.primary')
        pg.wait_for_selector('.hero', timeout=30000)
        check('unlock with master password', 'Example Mail' in pg.inner_text('.main'))
        # recovery unlock
        pg.click('.lockbtn'); pg.wait_for_selector('.unlock')
        pg.click('.unlock .link'); pg.fill('.unlock input', key); pg.click('.unlock .btn.primary')
        pg.wait_for_selector('.hero', timeout=30000)
        check('unlock with recovery key', True)
        # generator
        pg.click('.nav-i >> nth=2'); pg.wait_for_selector('.res-pw')
        pw = pg.inner_text('.res-pw')
        check('generator makes 20-char password', len(pw) == 20, pw)
        check('generator: no overflow', overflow(pg) <= 0)
        # totp
        pg.click('.nav-i >> nth=3'); pg.wait_for_selector('.empty')
        pg.click('.empty .btn.primary'); pg.wait_for_selector('.form')
        pg.locator('.form input.input').nth(0).fill('Demo Service')
        pg.locator('input[placeholder*="Base32"]').fill('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ')
        pg.click('.form .btn.primary.block'); pg.wait_for_selector('.otp-card')
        for _ in range(3):
            code = pg.inner_text('.otp').replace(' ', '')
            if code == totp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'): break
            time.sleep(1)
        check('TOTP code matches independent RFC 6238 implementation', code == totp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'), code)
        # health
        pg.evaluate("window.__ic.back()"); pg.evaluate("window.__ic.back()")
        pg.click('.nav-i >> nth=4'); pg.click('.link-row >> nth=0'); pg.wait_for_selector('.hero')
        check('health center renders score', pg.locator('.ring-n b').count() == 1)
        # backup
        pg.evaluate("window.__ic.back()")
        pg.click('.link-row >> nth=2'); pg.wait_for_selector('.card')
        bp = pg.locator('input[type=password]')
        bp.nth(0).fill('Backup-Pass-Alpha-882!'); bp.nth(1).fill('Backup-Pass-Alpha-882!')
        pg.locator('.btn.primary.block').first.click()
        pg.wait_for_selector('.ok-card textarea', timeout=60000)
        text = pg.input_value('.ok-card textarea')
        check('backup is encrypted text, verified', text.startswith('VBBK1:') and 'Example Mail' not in base64.b64decode(text[6:]).decode() and pg.locator('.ok-msg').count() >= 1)
        pg.fill('textarea[placeholder]', text)
        pg.locator('input[type=password]').nth(2).fill('Backup-Pass-Alpha-882!')
        pg.locator('.btn.block:not(.primary)').last.click()
        pg.locator('.ok-card .btn.primary').nth(1).wait_for(timeout=60000)
        check('restore check validates backup', True)
        check('backup page: no overflow', overflow(pg) <= 0)
        # English / LTR
        pg.evaluate("window.__ic.back()")
        pg.click('.link-row >> nth=6'); pg.wait_for_selector('.set')
        sel = pg.locator('.set select')
        for i in range(sel.count()):
            if 'en' in sel.nth(i).locator('option').evaluate_all("o=>o.map(x=>x.value)") and 'fa' in sel.nth(i).locator('option').evaluate_all("o=>o.map(x=>x.value)"):
                sel.nth(i).select_option('en'); break
        pg.locator('html[dir=ltr]').wait_for(state='attached')
        check('switch to English: LTR + translated title', pg.inner_text('.hdr h1') == 'Settings')
        check('settings (LTR): no overflow', overflow(pg) <= 0)
        pg.evaluate("window.__ic.back()"); pg.click('.nav-i >> nth=0'); pg.wait_for_selector('.hero')
        check('home (LTR): no overflow', overflow(pg) <= 0)
        check('no external requests', len(external) == 0, external)
        browser_errors = [e for e in errors if 'appassets' not in e]
        check('no JS errors / console errors', len(browser_errors) == 0, browser_errors)
        ctx.close()

        # small phone, both languages
        for lang in ('fa', 'en'):
            c2 = make_context(browser, 360, 640); p2 = new_page(c2)
            p2.goto(BASE + 'index.html'); p2.wait_for_selector('.welcome')
            if lang == 'en': p2.click('.seg button:nth-child(2)')
            check(f'360x640 {lang} welcome fits', overflow(p2) <= 0)
            p2.click('.welcome .btn.primary'); p2.wait_for_selector('input[type=password]')
            check(f'360x640 {lang} create fits', overflow(p2) <= 0)
            c2.close()

        # legacy engine: remove modern APIs, app must still boot (boot.js polyfills)
        legacy = "delete window.WeakRef; delete window.FinalizationRegistry; delete Array.prototype.flat; delete Array.prototype.flatMap; delete Array.prototype.at; delete String.prototype.at; delete String.prototype.replaceAll; delete Object.fromEntries; delete Promise.allSettled; delete Element.prototype.replaceChildren;"
        c3 = make_context(browser, init=legacy); p3 = new_page(c3)
        p3.goto(BASE + 'index.html')
        try:
            p3.wait_for_selector('.welcome', timeout=15000); ok = True
        except Exception: ok = False
        check('boots with modern APIs removed (legacy WebView simulation)', ok and p3.evaluate("typeof [].flat==='function' && typeof Object.fromEntries==='function'"))
        c3.close()

        # error page: broken bundle -> readable diagnostics
        c4 = make_context(browser, break_app=True); p4 = browser and new_page(c4)
        p4.goto(BASE + 'index.html'); 
        try:
            p4.wait_for_selector('#boot pre', timeout=8000); txt = p4.inner_text('#boot pre')
        except Exception: txt = ''
        check('broken app.js shows diagnostics (stage, error, WebView, size)', all(k in txt for k in ['stage:', 'error:', 'WebView/Chrome:', 'screen:']), txt[:200])
        c4.close()
        browser.close()
    bad = [n for n, ok in results if not ok]
    print(f'\n{len(results) - len(bad)}/{len(results)} checks passed')
    sys.exit(1 if bad else 0)

main()
