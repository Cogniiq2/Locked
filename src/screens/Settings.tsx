import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useStore } from '../data/store'
import { kindLabel } from '../data/derive'
import type { Kind, Standard } from '../data/types'
import { hapticsSupported } from '../lib/haptics'
import { longDay, uid } from '../lib/time'
import { Glyph, Hold, Seg, Step, Top, message } from '../ui/parts'

export function Settings() {
  const { snap, repo, email, saveProfile } = useStore()
  const p = snap.profile!
  const nav = useNavigate()
  const [name, setName] = useState(p.name)
  const [erasing, setErasing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (patch: Partial<typeof p>) => saveProfile({ ...p, ...patch }).catch(e => setError(message(e)))
  const live = snap.standards.filter(s => !s.archivedOn).length

  const exportRecord = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), profile: snap.profile, standards: snap.standards, entries: snap.entries }, null, 2)], { type: 'application/json' })
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'locked-record.json' })
    a.click(); URL.revokeObjectURL(a.href)
  }

  return (
    <main className="screen settings enter">
      <Top back="/" label="Account" right={<span className="x mute">Since {longDay(p.startedOn)}</span>} />
      <label className="field mt40"><span className="x mute">Name</span>
        <input value={name} maxLength={40} autoComplete="name" onChange={e => setName(e.target.value)} onBlur={() => { const n = name.trim(); if (n && n !== p.name) void set({ name: n }); else setName(p.name) }} />
      </label>
      {error && <p className="note err mt16" role="alert">{error}</p>}

      <div className="reg mt40">
        <Link className="r plain" to="/settings/standards"><span className="t">Standards</span><span className="aside x">{live} active<Glyph name="go" size={16} /></span></Link>
        <Link className="r plain" to="/account"><span><span className="t" style={{ display: 'block' }}>Sign-in</span>
          <span className="s" style={{ display: 'block' }}>{email ?? (repo.capabilities.account ? 'Not signed in' : 'This device only')}</span></span><span className="aside"><Glyph name="go" size={16} /></span></Link>
        <div className="r plain"><span className="t">Appearance</span><Seg label="Appearance" value={p.appearance} onChange={v => void set({ appearance: v })} options={[['system', 'Auto'], ['light', 'Paper'], ['dark', 'Ink']] as const} /></div>
        <div className="r plain"><span className="t">Weight</span><Seg label="Weight unit" value={p.unit} onChange={v => void set({ unit: v })} options={[['kg', 'kg'], ['lb', 'lb']] as const} /></div>
        <div className="r plain"><span><span className="t" style={{ display: 'block' }}>Haptics</span>
          {!hapticsSupported && <span className="s" style={{ display: 'block' }}>This browser offers no vibration.</span>}</span>
          {hapticsSupported && <Seg label="Haptics" value={p.haptics ? 'on' : 'off'} onChange={v => void set({ haptics: v === 'on' })} options={[['on', 'On'], ['off', 'Off']] as const} />}</div>
        <button className="r plain" onClick={exportRecord}><span><span className="t" style={{ display: 'block' }}>Export the record</span>
          <span className="s" style={{ display: 'block' }}>{snap.entries.length} entries as JSON, without images</span></span><span className="aside"><Glyph name="down" size={16} /></span></button>
      </div>

      <div className="sp" style={{ minHeight: 56 }} />
      {erasing ? (
        <div className="stack g8">
          <p className="note err">{repo.capabilities.account ? 'This deletes your account, every entry and every image. It cannot be undone.' : 'This deletes every entry and image from this device. Nothing is kept elsewhere.'}</p>
          <Hold danger ms={2000} label="Hold to erase everything" onDone={() => repo.eraseAll().then(() => { nav('/'); location.reload() }).catch(e => setError(message(e)))} />
          <button className="link x" style={{ justifySelf: 'center' }} onClick={() => setErasing(false)}><u>Keep the record</u></button>
        </div>
      ) : <button className="link x sig" style={{ alignSelf: 'center' }} onClick={() => setErasing(true)}><u>Erase everything</u></button>}
    </main>
  )
}

export function Standards() {
  const { snap, saveStandards } = useStore()
  const live = snap.standards.filter(s => !s.archivedOn).sort((a, b) => a.order - b.order)
  const move = (i: number, by: number) => {
    const next = [...live]; const [s] = next.splice(i, 1); next.splice(i + by, 0, s)
    void saveStandards([...snap.standards.filter(s => s.archivedOn), ...next.map((s, order) => ({ ...s, order }))])
  }
  return (
    <main className="screen enter">
      <Top back="/settings" label="Standards" right={<span className="x mute">{live.length} active</span>} />
      <p className="p mute mt24">Each standard is due every day. Fewer, held, outweigh many.</p>
      <div className="reg mt24">
        {live.map((s, i) => (
          <div className="r std" key={s.id}>
            <span className="m mute">{String(i + 1).padStart(2, '0')}</span>
            <Link to={`/settings/standards/${s.id}`}><span className="t" style={{ display: 'block' }}>{s.title}</span>
              <span className="s" style={{ display: 'block' }}>{kindLabel[s.kind]}{s.kind === 'focus' ? ` · ${s.minutes} min` : ''}{s.due ? ` · due ${s.due}` : ''}</span></Link>
            <span className="aside">
              <button className="tap" disabled={i === 0} aria-label={`Move ${s.title} up`} onClick={() => move(i, -1)}><Glyph name="up" size={16} /></button>
              <button className="tap" disabled={i === live.length - 1} aria-label={`Move ${s.title} down`} onClick={() => move(i, 1)}><Glyph name="down" size={16} /></button>
            </span>
          </div>
        ))}
      </div>
      <Link to="/settings/standards/new" className="bar line mt24">Add a standard<Glyph name="plus" /></Link>
    </main>
  )
}

const KINDS: readonly (readonly [Kind, string])[] = [['check', 'Word'], ['proof', 'Photo'], ['focus', 'Timer'], ['workout', 'Training']]
const kindNote: Record<Kind, string> = {
  check: 'Locked on your word alone.',
  proof: 'Locked with a photograph taken at that moment.',
  focus: 'Locked by a timed session that runs to its end.',
  workout: 'Locked with a log of exercises, sets and load.',
}

export function StandardEdit() {
  const { id } = useParams()
  const { snap, d, saveStandards } = useStore()
  const nav = useNavigate()
  const existing = snap.standards.find(s => s.id === id)
  const [s, setS] = useState<Standard>(existing ?? { id: uid(), title: '', kind: 'check', order: snap.standards.length, createdOn: d.today })
  const [error, setError] = useState<string | null>(null)
  const [retiring, setRetiring] = useState(false)
  if (id !== 'new' && !existing) return <Navigate to="/settings/standards" replace />
  const commit = (next: Standard) => saveStandards(existing ? snap.standards.map(x => (x.id === next.id ? next : x)) : [...snap.standards, next])
    .then(() => nav('/settings/standards')).catch(e => setError(message(e)))
  const ok = s.title.trim().length > 0

  return (
    <main className="screen enter">
      <Top back="/settings/standards" label={existing ? 'Standard' : 'New standard'} />
      <label className="field mt40"><span className="x mute">Name</span>
        <input autoFocus={!existing} value={s.title} maxLength={32} placeholder="Train" autoCapitalize="sentences" onChange={e => setS({ ...s, title: e.target.value })} /></label>

      <div className="mt40"><span className="x mute">Locked by</span>
        <Seg label="Evidence" value={s.kind} options={KINDS} onChange={kind => !existing && setS({ ...s, kind, minutes: kind === 'focus' ? s.minutes ?? 60 : undefined })} />
        <p className="note">{existing ? 'The evidence of an existing standard is fixed, so its record stays comparable.' : kindNote[s.kind]}</p>
      </div>

      {s.kind === 'focus' && (
        <div className="split mt40" style={{ alignItems: 'center' }}><span className="x">Minutes</span>
          <Step label="minutes" value={s.minutes ?? 60} min={5} max={480} step={5} wide onChange={minutes => setS({ ...s, minutes })} /></div>
      )}
      <div className="split mt24" style={{ alignItems: 'center' }}><span className="x">Due by<br /><span className="mute">Optional</span></span>
        <input className="time fig" type="time" aria-label="Due time" value={s.due ?? ''} onChange={e => setS({ ...s, due: e.target.value || undefined })} /></div>

      <div className="sp" style={{ minHeight: 40 }} />
      {error && <p className="note err" role="alert" style={{ marginBottom: 16 }}>{error}</p>}
      <button className="bar" disabled={!ok} onClick={() => void commit({ ...s, title: s.title.trim() })}>{existing ? 'Save' : 'Add to the protocol'}<Glyph name="go" /></button>
      {existing && (retiring
        ? <div className="stack g8 mt16"><p className="note">Retiring keeps its past entries on the record. It stops being due from today.</p>
            <Hold danger label="Hold to retire" onDone={() => void commit({ ...s, archivedOn: d.today })} /></div>
        : <button className="link x mt8" style={{ alignSelf: 'center' }} onClick={() => setRetiring(true)}><u>Retire this standard</u></button>)}
    </main>
  )
}
