import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { useStore } from '../data/store'
import { activeOn } from '../data/derive'
import type { Entry, Standard } from '../data/types'
import { uid } from '../lib/time'
import { Hold, Top, message } from '../ui/parts'
import { ProofFlow } from './Proof'
import { WorkoutFlow } from './Workout'
import { FocusFlow } from './Focus'

export interface FlowProps {
  standard: Standard
  /** "Entry 02 of 05" */
  slug: string
  saving: boolean
  error: string | null
  finish(part: Partial<Entry>, media?: Blob): void
}

export function LockRoute() {
  const { id } = useParams()
  const { snap, d, lock } = useStore()
  const nav = useNavigate()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const act = activeOn(snap.standards, d.today)
  const standard = act.find(s => s.id === id)
  const existing = snap.entries.find(e => e.standardId === id && e.day === d.today)
  if (!standard) return <Navigate to="/" replace />
  if (existing && !saving) return <Navigate to={`/entry/${existing.id}`} replace />

  const finish = async (part: Partial<Entry>, media?: Blob) => {
    setSaving(true); setError(null)
    try {
      const e = await lock({ id: uid(), standardId: standard.id, day: d.today, lockedAt: new Date().toISOString(), witness: { state: snap.partner ? 'pending' : 'none' }, ...part }, media)
      nav(`/entry/${e.id}`, { replace: true, state: { fresh: true } })
    } catch (err) {
      setError(`The entry was not saved. ${message(err)}`); setSaving(false)
    }
  }
  const n = (x: number) => String(x).padStart(2, '0')
  const props: FlowProps = { standard, slug: `Entry ${n(act.indexOf(standard) + 1)} of ${n(act.length)}`, saving, error, finish }
  switch (standard.kind) {
    case 'proof': return <ProofFlow {...props} />
    case 'workout': return <WorkoutFlow {...props} />
    case 'focus': return <FocusFlow {...props} />
    default: return <CheckFlow {...props} />
  }
}

function CheckFlow({ standard, slug, saving, error, finish }: FlowProps) {
  const [note, setNote] = useState('')
  return (
    <main className="screen enter">
      <Top back="/" label={slug} right={standard.due && <span className="x mute">Due {standard.due}</span>} />
      <h1 className="word fit mt56" style={{ '--n': Math.max(5, longest(standard.title)) } as React.CSSProperties}>{standard.title}</h1>
      <p className="p mt24">No evidence is attached to this standard. Locking it is your word.</p>
      <label className="field mt40">
        <span className="x mute">Note, optional</span>
        <textarea rows={2} maxLength={280} value={note} onChange={e => setNote(e.target.value)} placeholder="What was done" />
      </label>
      <div className="sp" />
      {error && <p className="note err" role="alert" style={{ marginBottom: 16 }}>{error}</p>}
      <Hold key={String(error)} label={saving ? 'Locking' : 'Hold to lock'} disabled={saving} onDone={() => finish({ note: note.trim() || undefined })} />
    </main>
  )
}

export const longest = (s: string) => Math.max(...s.split(/\s+/).map(w => w.length))
