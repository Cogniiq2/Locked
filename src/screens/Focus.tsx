import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { FlowProps } from './Lock'
import { useStore } from '../data/store'
import { clock, mmss } from '../lib/time'
import { haptic } from '../lib/haptics'
import { Hold, Top, useInvert } from '../ui/parts'

interface Run { standardId: string; day: string; plannedMin: number; startedAt: number; pausedAt: number | null; pausedMs: number; pauses: number }
const KEY = 'locked.focus'
const read = (): Run | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') } catch { return null } }

/** The session is kept as timestamps, so it stays exact through a locked phone or a closed tab. */
export function FocusFlow({ standard, slug, saving, error, finish }: FlowProps) {
  const { d } = useStore()
  const nav = useNavigate()
  const planned = standard.minutes ?? 60
  const [run, setRun] = useState<Run | null>(() => { const r = read(); return r && r.standardId === standard.id && r.day === d.today ? r : null })
  const [now, setNow] = useState(Date.now())
  const [leaving, setLeaving] = useState(false)
  const save = (r: Run | null) => { if (r) localStorage.setItem(KEY, JSON.stringify(r)); else localStorage.removeItem(KEY); setRun(r) }

  const elapsedMs = run ? (run.pausedAt ?? now) - run.startedAt - run.pausedMs : 0
  const total = planned * 60
  const elapsed = Math.min(total, Math.max(0, Math.floor(elapsedMs / 1000)))
  const complete = !!run && elapsed >= total
  const paused = !!run?.pausedAt
  const live = !!run && !paused && !complete
  useInvert(!!run)

  useEffect(() => {
    if (!live) return
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [live])
  useEffect(() => { if (complete) haptic.lock() }, [complete])
  // Keep the screen awake while a session runs, where the browser allows it.
  useEffect(() => {
    if (!live || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    const get = () => navigator.wakeLock.request('screen').then(l => { lock = l }).catch(() => {})
    void get()
    const vis = () => { if (document.visibilityState === 'visible') void get() }
    document.addEventListener('visibilitychange', vis)
    return () => { document.removeEventListener('visibilitychange', vis); void lock?.release() }
  }, [live])

  const begin = () => { haptic.tick(); setNow(Date.now()); save({ standardId: standard.id, day: d.today, plannedMin: planned, startedAt: Date.now(), pausedAt: null, pausedMs: 0, pauses: 0 }) }
  const toggle = () => {
    if (!run) return
    haptic.tick(); setNow(Date.now())
    save(run.pausedAt ? { ...run, pausedAt: null, pausedMs: run.pausedMs + Date.now() - run.pausedAt } : { ...run, pausedAt: Date.now(), pauses: run.pauses + 1 })
  }
  const lock = () => { const r = run!; localStorage.removeItem(KEY); finish({ focus: { plannedMin: planned, seconds: total, pauses: r.pauses } }) }
  const ends = complete ? new Date(run!.startedAt + run!.pausedMs + total * 1000) : new Date(now + (total - elapsed) * 1000)
  const ticks = Array.from({ length: Math.floor(planned / 5) + 1 }, (_, i) => i * 5)

  return (
    <main className="screen focus">
      <Top back={run ? undefined : '/'} label={slug} right={<span className="x mute">{standard.title}</span>} />
      <div className="sp" />
      <span className="x mute">{complete ? 'Recorded' : !run ? 'Session' : paused ? 'Paused' : 'Remaining'}</span>
      <div className="num focus-n" role="timer" aria-label={`${Math.ceil((total - elapsed) / 60)} minutes remaining`}>{complete ? mmss(total) : mmss(total - elapsed)}</div>

      <div className="chrono" aria-hidden="true">
        <div className="chrono-fill" style={{ transform: `scaleX(${elapsed / total})` }} />
        <div className="chrono-ticks">{ticks.map(t => <i key={t} className={t % 15 === 0 ? 'maj' : ''} style={{ left: `${(t / planned) * 100}%` }} />)}</div>
      </div>
      <div className="split m mute chrono-ax"><span>00</span><span>{planned} min</span></div>

      <div className="trio mt40">
        <div><span className="x mute">Elapsed</span><b className="fig">{mmss(elapsed)}</b></div>
        <div><span className="x mute">Pauses</span><b className="fig">{run?.pauses ?? 0}</b></div>
        <div><span className="x mute">{complete ? 'Ended' : 'Ends'}</span><b className="fig">{clock(ends)}</b></div>
      </div>
      <div className="sp" />

      {error && <p className="note err" role="alert" style={{ marginBottom: 16 }}>{error}</p>}
      {!run && <button className="bar" onClick={begin}>Begin<span className="x">{planned}:00</span></button>}
      {run && !complete && (
        <div className="stack g8">
          <button className="bar line center" onClick={toggle}>{paused ? 'Resume' : 'Pause'}</button>
          {leaving
            ? <><Hold danger label="Hold to abandon" onDone={() => { save(null); nav('/') }} />
                <p className="note" style={{ justifyContent: 'center' }}>An abandoned session records nothing.</p></>
            : <button className="link x" style={{ justifySelf: 'center' }} onClick={() => setLeaving(true)}><u>Abandon session</u></button>}
        </div>
      )}
      {complete && <Hold key={String(error)} label={saving ? 'Locking' : 'Hold to lock'} disabled={saving} onDone={lock} />}
    </main>
  )
}
