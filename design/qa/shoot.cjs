// Visual QA harness: node design/qa/shoot.cjs [filter]   (needs `npm run dev -- --port 5199`)
const { chromium } = require('playwright')
const path = require('path')
const BASE = 'http://localhost:5199'
const M = { width: 390, height: 844 }, S = { width: 320, height: 568 }, L = { width: 430, height: 932 }, D = { width: 1440, height: 900 }
const click = t => async p => { await p.getByText(t, { exact: false }).first().click(); await p.waitForTimeout(500) }
const shots = [
  { n: 'today', seed: 'rich', path: '/' },
  { n: 'today-dark', seed: 'rich', path: '/', dark: true },
  { n: 'today-held', seed: 'held', path: '/' },
  { n: 'today-broken', seed: 'broken', path: '/' },
  { n: 'today-fresh', seed: 'fresh', path: '/' },
  { n: 'today-long', seed: 'long', path: '/', full: true },
  { n: 'today-small', seed: 'rich', path: '/', vp: S },
  { n: 'today-large', seed: 'rich', path: '/', vp: L },
  { n: 'today-desktop', seed: 'rich', path: '/', vp: D },
  { n: 'record', seed: 'rich', path: '/record', full: true },
  { n: 'record-dark', seed: 'rich', path: '/record', dark: true },
  { n: 'record-empty', seed: 'fresh', path: '/record' },
  { n: 'record-desktop', seed: 'rich', path: '/record', vp: D },
  { n: 'witness', seed: 'rich', path: '/witness', full: true },
  { n: 'witness-none', seed: 'fresh', path: '/witness' },
  { n: 'witness-desktop', seed: 'rich', path: '/witness', vp: D },
  { n: 'standing', seed: 'rich', path: '/standing', full: true },
  { n: 'standing-zero', seed: 'fresh', path: '/standing' },
  { n: 'standing-desktop', seed: 'rich', path: '/standing', vp: D },
  { n: 'entry-photo', seed: 'rich', path: '/', act: click('Cold exposure'), full: true },
  { n: 'entry-workout', seed: 'rich', path: '/', act: click('Train'), full: true },
  { n: 'entry-small', seed: 'rich', path: '/', act: click('Read'), vp: S },
  { n: 'lock-check', seed: 'rich', path: '/', act: click('Lights out') },
  { n: 'lock-focus', seed: 'rich', path: '/', act: click('Deep work') },
  { n: 'lock-focus-running', seed: 'rich', path: '/', act: async p => { await click('Deep work')(p); await p.getByRole('button', { name: /Begin/ }).click(); await p.waitForTimeout(1400) } },
  { n: 'lock-workout', seed: 'fresh', path: '/', act: click('Train'), full: true },
  { n: 'lock-proof-denied', seed: 'fresh', path: '/', act: click('Cold exposure') },
  { n: 'lock-proof-live', seed: 'fresh', path: '/', cam: true, act: async p => { await click('Cold exposure')(p); await p.waitForTimeout(1200) } },
  { n: 'lock-proof-review', seed: 'fresh', path: '/', cam: true, act: async p => { await click('Cold exposure')(p); await p.waitForTimeout(1200); await p.getByRole('button', { name: 'Capture' }).click(); await p.waitForTimeout(500) } },
  { n: 'settings', seed: 'rich', path: '/settings', full: true },
  { n: 'settings-long', seed: 'long', path: '/settings' },
  { n: 'standards', seed: 'rich', path: '/settings/standards' },
  { n: 'standard-new', seed: 'rich', path: '/settings/standards/new' },
  { n: 'account', seed: 'rich', path: '/account' },
  { n: 'onb-0', seed: 'none', path: '/' },
  { n: 'onb-0-dark', seed: 'none', path: '/', dark: true },
  { n: 'onb-1', seed: 'none', path: '/', act: click('Open a record') },
  { n: 'onb-2', seed: 'none', path: '/', full: true, act: async p => { await click('Open a record')(p); await p.getByRole('textbox').fill('Lazar Petrov'); await click('Continue')(p); for (const t of ['Train', 'Deep work', 'Read']) await p.getByRole('checkbox', { name: new RegExp('^' + t) }).click() } },
  { n: 'onb-3', seed: 'none', path: '/', act: async p => { await click('Open a record')(p); await p.getByRole('textbox').fill('Lazar Petrov'); await click('Continue')(p); for (const t of ['Train', 'Deep work', 'Read', 'Lights out']) await p.getByRole('checkbox', { name: new RegExp('^' + t) }).click(); await click('Continue with')(p) } },
]
;(async () => {
  const filter = process.argv[2]
  const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] })
  for (const s of shots.filter(x => !filter || x.n.includes(filter))) {
    const ctx = await b.newContext({ viewport: s.vp ?? M, deviceScaleFactor: 1, colorScheme: s.dark ? 'dark' : 'light', permissions: s.cam ? ['camera'] : [], hasTouch: (s.vp ?? M).width < 1000 })
    const p = await ctx.newPage()
    const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()))
    if (!s.cam) await p.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('denied', 'NotAllowedError')) })
    await p.goto(`${BASE}/?seed=${s.seed}`); await p.waitForLoadState('networkidle')
    if (s.path !== '/') { await p.goto(BASE + s.path); await p.waitForLoadState('networkidle') }
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(900)
    try { if (s.act) await s.act(p) } catch (e) { errs.push('act: ' + e.message.split('\n')[0]) }
    await p.waitForTimeout(900)
    await p.screenshot({ path: path.join(__dirname, 'renders', s.n + '.png'), fullPage: !!s.full })
    if (errs.length) console.log(s.n, 'ERRORS', errs.slice(0, 3))
    await ctx.close()
  }
  await b.close()
})()
