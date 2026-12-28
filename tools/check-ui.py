"""Play the app in Chromium and take screenshots at the supported sizes (tools/shots/).

  uv run --with playwright python tools/check-ui.py             all sizes, one after another
  uv run --with playwright python tools/check-ui.py ipad-port   only the named sizes
  uv run --with playwright python tools/check-ui.py mac:play    only the full play-through (or :steps, every step briefly; :shoot, shooting the answers)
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
    for name, w, h, scheme in [('mac', 1440, 800, 'light'), ('mac-dark', 1440, 800, 'dark'), ('ipad-land', 1133, 744, 'light'), ('ipad-port', 744, 1133, 'light'),
                                  ('phone', 375, 667, 'light'), ('phone-dark', 375, 667, 'dark'), ('phone-land', 667, 375, 'light'), ('phone-short', 375, 553, 'light')]:   # short: with Safari's bars
        parts = [p for p in ('play', 'steps', 'shoot') if not sys.argv[1:] or name in sys.argv[1:] or f'{name}:{p}' in sys.argv[1:]]
        if not parts: continue
        phone, low = name.startswith('phone'), h < 600
        # On a low phone a long explanation may scroll, but the button to go on is always in view
        PANEL = "(() => { const p = document.getElementById('panel'), a = p.getBoundingClientRect(), b = p.querySelector('.btn').getBoundingClientRect(); return p.scrollWidth <= p.clientWidth && b.top >= a.top && b.bottom <= a.bottom" + ('' if low else ' && p.scrollHeight <= p.clientHeight') + ' })()'
        pg = br.new_page(viewport={'width': w, 'height': h}, color_scheme=scheme)
        errors = []
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        shot = lambda s: pg.screenshot(path=str(SHOTS / f'{name}-{s}.png'))
        fits = lambda: pg.evaluate('document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight')
        # Count the notes started, since a headless browser cannot be listened to
        pg.add_init_script('window.notes = 0; window.pitch = []; const st = OscillatorNode.prototype.start; OscillatorNode.prototype.start = function (...a) { window.notes++; window.pitch.push(Math.round(12 * Math.log2(this.frequency.value / 523.25))); return st.apply(this, a); };')
        pg.add_init_script('window.hits = 0; const bs = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { window.hits++; return bs.apply(this, a); };')
        # What really reaches the output, not only that a sound was started
        pg.add_init_script('''const join = AudioNode.prototype.connect; AudioNode.prototype.connect = function (to, ...r) {
          if (!(to instanceof AudioDestinationNode)) return join.call(this, to, ...r);
          const c = this.context; if (!c.tap) { c.tap = c.createAnalyser(); c.tap.fftSize = 32768; join.call(c.tap, c.destination); window.tap = c.tap; }
          return join.call(this, c.tap, ...r); };
          window.loud = () => { const a = new Float32Array(32768); tap.getFloatTimeDomainData(a); return a.reduce((m, x) => Math.max(m, Math.abs(x)), 0); };''')
        pg.add_init_script('window.said = []; speechSynthesis.speak = (u) => { window.said.push(u.text); };')
        pg.goto(URL)
        assert not errors, errors
        shot('1home')
        pg.evaluate('(() => { const make = Drills.makeSet; Drills.makeSet = (...a) => (window.asked = make(...a)); const mix = Drills.makeMixed; Drills.makeMixed = (...a) => { const l = mix(...a); return (window.asked = l); }; })()')   # the problems of the running set

        assert pg.is_disabled('#weak') and '集まります' in pg.inner_text('#weak'), 'nothing is weak yet'
        if 'play' in parts:
            # ---- falling: 'normal' speed ----
            PICK = '''(right) => { const a = Algebra.parse(document.querySelector('.block.active:not(.hit)').textContent);
              const all = [...document.querySelectorAll('.choice')];
              return 1 + all.findIndex((c) => Algebra.equal(a, Algebra.parse(c.querySelector('.math').textContent)) === right); }'''
            pg.click('#course [data-v=j2]'); pg.click('#speed [data-v=normal]')
            pg.click('[data-step=like-two]')
            pg.wait_for_timeout(9600)   # long enough for the second problem to enter
            assert fits(), 'the falling screen must fit'
            assert pg.locator('.block').count() == 2, 'the next problem is visible above'
            shot('a-fall')
            assert 30 < pg.evaluate('hits') < 90 and pg.evaluate('Beat.bpm()') == 132, ('drums', pg.evaluate('hits'))   # 9.6 s at 132, about 7 hits a second
            assert 0.2 < pg.evaluate('loud()') < 1, ('drums must be heard', pg.evaluate('loud()'))
            led = pg.evaluate('new Promise((r) => { const l = [], t = setInterval(() => { l.push(Beat.lead()); if (l.length === 60) { clearInterval(t); r(l); } }, 15); })')   # over more than one beat
            assert max(led) > 0.05 and min(led) >= 0, led
            pg.keyboard.press(str(pg.evaluate(PICK, True))); pg.wait_for_timeout(200); shot('b-hit')
            assert pg.evaluate('Effects.count()') > 0 and pg.evaluate('notes') == 12, 'confetti and a chord of four notes'
            assert pg.locator('#progress i.good').count() == 1
            pg.click(f'.choice:nth-child({pg.evaluate(PICK, False)})')
            tease = pg.inner_text('.tease'); pg.wait_for_timeout(400)
            assert pg.evaluate('Effects.TEASES[0].map((c) => c.text)').count(tease) == 1 and pg.evaluate('said').pop() == tease, tease
            shot('c-wrong')
            tall = pg.evaluate('''() => { const n = document.querySelector('#panel .tease'), was = n.textContent, bad = [];
              [Effects.TEASES, Effects.LATE, Effects.COMFORTS, Effects.COMFORTS_LATE].forEach((s, k) => s.forEach((l, i) => l.forEach((c) => { n.className = k > 1 ? 'tease kind' : 'tease level' + (i + 1); n.textContent = c.text; if (n.offsetHeight > LIMIT) bad.push(c.text); })));
              n.className = 'tease level4'; n.textContent = Effects.TEASES[3][5].text; return bad; }'''.replace('LIMIT', '70' if phone else '50'))   # two lines on a phone
            assert not tall, ('every tease on one line', tall)
            long = pg.evaluate('''() => { const stage = document.getElementById('stage'), n = Dom.el('p', 'begin'); n.style.animation = 'none'; stage.prepend(n);
              const bad = Effects.STARTS.filter((c) => { n.replaceChildren(c.text, ...(c.from ? [Dom.el('small', '', c.from)] : [])); return n.offsetHeight > 95 || n.scrollWidth > stage.clientWidth; }).map((c) => c.text);
              n.remove(); const all = [Effects.STARTS, Effects.CHEERS].map((l) => l.map((c) => c.text + c.from)).concat([Effects.TEASES.flat(), Effects.LATE.flat(), ...Effects.COMFORTS, ...Effects.COMFORTS_LATE].map((l) => l.map((c) => c.text)));
              return bad.concat(all.flatMap((l) => l.filter((t, i) => l.indexOf(t) !== i))); }''')
            assert not long, ('every start fits, and nothing is listed twice', long)
            pg.wait_for_timeout(1100); shot('c-wrong4'); assert pg.locator('.choice.right').count() == 1
            assert '2 / 20' in pg.inner_text('#progress')
            assert pg.evaluate(PANEL), 'the explanation must fit'
            pg.keyboard.press('Enter')
            pg.keyboard.press('Space'); assert '一時停止中' in pg.inner_text('#panel'); shot('d-pause'); drums = pg.evaluate('hits')
            y = pg.evaluate("document.querySelector('.block.active:not(.hit)').style.transform"); pg.wait_for_timeout(300)
            assert y == pg.evaluate("document.querySelector('.block.active:not(.hit)').style.transform"), 'nothing moves while paused'
            assert drums == pg.evaluate('hits') and pg.evaluate('Beat.bpm()') == 0, 'no drums while paused'
            pg.click('#panel button')
            pg.wait_for_selector('text=線に着きました', timeout=20000)   # too late
            pg.keyboard.press('Enter')
            for k in range(17):
                pg.wait_for_timeout(270); pg.keyboard.press(str(pg.evaluate(PICK, True)))
                if k == 9: assert pg.evaluate('Beat.bpm()') == 140, 'faster with a combo'
            pg.wait_for_selector('#result:not([hidden])', timeout=3000)
            assert '18 / 20' in pg.inner_text('#resultLine') and '時間切れ' in pg.inner_text('#missed'), pg.inner_text('#resultLine')
            assert '17 コンボ' in pg.inner_text('#resultLine')
            shot('e-result'); ended = pg.evaluate('notes'); pg.wait_for_timeout(1200); assert pg.evaluate('notes') == ended, 'no fanfare after a miss'
            pg.click('#gearMenu > button'); pg.click('#sound [data-v=off]'); pg.keyboard.press('Escape'); silent = pg.evaluate('notes'); drums = pg.evaluate('hits'); quiet = len(pg.evaluate('said'))
            # again, the missed two: they wait at the line
            pg.click('text=間違えた2問を直す')
            pg.wait_for_timeout(500)
            for _ in range(2):
                pg.wait_for_timeout(270); pg.keyboard.press(str(pg.evaluate(PICK, True)))
            pg.wait_for_selector('text=直しが終わりました', timeout=3000)
            assert pg.locator('.cheer-from').count() == 1 and pg.locator('.cheer-s').count() == 0, 'no rank for a review'
            assert pg.evaluate('notes') == silent and pg.evaluate('hits') == drums, 'no sound when it is off'
            pg.wait_for_timeout(600); assert len(pg.evaluate('said')) == quiet, 'no voice when the sound is off'
            pg.click('text=段階の一覧')
            assert '点' in pg.inner_text('[data-step=like-two]')
            assert '2種類の文字' in pg.inner_text('#weak') and pg.is_enabled('#weak'), 'two misses make a step weak'

            pg.click('#speed [data-v=wait]')
            # ---- all twenty right, with the sound on ----
            pg.click('#gearMenu > button'); pg.click('#sound [data-v=on]'); pg.keyboard.press('Escape')
            pg.click('[data-step=like-two]')
            hello = pg.inner_text('.stage .begin'); pg.wait_for_timeout(500); shot('h-begin')
            basses, loudest = [], 0
            for _ in range(20):
                pg.wait_for_timeout(270); at = pg.evaluate('pitch.length'); pg.keyboard.press(str(pg.evaluate(PICK, True)))
                basses.append(pg.evaluate('(i) => pitch[i]', at)); loudest = max(loudest, pg.evaluate('loud()'))
            assert basses == ([-12, -17, -15, -20, -19, -24, -19, -17] * 3)[:20], ('the bass of the canon', basses)
            assert loudest < 1, ('drums and chords together must not clip', loudest)
            pg.wait_for_selector('text=ランク S', timeout=3000)
            loud = max((pg.wait_for_timeout(150), pg.evaluate('loud()'))[1] for _ in range(12)); assert 0.4 < loud < 1, ('the big fanfare', loud)
            pg.wait_for_timeout(2000); shot('f-perfect'); assert fits(), 'the cheer must fit'
            pg.wait_for_timeout(2400); end, sparks = [], []   # past 6 s: the first petals are gone, so what flies now is fireworks
            for i in range(12): pg.wait_for_timeout(150); end.append(pg.evaluate('loud()')); sparks.append(pg.evaluate('Effects.count()')); i in (0, 9) and shot(f'f-fireworks{i}')
            assert max(sparks) >= 100, ('fireworks', sparks)
            assert 0.5 < max(end) < 1, ('the finale is loud and does not clip', end)
            said = pg.evaluate('said')[quiet:]; assert len(said) == 2 and hello.startswith(said[0]) and said[1].startswith('やったー! エスだ!') and said[1].endswith(pg.evaluate("document.querySelector('.cheer-from').firstChild.data")) and 'やったー! Sだ! SSS!' in pg.inner_text('#cheer'), (said, hello, pg.inner_text('#cheer'))
            assert pg.evaluate("Effects.CHEERS.every((c, i, l) => { const a = Effects.begin(), b = Effects.begin(); return a !== b; })"), 'never the same cheer twice in a row'
            assert pg.evaluate('(Effects.begin(), [...Array(9)].map((_, i) => Effects.wrong(i % 3 === 2).level))') == [1, 1, 2, 2, 3, 3, 4, 4, 4], 'bolder with every second mistake'
            assert pg.evaluate('(Effects.begin(), Effects.wrong().level)') == 1, 'mild again in a new set'
            # an output that has died (as on an iPhone) is replaced at the next sound
            assert pg.evaluate('''async () => { const dead = Effects.audio(); await dead.suspend(); dead.resume = () => Promise.resolve();
              const wait = (ms) => new Promise((r) => setTimeout(r, ms)); await wait(50); Effects.audio(); await wait(1200);
              const fresh = Effects.audio(); await wait(300); return fresh !== dead && fresh.state === 'running' && fresh === Effects.audio(); }'''), 'a dead output is replaced'
            pg.click('text=段階の一覧')
            assert pg.is_disabled('#weak'), 'a set without a miss clears its step'
            # the drums stay off after a reload, with the chimes still on
            pg.click('#gearMenu > button'); assert pg.get_attribute('#miss [data-v=tease]', 'aria-pressed') == 'true'; pg.click('#miss [data-v=cheer]'); shot('i-menu'); pg.click('#drums [data-v=off]'); pg.keyboard.press('Escape'); pg.reload()
            assert pg.get_attribute('#drums [data-v=off]', 'aria-pressed') == 'true' and pg.get_attribute('#miss [data-v=cheer]', 'aria-pressed') == 'true', 'the choice is kept'
            pg.click('[data-step=like-two]'); pg.wait_for_timeout(400); assert pg.evaluate('hits') == 0, 'no drums when they are off'
            pg.keyboard.press(str(pg.evaluate(PICK, True))); assert pg.evaluate('notes') > 0; pg.wait_for_timeout(250)
            assert 0.25 < pg.evaluate('loud()') < 1, ('the chord by itself is loud enough', pg.evaluate('loud()'))
            pg.keyboard.press(str(pg.evaluate(PICK, False))); kind = pg.inner_text('#panel .tease.kind'); pg.wait_for_timeout(400); shot('c-kind')
            assert pg.evaluate('(t) => Effects.COMFORTS[0].some((c) => c.text === t)', kind) and pg.evaluate('said').pop() == kind and pg.evaluate(PANEL), kind
            assert pg.evaluate("(() => { const w = Effects.wrong(true); return Effects.COMFORTS_LATE[0].some((c) => c.text === w.text); })()"), 'kind when it is too late, too'
            pg.click('#quit')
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
            shot('4wrong'); assert pg.locator('.feedback .tease.kind').count() == 1 and fits(); assert '次数' in pg.inner_text('#feedback')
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
        if 'shoot' in parts:
            # ---- shooting the answers ----
            AIM = '''(right) => { const p = asked[document.querySelectorAll('#progress i.good, #progress i.miss').length], t = Dom.math(Dom.answerText(p, p.answer)).textContent;
              return 1 + [...document.querySelectorAll('.ufo:not(:disabled) .math')].findIndex((c) => (c.textContent === t) === right); }'''
            pg.click('#mode [data-v=shoot]'); shot('u-home'); assert fits() or pg.evaluate('document.documentElement.scrollWidth <= innerWidth')
            pg.click('#course [data-v=j2]'); pg.click('#speed [data-v=normal]'); pg.click('[data-step=like-two]'); pg.wait_for_timeout(2700)
            assert fits() and pg.locator('.ufo').count() == 4 and not pg.is_visible('#choices'); shot('u-sky'); bar = pg.evaluate("document.getElementById('stage').getBoundingClientRect().top")
            place = "[...document.querySelectorAll('.ufo')].map((u) => u.style.transform).join()"; at = pg.evaluate(place); pg.wait_for_timeout(200); assert at != pg.evaluate(place), 'they move'
            was = pg.evaluate('notes'); pg.click('.ufo >> nth=%d' % (pg.evaluate(AIM, True) - 1), force=True)   # a moving target: no waiting for it to stand still
            pg.wait_for_timeout(60); shot('u-shot'); pg.wait_for_timeout(200); shot('u-boom')
            assert pg.locator('#progress i.good').count() == 1 and pg.evaluate('notes') - was == 13 and pg.evaluate('Effects.count()') > 0, 'one shot and a chord'
            pg.wait_for_timeout(400); assert pg.locator('.ufo').count() == 4, 'the old ones are gone'
            pg.keyboard.press(str(pg.evaluate(AIM, False))); pg.wait_for_timeout(260); assert pg.locator('.ufo.shield').count() == 1; shot('u-back')
            pg.wait_for_selector('#panel .tease', timeout=1500); shot('u-wrong'); assert pg.evaluate(PANEL) and pg.evaluate('Effects.count()') == 0
            assert low or pg.is_visible('.picked')
            pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
            pg.keyboard.press('Space'); at = pg.evaluate(place); assert '一時停止中' in pg.inner_text('#panel') and not pg.is_visible('.base-ask'); pg.wait_for_timeout(300); assert at == pg.evaluate(place), 'nothing moves while paused'
            pg.click('#panel button'); pg.wait_for_selector('text=UFO が地面に着きました', timeout=20000); assert pg.locator('.picked').count() == 0; pg.keyboard.press('Enter')
            for k in range(17):
                pg.wait_for_timeout(270)
                if k == 16: pg.wait_for_timeout(1200); assert pg.locator('.boss').count() == 1; shot('u-boss'); assert fits() and bar == pg.evaluate("document.getElementById('stage').getBoundingClientRect().top") and pg.evaluate("document.querySelector('#progress span').getBoundingClientRect().right < document.getElementById('score').getBoundingClientRect().left || innerWidth < 640"), 'a long score stays in the bar'
                else: assert pg.locator('.boss').count() == 0
                pg.keyboard.press(str(pg.evaluate(AIM, True))); pg.wait_for_timeout(60)
                if k == 6: assert pg.locator('.laser').count() == 1; shot('u-laser')
                pg.wait_for_timeout(110)
            pg.wait_for_timeout(100); shot('u-bossboom')
            pg.wait_for_selector('#result:not([hidden])', timeout=3000); assert '18 / 20' in pg.inner_text('#resultLine') and '17 コンボ' in pg.inner_text('#resultLine'), pg.inner_text('#resultLine')
            pg.click('text=間違えた2問を直す'); pg.wait_for_timeout(300)
            for _ in range(2): pg.wait_for_timeout(270); pg.evaluate('(i) => document.querySelectorAll(".ufo:not(:disabled)")[i - 1].click()', pg.evaluate("(() => { const q = document.querySelector('.base-ask').textContent, p = asked.find((x) => Dom.problem(x).textContent === q), t = Dom.math(p.answer).textContent; return 1 + [...document.querySelectorAll('.ufo:not(:disabled) .math')].findIndex((c) => c.textContent === t); })()")); pg.wait_for_timeout(170)
            pg.wait_for_selector('text=直しが終わりました', timeout=3000); pg.click('text=段階の一覧')
            assert '点' in pg.inner_text('[data-step=like-two]'); pg.click('#mode [data-v=fall]'); assert 'まだ記録なし' in pg.inner_text('[data-step=like-two]'), 'its own record'; pg.click('#mode [data-v=shoot]')
            pg.wait_for_timeout(450); pg.reload(); assert pg.get_attribute('#mode [data-v=shoot]', 'aria-pressed') == 'true' and '点' in pg.inner_text('[data-step=like-two]')
            # every step, alone and as the boss: the UFOs have room to come down, stay on the stage, never touch, and can be read
            bad = pg.evaluate('''() => { const bad = {}, $ = (id) => document.getElementById(id), stage = $('stage'); $('home').hidden = true; $('fall').hidden = false; document.body.dataset.page = 'fall'; $('progress').hidden = $('score').hidden = $('pause').hidden = $('quit').hidden = false;
              const none = () => {}, dots = (m, now, n) => $('progress').replaceChildren(...Array.from({ length: n }, () => Dom.el('i')), Dom.el('span', '', '20 / 20'));
              let seed = 1;
              for (const st of Drills.STEPS) for (const boss of [false, true]) for (const q of Drills.makeSet(st, 10, Drills.seeded(seed++)).slice(0, 7)) {
                const p = { ...q, label: `${Drills.PHASES.find((ph) => ph.steps.includes(st)).title}: ${st.title}` };
                // the boss comes for the last of a long set, so say that every one is the last
                const list = boss ? Array(10).fill(p) : [p];
                const g = Shoot.start({ list, speed: 'wait', weightOf: () => 1, onProgress: () => dots(0, 0, 20), onSlip: none, onMark: none, onEnd: none });
                const m = g.field.plan(), box = stage.getBoundingClientRect(), us = [...stage.querySelectorAll('.ufo')], r = us.map((u) => u.getBoundingClientRect()), say = (what, n) => { const k = st.id + (boss ? ' boss ' : ' ') + what; if (!(k in bad) || n < bad[k][0]) bad[k] = [Math.round(n), q.text]; };
                if (m.travel < (innerHeight < 600 ? 30 : 50)) say('travel', m.travel);
                if (boss !== !!stage.querySelector('.boss')) say('boss', 0);
                r.forEach((a, i) => { if (a.left < box.left || a.right > box.right) say('outside', a.left - box.left); r.forEach((b, j) => { if (j > i && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) say('touch', 0); }); });
                us.forEach((u) => { const t = u.lastChild, size = parseFloat(getComputedStyle(t).fontSize); if (size < 14) say('small', size); if (t.getBoundingClientRect().width > u.clientWidth - 8) say('wide', 0); });
                const ask = stage.querySelector('.base-ask'), size = parseFloat(getComputedStyle(ask.firstChild).fontSize); if (size < 17) say('question', size); if (ask.scrollWidth > ask.clientWidth) say('question wide', 0);
                g.stop(); }
              return bad; }''')
            assert not bad, bad
            pg.reload(); pg.click('#mode [data-v=shoot]'); pg.click('#speed [data-v=wait]')
            for c, step in [('j1', 'eq-frac'), ('j2', 'sys-frac'), ('h1', 'expand-three'), ('h1', 'quad-formula')]:
                pg.click(f'#course [data-v={c}]'); pg.click(f'[data-step={step}]'); pg.wait_for_timeout(2600); shot('u-' + step); assert fits(), step; pg.click('#quit')
            assert not errors, errors
            pg.click('#mode [data-v=fall]')
        if 'steps' in parts:
            # ---- every step: one right, one wrong (the longest explanation must fit) ----
            SOLVE_ANY = '''(right) => { const q = document.querySelector('.block.active:not(.hit)'), judge = q.dataset.judge, now = asked[document.querySelectorAll('#progress i.good, #progress i.miss').length];
              // Two-number answers and problems in words: the app's own marking, which the tests in test/ check on its own
              if (now.note || ['pair', 'line', 'roots'].includes(judge)) return 1 + [...document.querySelectorAll('.choice .math')].findIndex((c) => (Drills.check(now, c.textContent.replace(/[a-z]=/g, '').replace(/、/g, ',').replace(/−/g, '-')).status === 'correct') === right);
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
            if not low:   # the same many problems every time, with every explanation a choice can bring: a random one or two would miss the rare long ones
                pg.click('[data-step=num-add]'); pg.wait_for_timeout(270)
                over = pg.evaluate('''() => { const { el, problem, note, work, button, fit } = Dom, panel = document.getElementById('panel'), bad = {}; panel.hidden = false;
                  let seed = 1;
                  for (const st of Drills.STEPS) for (const q of [1, 2, 3, 4].flatMap(() => Drills.makeSet(st, 10, Drills.seeded(seed++)))) {
                    const wrong = Drills.choices(q, Drills.seeded(seed++)).filter((c) => c !== q.answer).map((c) => Drills.check(q, c));
                    for (const r of [...new Map(wrong.map((r) => [r.message, r])).values(), { message: '線に着きました。答えはこうなります。' }]) {
                      const head = el('p', 'panel-problem'), again = problem(q); head.append(again);
                      panel.replaceChildren(el('p', 'tease level4', Effects.TEASES[3][5].text), head, note(r), work(q), button('次へ', () => {}, 'btn main')); fit([[again, panel]]);
                      const px = Math.max(panel.scrollHeight - panel.clientHeight, panel.scrollWidth - panel.clientWidth);
                      if (px > (bad[st.id] || [0])[0]) bad[st.id] = [px, q.text, r.message];
                    } }
                  return bad; }''')
                assert not over, ('every explanation fits', over); pg.click('#quit')
            for step in pg.evaluate('Drills.STEPS.map((s) => s.id)'):
                pg.click('#course [data-v=%s]' % pg.evaluate('(id) => Drills.PHASES.find((p) => p.steps.some((s) => s.id === id)).course', step))
                pg.click(f'[data-step={step}]')
                pg.wait_for_timeout(270)
                pg.keyboard.press(str(pg.evaluate(SOLVE_ANY, True)))
                pg.wait_for_timeout(270)
                assert pg.locator('#progress i.good').count() == 1, step
                pg.keyboard.press(str(pg.evaluate(SOLVE_ANY, False)))
                assert pg.locator('.choice.right').count() == 1, step
                assert fits() and pg.evaluate(PANEL) and pg.evaluate("(() => { return [...document.querySelectorAll('.choice')].every((c) => c.scrollWidth <= c.clientWidth && c.scrollHeight <= c.clientHeight) })()"), step
                pg.wait_for_timeout(50); assert pg.evaluate('Effects.count()') == 0, 'no confetti over the explanation'
                shot('s-' + step)
                pg.click('#quit')
            # ---- the weak steps: by now every step has one miss ----
            assert 'ほか72段階' in pg.inner_text('#weak'), pg.inner_text('#weak'); shot('w-home')
            if name == 'mac':   # a quick problem must not overtake a slow one below it
                pg.click('#speed [data-v=fast]'); pg.click('#weak'); gap = []
                for _ in range(60):
                    pg.wait_for_timeout(100)
                    if pg.is_visible('#panel'): pg.keyboard.press('Enter')
                    gap += pg.evaluate("(() => { const b = [...document.querySelectorAll('.block:not(.hit)')].map((n) => n.getBoundingClientRect()); return b.length > 1 ? [b[0].bottom - b[1].bottom] : []; })()")
                assert gap and min(gap) > 60, gap
                pg.click('#quit'); pg.click('#speed [data-v=wait]')
            pg.wait_for_timeout(450)   # writes to the storage are batched
            pg.click('#weak'); pg.wait_for_timeout(2600); shot('w-fall'); assert fits(); pg.click('#quit')
            before = pg.evaluate("(Object.values(JSON.parse(localStorage['dojo.algebra.progress.v1']).weak).reduce((a, b) => a + b))")
            pg.click('#weak'); assert pg.evaluate('new Set(asked.map((p) => p.step)).size') == 20
            for i in range(20):
                pg.wait_for_timeout(270)
                assert pg.inner_text('.block.active:not(.hit) .label') == pg.evaluate('(i) => asked[i].label', i)
                pg.keyboard.press(str(pg.evaluate(SOLVE_ANY, i != 7)))
                if i == 7: assert fits() and pg.evaluate(PANEL); pg.keyboard.press('Enter')
            pg.wait_for_selector('#result:not([hidden])', timeout=3000)
            assert '苦手な問題: ランク A' in pg.inner_text('#resultTitle') and '残りの苦手は' in pg.inner_text('#resultLine') and pg.locator('text=次の段階').count() == 0; shot('w-result')
            pg.click('text=間違えた1問を直す'); pg.wait_for_timeout(270); pg.keyboard.press(str(pg.evaluate("(right) => { const p = asked[7]; return 1 + [...document.querySelectorAll('.choice .math')].findIndex((c) => c.textContent === Dom.math(Dom.answerText(p, p.answer)).textContent); }", True)))
            pg.wait_for_selector('text=直しが終わりました', timeout=3000); pg.click('text=段階の一覧'); pg.wait_for_timeout(450)
            assert pg.evaluate("(Object.values(JSON.parse(localStorage['dojo.algebra.progress.v1']).weak).reduce((a, b) => a + b))") == before - 19 + 2, 'right: -1, wrong: +2, a review: no change'
            pg.click('#mode [data-v=write]'); assert '10問' in pg.inner_text('#weak')
            # writing: every step fits on the screen, as in a mixed set, also with its longest answer typed
            tall = pg.evaluate('''() => { const mix = Drills.makeMixed, bad = [], e = document.documentElement;
              for (const st of Drills.STEPS) {
                Drills.makeMixed = (w, n, rng) => (window.asked = mix({ [st.id]: 1 }, n, rng));
                document.getElementById('weak').click();
                const p = asked[0]; Dom.renderMath(document.getElementById('answer'), p.answer);
                if (e.scrollHeight > innerHeight || e.scrollWidth > innerWidth) bad.push(`${st.id} ${e.scrollHeight - innerHeight} ${p.text}`);
                document.getElementById('quit').click(); }
              Drills.makeMixed = (...a) => { const l = mix(...a); return (window.asked = l); };
              return bad; }''')
            assert not tall, tall
            pg.click('#weak')
            for i in range(10):   # every step brings its own keys
                a = pg.evaluate('(i) => asked[i].answer', i); pg.keyboard.type(a.replace('√', 'r').replace('±', 'p').replace('×', '*'))
                if i == 1: shot('w-write')
                assert fits(), a; pg.keyboard.press('Enter'); assert '正解' in pg.inner_text('#feedback'), (a, pg.inner_text('#drill')); pg.keyboard.press('Enter')
            assert '苦手な問題: ランク S' in pg.inner_text('#resultTitle'); pg.click('text=段階の一覧'); pg.click('#mode [data-v=fall]'); pg.click('#course [data-v=h1]')
            # width of every choice over many problems, not just the ones that happened to come up
            pg.click('[data-step=expand-three]')
            wide = pg.evaluate('''() => { const c = document.querySelector('.choice'), m = c.querySelector('.math'), bad = new Set(), rng = Drills.seeded(9);
              for (const st of Drills.STEPS) for (let i = 0; i < 60; i++) { const p = Drills.makeProblem(st, rng); c.parentElement.classList.toggle('stack', Fall.stacks(p)); for (const t of Drills.choices(p, rng)) {
                c.className = 'choice' + Fall.sizeOf(t); Dom.renderMath(m, Dom.answerText(p, t)); Dom.refit([[m, c]]);
                if (parseFloat(getComputedStyle(m).fontSize) < 14) bad.add('small ' + st.id + ' ' + t);
                if (m.getBoundingClientRect().width > c.clientWidth - 8) bad.add(st.id + ' ' + t); } }
              return [...bad]; }''')
            assert not wide, wide[:8]
            # the problems themselves: never wider than the stage, never too small to read
            wide = pg.evaluate('''() => { const stage = document.getElementById('stage'), node = Dom.el('div', 'block active'), bad = new Set(), rng = Drills.seeded(11); stage.append(node);
              for (const st of Drills.STEPS) for (let i = 0; i < 40; i++) { const t = Dom.problem({ ...Drills.makeProblem(st, rng), label: `${Drills.PHASES.find((ph) => ph.steps.includes(st)).title}: ${st.title}` }); node.replaceChildren(t); Dom.refit([[t, stage, 48]]);
                if (node.offsetWidth > stage.clientWidth || parseFloat(getComputedStyle(t).fontSize) < 18) bad.add(st.id + ' ' + t.textContent); }
              node.remove(); return [...bad]; }''')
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
            pg.click('#course [data-v=j2]'); shot('g-home-j2'); pg.click('[data-step=sys-paren]'); assert pg.inner_text('#eqsign').replace(' ', '') == '(x、y)=', pg.inner_text('#eqsign')
            x, y = pg.evaluate('asked[0].answer').split(',')
            pg.keyboard.type(x); pg.keyboard.press('Enter'); assert '区切って' in pg.inner_text('#feedback')
            pg.click('#pad button:has-text(",")'); pg.keyboard.type(y); shot('g-write-pair'); assert fits(); pg.keyboard.press('Enter'); assert '正解' in pg.inner_text('#feedback'); pg.click('#quit')
            pg.click('[data-step=fn-two]'); pg.keyboard.type(pg.evaluate('asked[0].answer')); shot('g-write-line'); assert fits(); pg.keyboard.press('Enter'); assert '正解' in pg.inner_text('#feedback'); pg.click('#quit')
            pg.click('#course [data-v=h1]'); pg.click('[data-step=quad-half]'); assert pg.inner_text('#eqsign') == 'x='
            ans = pg.evaluate('asked[0].answer')
            for ch in ans:   # the signs that a tablet's keyboard lacks, by the keypad
                pg.click(f'#pad button:has-text("{ch}")') if ch in '±√' else pg.keyboard.type(ch)
            shot('g-write-roots'); assert fits(); pg.keyboard.press('Enter'); assert '正解' in pg.inner_text('#feedback'), ans
            pg.click('#quit'); pg.click('[data-step=quad-factor]'); assert pg.locator('#pad button:has-text(",")').count() == 1; pg.click('#quit')
            pg.click('[data-step=root-conj]')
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
