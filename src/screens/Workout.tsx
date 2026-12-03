import { useEffect, useState } from 'react'
import type { FlowProps } from './Lock'
import type { Exercise } from '../data/types'
import { useStore } from '../data/store'
import { group } from '../lib/time'
import { Glyph, Hold, Step, Top } from '../ui/parts'

const LB = 2.20462
interface Draft { exercises: Exercise[]; startedAt: number; minutes: number | null }

export function WorkoutFlow({ standard, slug, saving, error, finish }: FlowProps) {
  const { snap, d } = useStore()
  const unit = snap.profile!.unit
  const key = `locked.draft.${standard.id}.${d.today}`
  const [draft, setDraft] = useState<Draft>(() => {
    try { const s = localStorage.getItem(key); if (s) return JSON.parse(s) } catch { /* fresh draft */ }
    return { exercises: [{ name: '', sets: [{ reps: 8, kg: unit === 'kg' ? 40 : 90 }] }], startedAt: Date.now(), minutes: null }
  })
  // The draft survives a closed tab; weights in it are in the display unit until locked.
  useEffect(() => { localStorage.setItem(key, JSON.stringify(draft)) }, [key, draft])

  const ex = draft.exercises
  const put = (exercises: Exercise[]) => setDraft(x => ({ ...x, exercises }))
  const edit = (i: number, f: (e: Exercise) => Exercise) => put(ex.map((e, j) => (j === i ? f(e) : e)))
  const volume = ex.reduce((t, e) => t + e.sets.reduce((u, s) => u + s.reps * s.kg, 0), 0)
  const sets = ex.reduce((t, e) => t + e.sets.length, 0)
  const minutes = draft.minutes ?? Math.max(1, Math.round((Date.now() - draft.startedAt) / 60000))
  const valid = ex.some(e => e.name.trim() && e.sets.some(s => s.reps > 0))

  const done = () => {
    const k = unit === 'kg' ? 1 : 1 / LB
    const exercises = ex.filter(e => e.name.trim() && e.sets.some(s => s.reps > 0))
      .map(e => ({ name: e.name.trim(), sets: e.sets.filter(s => s.reps > 0).map(s => ({ reps: s.reps, kg: Math.round(s.kg * k * 100) / 100 })) }))
    localStorage.removeItem(key)
    finish({ workout: { exercises, minutes } })
  }

  return (
    <main className="screen enter workout">
      <Top back="/" label={slug} right={<span className="x mute">{standard.title}</span>} />
      <section className="vol mt40" aria-live="polite">
        <div className="num vol-n">{group(volume)}</div>
        <div className="x">{unit} lifted<br /><span className="mute">{sets} {sets === 1 ? 'set' : 'sets'}</span></div>
      </section>

      {ex.map((e, i) => (
        <section className="ex" key={i}>
          <div className="ex-h">
            <span className="m mute">{String(i + 1).padStart(2, '0')}</span>
            <label className="field sm"><span className="sr">Exercise {i + 1}</span>
              <input value={e.name} maxLength={40} placeholder="Exercise" autoCapitalize="words" onChange={v => edit(i, x => ({ ...x, name: v.target.value }))} />
            </label>
            {ex.length > 1 && <button className="tap end mute" aria-label={`Remove exercise ${i + 1}`} onClick={() => put(ex.filter((_, j) => j !== i))}><Glyph name="close" size={16} /></button>}
          </div>
          <div className="set head x mute"><span /><span>Reps</span><span>{unit}</span><span /></div>
          {e.sets.map((s, k) => (
            <div className="set" key={k}>
              <span className="m mute">{k + 1}</span>
              <Step label={`reps, set ${k + 1}`} value={s.reps} max={200} onChange={n => edit(i, x => ({ ...x, sets: x.sets.map((y, z) => (z === k ? { ...y, reps: n } : y)) }))} />
              <Step label={`${unit}, set ${k + 1}`} value={s.kg} step={unit === 'kg' ? 2.5 : 5} max={999} wide onChange={n => edit(i, x => ({ ...x, sets: x.sets.map((y, z) => (z === k ? { ...y, kg: n } : y)) }))} />
              {e.sets.length > 1
                ? <button className="tap end mute" aria-label={`Remove set ${k + 1}`} onClick={() => edit(i, x => ({ ...x, sets: x.sets.filter((_, z) => z !== k) }))}><Glyph name="close" size={16} /></button>
                : <span />}
            </div>
          ))}
          <button className="link x" onClick={() => edit(i, x => ({ ...x, sets: [...x.sets, { ...x.sets[x.sets.length - 1] }] }))}><Glyph name="plus" size={14} /><u>Set</u></button>
        </section>
      ))}

      <button className="bar line mt24" onClick={() => put([...ex, { name: '', sets: [{ reps: 8, kg: unit === 'kg' ? 40 : 90 }] }])}>Add exercise<Glyph name="plus" /></button>

      <div className="split mt40" style={{ alignItems: 'center' }}>
        <span className="x">Duration, min</span>
        <Step label="minutes" value={minutes} min={1} max={600} step={5} wide onChange={n => setDraft(x => ({ ...x, minutes: n }))} />
      </div>
      <div className="sp" style={{ minHeight: 32 }} />
      {error && <p className="note err" role="alert" style={{ marginBottom: 16 }}>{error}</p>}
      {!valid && <p className="note" style={{ marginBottom: 16 }}>Name one exercise with at least one set to lock.</p>}
      <Hold key={String(error)} label={saving ? 'Locking' : 'Hold to lock'} disabled={saving || !valid} onDone={done} />
    </main>
  )
}
