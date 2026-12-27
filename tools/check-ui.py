"""Play the app in Chromium and take screenshots at the supported sizes (tools/shots/).

  uv run --with playwright python tools/check-ui.py             all sizes, one after another
  uv run --with playwright python tools/check-ui.py ipad-port   only the named sizes
  uv run --with playwright python tools/check-ui.py mac:play    only the full play-through (or :steps, every step briefly)
Run several at once to save time.
"""
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHOTS = ROOT / 'tools' / 'shots'
SHOTS.mkdir(exist_ok=True)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/'
# The page shows the typographic minus and <sup>; turn the problem back into text and solve it with the app's own engine
SOLVE = "Algebra.format(Algebra.parse(document.getElementById('problem').textContent))"

with sync_playwright() as pw:
    # Use whichever headless Chromium is already installed, so a Playwright update does not force a download
    have = sorted((pathlib.Path.home() / 'Library/Caches/ms-playwright').glob('chromium_headless_shell-*/*/chrome-headless-shell'))
    br = pw.chromium.launch(executable_path=str(have[-1]) if have else None)
    for name, w, h, scheme in [('mac', 1440, 800, 'light'), ('mac-dark', 1440, 800, 'dark'), ('ipad-land', 1133, 744, 'light'), ('ipad-port', 744, 1133, 'light')]:
        parts = [p for p in ('play', 'steps') if not sys.argv[1:] or name in sys.argv[1:] or f'{name}:{p}' in sys.argv[1:]]
        if not parts: continue
        pg = br.new_page(viewport={'width': w, 'height': h}, color_scheme=scheme)
        errors = []
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        shot = lambda s: pg.screenshot(path=str(SHOTS / f'{name}-{s}.png'))
        fits = lambda: pg.evaluate('document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight')
        # Count the notes started, since a headless browser cannot be listened to
        pg.add_init_script('window.notes = 0; const st = OscillatorNode.prototype.start; OscillatorNode.prototype.start = function (...a) { window.notes++; return st.apply(this, a); };')
        pg.add_init_script('window.said = []; speechSynthesis.speak = (u) => { if (u.volume) window.said.push(u.text); };')
        pg.goto(URL)
        shot('1home')

        if 'play' in parts:
            # ---- falling: 'normal' speed ----
            PICK = '''(right) => { const a = Algebra.parse(document.querySelector('.block.active:not(.hit)').textContent);
              const all = [...document.querySelectorAll('.choice')];
              return 1 + all.findIndex((c) => Algebra.equal(a, Algebra.parse(c.querySelector('.math').textContent)) === right); }'''
            pg.click('#speed [data-v=normal]')
            pg.click('[data-step=like-two]')
            pg.wait_for_timeout(9600)   # long enough for the second problem to enter
            assert fits(), 'the falling screen must fit'
            assert pg.locator('.block').count() == 2, 'the next problem is visible above'
            shot('a-fall')
            pg.keyboard.press(str(pg.evaluate(PICK, True))); pg.wait_for_timeout(200); shot('b-hit')
            assert pg.evaluate('Effects.count()') > 0 and pg.evaluate('notes') == 2, 'confetti and a chime'
            assert pg.locator('#progress i.good').count() == 1
            pg.click(f'.choice:nth-child({pg.evaluate(PICK, False)})')
            shot('c-wrong'); assert pg.locator('.choice.right').count() == 1
            assert '2 / 20' in pg.inner_text('#progress')
            assert pg.evaluate("(() => { const p = document.getElementById('panel'); return p.scrollHeight <= p.clientHeight })()"), 'the explanation must fit'
            pg.keyboard.press('Enter')
            pg.keyboard.press('Space'); assert '一時停止中' in pg.inner_text('#panel'); shot('d-pause')
            y = pg.evaluate("document.querySelector('.block.active:not(.hit)').style.transform"); pg.wait_for_timeout(300)
            assert y == pg.evaluate("document.querySelector('.block.active:not(.hit)').style.transform"), 'nothing moves while paused'
            pg.click('#panel button')
            pg.wait_for_selector('text=線に着きました', timeout=20000)   # too late
            pg.keyboard.press('Enter')
            for _ in range(17):
                pg.wait_for_timeout(270); pg.keyboard.press(str(pg.evaluate(PICK, True)))
            pg.wait_for_selector('#result:not([hidden])', timeout=3000)
            assert '18 / 20' in pg.inner_text('#resultLine') and '時間切れ' in pg.inner_text('#missed'), pg.inner_text('#resultLine')
            assert '17 コンボ' in pg.inner_text('#resultLine')
            shot('e-result')
            pg.click('#gearMenu > button'); pg.click('#sound [data-v=off]'); pg.keyboard.press('Escape'); silent = pg.evaluate('notes')
            # again, the missed two: they wait at the line
            pg.click('text=間違えた2問を直す')
            pg.wait_for_timeout(500)
            for _ in range(2):
                pg.wait_for_timeout(270); pg.keyboard.press(str(pg.evaluate(PICK, True)))
            pg.wait_for_selector('text=直しが終わりました', timeout=3000)
            assert pg.evaluate('notes') == silent, 'no sound when it is off'
            pg.wait_for_timeout(600); assert pg.evaluate('said') == [], 'no voice when the sound is off'
            pg.click('text=段階の一覧')
            assert '点' in pg.inner_text('[data-step=like-two]')

            pg.click('#speed [data-v=wait]')
            # ---- all twenty right, with the sound on ----
            pg.click('#gearMenu > button'); pg.click('#sound [data-v=on]'); pg.keyboard.press('Escape')
            pg.click('[data-step=like-two]')
            for _ in range(20):
                pg.wait_for_timeout(270); pg.keyboard.press(str(pg.evaluate(PICK, True)))
            pg.wait_for_selector('text=ランク S', timeout=3000)
            pg.wait_for_timeout(1300); shot('f-perfect')
            assert pg.evaluate('said') == ['やったー!'], pg.evaluate('said')
            pg.click('text=段階の一覧')
            # ---- writing ----
            pg.click('#mode [data-v=write]')
            pg.click('[data-step=like-two]')
            assert fits(), 'the drill must fit on one screen'
            ans = pg.evaluate(SOLVE)
            # 1: correct, by the on-screen keys
            for ch in ans:
                pg.locator('#pad button', has_text='−' if ch == '-' else ch).first.click()
            shot('2typed')
            pg.click('#enter'); pg.wait_for_timeout(500); shot('3correct')
            pg.wait_for_timeout(700)
            assert pg.locator('#progress i.good').count() == 1, (ans, pg.inner_text('#drill'), errors)
            # 2: unfinished is not a miss; then wrong twice shows the work
            pg.keyboard.type(pg.evaluate("document.getElementById('problem').textContent").replace('−', '-')); pg.keyboard.press('Enter')
            assert 'まだまとめられる' in pg.inner_text('#feedback')
            for _ in range(30): pg.keyboard.press('Backspace')
            pg.keyboard.type('9x^2'); pg.keyboard.press('Enter')
            shot('4wrong'); assert '次数' in pg.inner_text('#feedback')
            pg.keyboard.press('Enter'); shot('5work'); assert fits(), 'the worked answer must fit'
            assert '答え' in pg.inner_text('#feedback')
            pg.keyboard.press('Enter')
            # 3-10: correct, by the keyboard, Enter skips the wait
            for _ in range(8):
                pg.keyboard.type(pg.evaluate(SOLVE)); pg.keyboard.press('Enter'); pg.keyboard.press('Enter')
            assert '9 / 10' in pg.inner_text('#resultLine'), pg.inner_text('#resultLine')
            shot('6result')
            pg.click('text=間違えた1問を直す')
            pg.keyboard.type(pg.evaluate(SOLVE)); pg.keyboard.press('Enter'); pg.keyboard.press('Enter')
            assert '直し' in pg.inner_text('#resultTitle')
            pg.click('text=段階の一覧')
            pg.reload()
            assert '9/10' in pg.inner_text('[data-step=like-two]'), 'the record must survive a reload'
            pg.click('#gearMenu > button'); pg.click('#theme [data-v=dark]')
            assert pg.evaluate("document.documentElement.dataset.theme") == 'dark'
        if 'steps' in parts:
            # ---- every step: one right, one wrong (the longest explanation must fit) ----
            SOLVE_ANY = '''(right) => { const q = document.querySelector('.block.active:not(.hit)'), judge = q.dataset.judge;
              const parts = [...q.querySelectorAll('.math')].map((m) => m.textContent.replace(/、/g, ',').replace(/−/g, '-'));
              let text = parts.pop();
              for (const m of (parts[0] || '').matchAll(/([a-z])=(-?\\d+)/g)) text = text.replaceAll(m[1], `(${m[2]})`);
              const ok = (t) => {
                if (judge === 'solve') {
                  const put = (e) => Algebra.parse(e.replaceAll('x', `(${t.replace('x=', '')})`)), r = /^(.*):(.*)=(.*):(.*)$/.exec(text);
                  const [l, m] = r ? [Algebra.mul(put(r[1]), put(r[4])), Algebra.mul(put(r[2]), put(r[3]))] : text.split('=').map(put);
                  return Algebra.equal(l, m);
                }
                return Algebra.equal(Algebra.parse(text), Algebra.parse(t)) && !(judge && Drills.issueOf({ judge }, t));
              };
              return 1 + [...document.querySelectorAll('.choice .math')].findIndex((c) => ok(c.textContent.replace(/−/g, '-')) === right); }'''
            pg.click('#speed [data-v=wait]')
            for step in pg.evaluate('Drills.STEPS.map((s) => s.id)'):
                pg.click('#course [data-v=%s]' % pg.evaluate('(id) => Drills.PHASES.find((p) => p.steps.some((s) => s.id === id)).course', step))
                pg.click(f'[data-step={step}]')
                pg.wait_for_timeout(270)
                pg.keyboard.press(str(pg.evaluate(SOLVE_ANY, True)))
                pg.wait_for_timeout(270)
                assert pg.locator('#progress i.good').count() == 1, step
                pg.keyboard.press(str(pg.evaluate(SOLVE_ANY, False)))
                assert pg.locator('.choice.right').count() == 1, step
                assert fits() and pg.evaluate("(() => { const p = document.getElementById('panel'); return p.scrollHeight <= p.clientHeight && p.scrollWidth <= p.clientWidth && [...document.querySelectorAll('.choice')].every((c) => c.scrollWidth <= c.clientWidth && c.scrollHeight <= c.clientHeight) })()"), step
                pg.wait_for_timeout(50); assert pg.evaluate('Effects.count()') == 0, 'no confetti over the explanation'
                shot('s-' + step)
                pg.click('#quit')
            # width of every choice over many problems, not just the ones that happened to come up
            pg.click('[data-step=expand-three]')
            wide = pg.evaluate('''() => { const c = document.querySelector('.choice'), m = c.querySelector('.math'), bad = new Set(), rng = Drills.seeded(9);
              for (const st of Drills.STEPS) for (let i = 0; i < 60; i++) { const p = Drills.makeProblem(st, rng); for (const t of Drills.choices(p, rng)) {
                c.className = 'choice' + Fall.sizeOf(t); Dom.renderMath(m, Dom.answerText(p, t));
                if (m.getBoundingClientRect().width > c.clientWidth - 8) bad.add(st.id + ' ' + t); } }
              return [...bad]; }''')
            assert not wide, wide[:8]
            pg.click('#quit')
            shot('g-home-h1')
            # writing with roots: the keypad and the r key
            pg.click('#mode [data-v=write]')
            pg.click('#course [data-v=j1]'); shot('g-home-j1')
            pg.click('[data-step=eq-frac]'); assert pg.inner_text('#eqsign') == 'x=', pg.inner_text('#eqsign')
            pg.keyboard.type('x'); pg.keyboard.press('Enter'); assert '数だけ' in pg.inner_text('#feedback'); shot('g-write-eq'); assert fits(); pg.click('#quit')
            pg.click('[data-step=num-prime]'); n = int(pg.inner_text('#problem')); f, k = [], 2
            while n > 1:
                e = 0
                while n % k == 0: n //= k; e += 1
                if e: f.append(f'{k}^{e}' if e > 1 else str(k))
                k += 1
            base, _, e = f[0].partition('^')
            pg.keyboard.type(base)
            if e: pg.click('#pad [aria-label="累乗"]'); pg.keyboard.type(e)   # a tablet has no ^ key
            pg.click('#pad button:has-text("×")'); pg.keyboard.type('*'.join(f[1:])); shot('g-write-prime')
            pg.keyboard.press('Enter'); assert '正解' in pg.inner_text('#feedback'), f
            pg.click('#quit')
            pg.click('#course [data-v=h1]'); pg.click('[data-step=root-conj]')
            ans = pg.evaluate("Algebra.format(Algebra.parse(document.querySelector('#problem').textContent))")
            pg.keyboard.type('('); pg.click('#pad button:has-text("√")'); pg.keyboard.type('5+r2)/3'); shot('g-write')
            assert pg.evaluate("document.getElementById('answer').textContent") == '(√5+√2)/3'
            assert fits()
            for _ in range(12): pg.keyboard.press('Backspace')
            pg.keyboard.type(ans); pg.keyboard.press('Enter')
            assert pg.inner_text('#feedback') and pg.locator('#progress i.miss').count() == 0

        assert not errors, errors
        pg.close()
        print('ok', name, *parts)
    br.close()
