import { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useStore } from '../data/store'
import { derive, verb, volumeOf, activeOn } from '../data/derive'
import { clock, daysBetween, dmy, group, mmss, pad3 } from '../lib/time'
import { Hold, Insignia, Top, message, useInvert } from '../ui/parts'
import { markOf } from './Today'

export function Photo({ mediaId, stamp }: { mediaId: string; stamp?: string }) {
  const { repo } = useStore()
  const [url, setUrl] = useState<string | null | undefined>(undefined)
  useEffect(() => { let on = true; repo.mediaUrl(mediaId).then(u => on && setUrl(u)).catch(() => on && setUrl(null)); return () => { on = false } }, [repo, mediaId])
  return (
    <figure className="photo">
      {url ? <img src={url} alt="Proof photograph" /> : <div className="photo-none x mute">{url === undefined ? 'Reading image' : 'The image is no longer on this device'}</div>}
      <i className="crop tl" /><i className="crop tr" /><i className="crop bl" /><i className="crop br" />
      {stamp && <figcaption className="m">{stamp}</figcaption>}
    </figure>
  )
}

export function Entry() {
  const { id } = useParams()
  const { snap, d, removeEntry } = useStore()
  const nav = useNavigate()
  const fresh = !!(useLocation().state as { fresh?: boolean } | null)?.fresh
  const [striking, setStriking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useInvert()
  const e = snap.entries.find(x => x.id === id)
  const s = e && snap.standards.find(x => x.id === e.standardId)
  if (!e || !s) return <Navigate to="/" replace />

  const word = verb[s.kind] + '.'
  const index = activeOn(snap.standards, e.day).findIndex(x => x.id === s.id) + 1
  const dayNo = daysBetween(snap.profile!.startedOn, e.day) + 1
  const w = e.witness
  const sets = e.workout?.exercises.reduce((t, x) => t + x.sets.length, 0) ?? 0
  const runThen = e.day === d.today ? d.run : derive(snap, e.day).run

  return (
    <main className={`screen entry${fresh ? ' fresh' : ' enter'}`}>
      <Top back={e.day === d.today ? '/' : true} label={`Entry ${String(index).padStart(2, '0')}`} right={<span className="m mute">{dmy(e.day)} · {clock(e.lockedAt, true)}</span>} />
      {e.mediaId && <Photo mediaId={e.mediaId} stamp={`${dmy(e.day)} ${clock(e.lockedAt, true)}`} />}
      {!e.mediaId && <div className="sp" style={{ maxHeight: 120 }} />}

      <h1 className="word fit bolt mt40" style={{ '--n': word.length } as React.CSSProperties}>{word}</h1>
      <p className="t mt16">{s.title}</p>
      {e.note && <p className="p mute mt8">{e.note}</p>}

      <div className="trio mt40">
        {e.workout && <><Fig k="Duration" v={String(e.workout.minutes)} u="min" /><Fig k="Volume" v={group(volumeOf(e))} u="kg" /><Fig k="Sets" v={String(sets)} /></>}
        {e.focus && <><Fig k="Duration" v={mmss(e.focus.seconds)} /><Fig k="Pauses" v={String(e.focus.pauses)} /><Fig k="Day" v={pad3(dayNo)} /></>}
        {!e.workout && !e.focus && <><Fig k="Locked" v={clock(e.lockedAt)} /><Fig k="Day" v={pad3(dayNo)} /><Fig k="Unbroken" v={pad3(runThen)} /></>}
      </div>

      <div className="wit mt40">
        <Insignia state={markOf(e)} large />
        <div>
          <span className="x">{w.state === 'witnessed' ? 'Witnessed' : w.state === 'pending' ? 'Awaiting witness' : w.state === 'returned' ? 'Returned' : 'Your word'}</span>
          <p className={`s${w.state === 'returned' ? ' sig' : ''}`}>
            {w.state === 'witnessed' && `${w.by ?? snap.partner?.name ?? 'Your witness'}${w.at ? `, ${clock(w.at)}` : ''}`}
            {w.state === 'pending' && `${snap.partner?.name ?? 'Your witness'} has not signed yet.`}
            {w.state === 'returned' && (w.reason || 'Returned without a reason.')}
            {w.state === 'none' && 'No witness was linked when this was locked.'}
          </p>
        </div>
      </div>

      {e.workout && (
        <div className="reg mt40">
          {e.workout.exercises.map((x, i) => (
            <div className="r" key={i}>
              <span className="m mute">{String(i + 1).padStart(2, '0')}</span>
              <span><span className="t" style={{ display: 'block' }}>{x.name}</span>
                <span className="s m" style={{ display: 'block' }}>{x.sets.map(t => `${t.reps}×${t.kg}`).join('  ')}</span></span>
            </div>
          ))}
        </div>
      )}

      <div className="sp" style={{ minHeight: 40 }} />
      {e.day === d.today && (striking
        ? <div className="stack g8">
            {error && <p className="note err" role="alert">{error}</p>}
            <Hold key={String(error)} danger label="Hold to strike entry" onDone={() => removeEntry(e.id).then(() => nav('/', { replace: true })).catch(x => setError(message(x)))} />
            <button className="link x" style={{ justifySelf: 'center' }} onClick={() => setStriking(false)}><u>Keep it</u></button>
          </div>
        : <button className="link x" style={{ alignSelf: 'center' }} onClick={() => setStriking(true)}><u>Strike this entry</u></button>)}
      {e.day !== d.today && <p className="x mute" style={{ textAlign: 'center' }}>Closed entries cannot be changed</p>}
    </main>
  )
}

const Fig = ({ k, v, u }: { k: string; v: string; u?: string }) => (
  <div><span className="x mute">{k}</span><b className="fig">{v}{u && <small>{u}</small>}</b></div>
)
