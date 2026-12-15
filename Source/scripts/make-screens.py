"""Builds the 1600x900 store screenshots (FA + EN) from the real app running in a phone-sized Chromium.
They are SIMULATED phone renders of the app UI (demo data, no real secrets), not photos of a physical phone.
Usage: node scripts/build-web.mjs --test && python3 scripts/make-screens.py [outdir]"""
import base64, json, mimetypes, pathlib, shutil, sys, tempfile
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
WWW = ROOT / 'dist-test' / 'assets' / 'www'
OUT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT.parent / 'Screenshots' / 'Bazaar_Myket'
BASE = 'https://appassets.androidplatform.net/'
UA = 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36'
MASTER = 'Blue-Falcon-Orbit-7421!'

SCENES = [
  ('welcome', {'fa': ('گاوصندوق امن، کاملاً آفلاین', ['بدون اینترنت و بدون ارسال هیچ داده‌ای', 'رمزگذاری AES-256-GCM روی خود گوشی', 'بدون تبلیغ و بدون حساب کاربری']),
               'en': ('A secure vault, fully offline', ['No internet, nothing is ever sent', 'AES-256-GCM encryption on your phone', 'No ads and no account'])}),
  ('home', {'fa': ('امتیاز امنیت، یک‌نگاه', ['امتیاز قابل‌توضیح بر پایهٔ داده‌های واقعی', 'میان‌بر به مولد رمز و مرکز سلامت', 'قفل اضطراری با یک لمس']),
            'en': ('Your security at a glance', ['An explainable score from real data', 'Shortcuts to the generator and health center', 'One-tap emergency lock'])}),
  ('items', {'fa': ('همه‌چیز مرتب و قابل جست‌وجو', ['رمز، یادداشت، کارت، هویت، وای‌فای و کلید API', 'فیلتر دسته‌بندی، گاوصندوق و علاقه‌مندی', 'چند گاوصندوق مستقل']),
             'en': ('Organized and searchable', ['Logins, notes, cards, identities, Wi-Fi and API keys', 'Filter by category, vault and favorites', 'Multiple independent vaults'])}),
  ('detail', {'fa': ('رمز و کد یک‌بارمصرف کنار هم', ['رمزها پیش‌فرض پنهان‌اند', 'کپی با پاک‌سازی خودکار کلیپ‌بورد', 'تاریخچهٔ رمز و کدهای بازیابی']),
              'en': ('Passwords and 2FA, together', ['Secrets are hidden by default', 'Copy with automatic clipboard clearing', 'Password history and recovery codes'])}),
  ('generator', {'fa': ('رمز تصادفی و عبارت عبور', ['طول ۸ تا ۱۲۸ و قالب‌های آماده', 'مولد امن مبتنی بر تصادف سیستم‌عامل', 'تحلیل قدرت و زمان حدس‌زدن']),
                 'en': ('Random passwords and passphrases', ['8 to 128 characters with ready profiles', 'OS-level secure randomness', 'Strength and time-to-guess analysis'])}),
  ('auth', {'fa': ('کد دومرحله‌ای داخلی', ['استاندارد TOTP (RFC 6238)', 'شمارش معکوس و هشدار پایان کد', 'کنار رمز همان حساب ذخیره می‌شود']),
            'en': ('Built-in two-factor codes', ['Standard TOTP (RFC 6238)', 'Countdown with expiry warning', 'Stored next to the account password'])}),
  ('health', {'fa': ('مرکز سلامت رمزها', ['رمزهای ضعیف و تکراری را پیدا کنید', 'پیشنهاد اصلاح بدون تغییر خودکار حساب‌ها', 'همهٔ تحلیل‌ها فقط روی گوشی']),
              'en': ('Password health center', ['Find weak and reused passwords', 'Fix suggestions, never auto-changed', 'All analysis stays on the phone'])}),
  ('backup', {'fa': ('پشتیبان رمزگذاری‌شده', ['رمزگذاری با رمز جداگانه', 'بررسی خودکار سلامت پس از ساخت', 'بازیابی بدون بازنویسی اطلاعات فعلی']),
              'en': ('Encrypted, verified backups', ['Protected by a separate password', 'Automatic verification after creation', 'Restore never overwrites existing data'])}),
  ('dark', {'fa': ('حالت تاریک و طیف‌های آبی', ['روشن، تاریک یا پیرو سیستم', 'چهار طیف آبی و اندازهٔ فونت قابل تنظیم', 'فارسی (راست‌به‌چپ) و انگلیسی']),
            'en': ('Dark mode and blue shades', ['Light, dark or follow system', 'Four blue shades, adjustable font size', 'Persian (RTL) and English'])}),
]

SEED = """async () => {
  const { st } = window.__vb; const v = st.session().vaults[0].id; const now = Date.now();
  const mk = (type, title, fields, extra) => { const it = st.newItem(type, v); it.title = title; it.fields = fields; return Object.assign(it, extra || {}); };
  const T = (secret, issuer, account) => ({ secret, algo: 'SHA1', digits: 6, period: 30, issuer, account });
  const items = [
    mk('login', 'Example Mail', { username: 'demo.user@example.com', password: 'Cobalt-Harbor-Lantern-84!x', url: 'https://mail.example.com' }, { category: 'email', fav: true, used: now - 1e5, totp: T('JBSWY3DPEHPK3PXP', 'Example Mail', 'demo.user'), codes: [{ c: 'a1b2-c3d4', used: 0 }, { c: 'e5f6-g7h8', used: 0 }, { c: 'i9j0-k1l2', used: now - 9e6 }] }),
    mk('login', 'Sample Bank', { username: 'demo_account', password: 'vK9#mP2$qL7@wR4z', url: 'https://bank.example.org' }, { category: 'banking', fav: true, used: now - 2e5, totp: T('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', 'Sample Bank', 'demo_account') }),
    mk('login', 'Demo Shop', { username: 'shopper@example.com', password: 'password123', url: 'https://shop.example.com' }, { category: 'shopping', used: now - 3e5 }),
    mk('login', 'Demo Social', { username: 'demo_social', password: 'password123', url: 'http://social.example.net' }, { category: 'social', used: now - 4e5 }),
    mk('login', 'Work VPN', { username: 'employee42', password: 'Zr7!uQ3^bN8&xT5pLw', url: 'https://vpn.example.org' }, { category: 'work', used: now - 5e5, totp: T('MFRGGZDFMZTWQ2LKNNWG23TPOA======', 'Work VPN', 'employee42') }),
    mk('login', 'Demo Forum', { username: 'forum_guest', password: 'Qwerty2020', url: 'https://forum.example.com' }, { category: 'websites' }),
    mk('login', 'Cloud Console', { username: 'admin@example.org', password: 'tH5@nB2!kS9#vC4mXz', url: 'https://cloud.example.org' }, { category: 'cloud', totp: T('KRSXG5CTMVRXEZLUKN2XAZLSKNSWG4TFOQ======', 'Cloud Console', 'admin') }),
    mk('wifi', 'Home Wi-Fi', { ssid: 'Demo-Network-5G', password: 'sunny-river-42-bridge', security: 'WPA3' }, { category: 'wifi' }),
    mk('card', 'Demo Card', { holder: 'DEMO USER', number: '4111 1111 1111 1111', expiry: '12/30', bank: 'Example Bank' }, { category: 'banking' }),
    mk('apikey', 'Demo API token', { service: 'Example Cloud', key: 'sk_demo_not_a_real_key_0000' }, { category: 'dev' }),
    mk('note', 'Private journal', {}, { notes: 'Demo note. Nothing here is real.', tags: ['Private journal'], category: 'personal', fav: true }),
    mk('totp', 'Sample Mail 2FA', { username: 'demo' }, { totp: T('NB2W45DFOIZA====', 'Sample Mail', 'demo') }),
  ];
  for (const it of items) await st.saveItem(it);
  items.slice(0, 6).forEach((it, i) => { it.used = Date.now() + (10 - i) * 1000; }); await st.persistVault(st.session().vaults[0]);
  st.session().settings.lastBackupAt = now - 3 * 86400000; await st.persistSettings();
  return items[0].id;
}"""

def compose(pg, work, lang, idx, name, shot, headline, bullets):
    rtl = lang == 'fa'
    b64 = base64.b64encode(shot).decode()
    li = ''.join(f'<li><i></i><span>{b}</span></li>' for b in bullets)
    html = f"""<!doctype html><html lang="{lang}" dir="{'rtl' if rtl else 'ltr'}"><head><meta charset="utf-8"><style>
@font-face{{font-family:V;font-weight:400;src:url(fonts/Vazirmatn-Regular.woff2)}}@font-face{{font-family:V;font-weight:700;src:url(fonts/Vazirmatn-Bold.woff2)}}
*{{box-sizing:border-box;margin:0}}body{{width:1600px;height:900px;overflow:hidden;font-family:V,sans-serif;color:#fff;background:radial-gradient(1200px 700px at {'20%' if rtl else '80%'} 30%,#1565D8 0%,#0B3A8A 38%,#071F42 100%);display:flex;flex-direction:{'row' if rtl else 'row-reverse'};align-items:center;justify-content:space-between;padding:0 130px}}
.txt{{width:760px}}.brand{{display:flex;align-items:center;margin-bottom:46px}}.brand img{{width:64px;height:64px;border-radius:16px}}.brand b{{font-size:30px;letter-spacing:.12em;margin:0 18px}}
h1{{font-size:64px;line-height:1.35;font-weight:700;margin-bottom:34px}}ul{{list-style:none;padding:0}}li{{display:flex;align-items:center;font-size:30px;line-height:1.5;margin:14px 0;opacity:.95}}li i{{width:14px;height:14px;border-radius:50%;background:#5BE3A5;flex:0 0 auto;margin:0 18px}}
.phone{{width:394px;height:820px;border-radius:58px;background:#02070F;padding:14px;box-shadow:0 40px 90px rgba(0,0,0,.55),0 0 0 3px #2B4A7E inset;flex:0 0 auto}}.phone div{{width:366px;height:792px;border-radius:46px;overflow:hidden;background:#000}}.phone img{{width:366px;height:792px;object-fit:fill;display:block}}
.foot{{position:absolute;bottom:26px;left:0;right:0;text-align:center;font-size:17px;opacity:.6}}
</style></head><body><div class="txt"><div class="brand"><img src="logo.png"><b>VAULT BLUE</b></div><h1>{headline}</h1><ul>{li}</ul></div>
<div class="phone"><div><img src="data:image/png;base64,{b64}"></div></div><div class="foot">Hamid &amp; Hamed Yarali</div></body></html>"""
    (work / 'compose.html').write_text(html, encoding='utf-8')
    pg.goto('file://' + str(work / 'compose.html')); pg.wait_for_timeout(250)
    outdir = OUT / lang; outdir.mkdir(parents=True, exist_ok=True)
    pg.screenshot(path=str(outdir / f'{idx:02d}-{name}-{lang}.png'), clip={'x': 0, 'y': 0, 'width': 1600, 'height': 900})

def main():
    work = pathlib.Path(tempfile.mkdtemp())
    shutil.copytree(WWW / 'fonts', work / 'fonts'); shutil.copy(ROOT / 'docs/branding/logo-512.png', work / 'logo.png')
    with sync_playwright() as p:
        br = p.chromium.launch()
        cp = br.new_page(viewport={'width': 1600, 'height': 900})
        for lang in ('fa', 'en'):
            ctx = br.new_context(viewport={'width': 393, 'height': 851}, device_scale_factor=2, is_mobile=True, has_touch=True, user_agent=UA, locale='fa-IR' if lang == 'fa' else 'en-US')
            ctx.add_init_script("if(!localStorage.getItem('vb1.prefs'))localStorage.setItem('vb1.prefs',JSON.stringify({lang:'%s'}));" % lang)
            def handler(route):
                url = route.request.url
                if not url.startswith(BASE): return route.abort()
                f = WWW / (url[len(BASE):].split('?')[0] or 'index.html')
                if not f.is_file(): return route.fulfill(status=404, body='')
                route.fulfill(body=f.read_bytes(), content_type=mimetypes.guess_type(str(f))[0] or 'application/octet-stream')
            ctx.route('**/*', handler)
            pg = ctx.new_page(); pg.goto(BASE + 'index.html'); pg.wait_for_selector('.welcome'); pg.wait_for_timeout(500)
            shots = {'welcome': pg.screenshot()}
            pg.click('.welcome .btn.primary'); pg.wait_for_selector('input[type=password]')
            ins = pg.locator('input[type=password]'); ins.nth(0).fill(MASTER); ins.nth(1).fill(MASTER)
            pg.locator('.btn.primary.block:not([disabled])').wait_for(); pg.click('.btn.primary.block'); pg.wait_for_selector('.rk', timeout=60000)
            g = [s.strip() for s in pg.locator('.rk span').all_inner_texts()]
            ci = pg.locator('.two input'); ci.nth(0).fill(g[2]); ci.nth(1).fill(g[6]); pg.click('.btn.primary.block'); pg.wait_for_selector('.hero')
            first = pg.evaluate(SEED)
            def snap(): pg.wait_for_timeout(700); return pg.screenshot()
            pg.evaluate("window.__vb.tab('home')"); shots['home'] = snap()
            pg.evaluate("window.__vb.tab('items')"); shots['items'] = snap()
            pg.evaluate("window.__vb.go('detail',{id:'%s'})" % first); shots['detail'] = snap()
            pg.evaluate("window.__vb.tab('gen')"); shots['generator'] = snap()
            pg.evaluate("window.__vb.tab('auth')"); shots['auth'] = snap()
            pg.evaluate("window.__vb.go('health')"); pg.wait_for_timeout(300); shots['health'] = snap()
            pg.evaluate("window.__vb.go('backup')"); pg.wait_for_selector('input[type=password]')
            bp = pg.locator('input[type=password]'); bp.nth(0).fill('Backup-Pass-Alpha-882!'); bp.nth(1).fill('Backup-Pass-Alpha-882!')
            pg.locator('.btn.primary.block').first.click(); pg.wait_for_selector('.ok-card textarea', timeout=60000)
            pg.evaluate("document.querySelector('.main').scrollTop=360"); shots['backup'] = snap()
            pg.evaluate("window.__vb.tab('home')"); pg.evaluate("document.documentElement.setAttribute('data-theme','dark')"); shots['dark'] = snap()
            for i, (name, tx) in enumerate(SCENES, 1):
                headline, bullets = tx[lang]
                compose(cp, work, lang, i, name, shots[name], headline, bullets)
            ctx.close()
        br.close()
    print('screenshots ->', OUT)
main()
