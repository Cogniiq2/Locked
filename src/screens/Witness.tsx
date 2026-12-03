import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../data/store'
import { volumeOf } from '../data/derive'
import type { InboxItem } from '../data/types'
import { clock, dm, group, longDay } from '../lib/time'
import { Dock, Hold, Insignia, Top, message } from '../ui/parts'
import { Photo } from './Entry'
import { markOf } from './Today'

/** The insignia, explained once: the only diagram in the product. */
function Diagram() {
  return (
    <div className="diagram" aria-hidden="true">
      <div><i className="f" /><span className="x">Your word</span></div>
      <div><i /><span className="x mute">Your witness</span></div>
    </div>
  )
}

function Review({ item }: { item: InboxItem }) {
  const { review } = useStore()
  const [returning, setReturning] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const e = item.entry
  const act = (v: 'witnessed' | 'returned') => { setBusy(true); setError(null); review(e.id, v, v === 'returned' ? reason.trim() : undefined).catch(x => { setError(message(x)); setBusy(false) }) }
  const facts = [
    e.workout && `${group(volumeOf(e))} kg in ${e.workout.minutes} min`,
    e.focus && `${Math.round(e.focus.seconds / 60)} min, ${e.focus.pauses} ${e.focus.pauses === 1 ? 'pause' : 'pauses'}`,
  ].filter(Boolean).join(' · ')
  return (
    <article className="review">
      <div className="split"><span className="t">{item.standardTitle}</span><span className="m mute">{dm(e.day)} {clock(e.lockedAt)}</span></div>
      {facts && <p className="s mute">{facts}</p>}
      {e.note && <p className="p mt8">{e.note}</p>}
      {e.mediaId && <Photo mediaId={e.mediaId} />}
      {!e.mediaId && !e.workout && !e.focus && <p className="s mute">Locked on their word. No evidence attached.</p>}
      {error && <p className="note err mt8" role="alert">{error}</p>}
      {returning ? (
        <div className="stack g12 mt16">
          <label className="field sm"><span className="x mute">Reason</span>
            <input autoFocus maxLength={140} value={reason} onChange={x => setReason(x.target.value)} placeholder="What is missing" /></label>
          <div className="pair">
            <button className="bar line center" onClick={() => setReturning(false)} disabled={busy}>Cancel</button>
            <button className="bar center" onClick={() => act('returned')} disabled={busy || reason.trim().length < 3}>Return entry</button>
          </div>
        </div>
      ) : (
        <div className="stack g8 mt16">
          <Hold key={String(error)} label={busy ? 'Signing' : 'Hold to countersign'} disabled={busy} onDone={() => act('witnessed')} />
          <button className="link x" style={{ justifySelf: 'center' }} onClick={() => setReturning(true)}><u>Return it</u></button>
        </div>
      )}
    </article>
  )
}

function Link2() {
  const { repo, reload } = useStore()
  const [code, setCode] = useState<string | null>(null)
  const [entered, setEntered] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const run = (f: () => Promise<void>) => { setBusy(true); setError(null); f().catch(x => setError(message(x))).finally(() => setBusy(false)) }
  return (
    <div className="stack g24 mt40">
      {code ? (
        <div className="stack g8">
          <span className="x mute">Give this code to your witness. Valid seven days.</span>
          <div className="code num">{code}</div>
          {'share' in navigator && <button className="bar line" onClick={() => void navigator.share({ text: `Witness me on Locked. Code ${code}` }).catch(() => {})}>Send the code</button>}
        </div>
      ) : <button className="bar" disabled={busy} onClick={() => run(async () => setCode(await repo.createInvite()))}>Create an invite code</button>}
      <form className="stack g12" onSubmit={e => { e.preventDefault(); run(async () => { await repo.acceptInvite(entered.trim()); await reload() }) }}>
        <label className="field sm"><span className="x mute">Or enter theirs</span>
          <input value={entered} onChange={e => setEntered(e.target.value.toUpperCase())} maxLength={8} autoCapitalize="characters" autoComplete="off" placeholder="8 characters" /></label>
        {error && <p className="note err" role="alert">{error}</p>}
        {entered.trim().length === 8 && <button className="bar" disabled={busy}>Link witness</button>}
      </form>
    </div>
  )
}

export function Witness() {
  const { snap, repo, email, reload } = useStore()
  const [unlinking, setUnlinking] = useState(false)
  const p = snap.partner
  const pending = snap.entries.filter(e => e.witness.state === 'pending').sort((a, b) => b.lockedAt.localeCompare(a.lockedAt))
  const returned = snap.entries.filter(e => e.witness.state === 'returned').sort((a, b) => b.lockedAt.localeCompare(a.lockedAt)).slice(0, 3)
  const title = (id: string) => snap.standards.find(s => s.id === id)?.title ?? ''

  return (
    <main className="screen docked witness enter">
      <Top label="Witness" right={p && <span className="x mute">Since {longDay(p.since)}</span>} />

      {!p && (<>
        <div className="col-a"><Diagram /></div>
        <div className="col-b">
        <h1 className="h mt40">One person reads your entries and signs under them.</h1>
        <p className="p mute mt16">A witnessed entry carries two bars. A returned one carries a break.</p>
        {!repo.capabilities.witness && (
          <p className="note mt40">Linking a witness needs an account on a server. This installation keeps the record on this device only, so entries are locked on your word alone.</p>
        )}
        {repo.capabilities.witness && !email && <Link to="/account" className="bar mt40">Sign in to link a witness</Link>}
        {repo.capabilities.witness && email && <Link2 />}
        </div>
      </>)}

      {p && (<>
        <div className="col-a">
        <section className="wit-hero mt24">
          <span className="num wit-n">{String(snap.inbox.length).padStart(2, '0')}</span>
          <span className="x">{snap.inbox.length === 1 ? 'Entry awaits' : 'Entries await'}<br />your signature</span>
        </section>
        <p className="t mt24">{p.name}</p>
        </div>
        <div className="col-b">

        {snap.inbox.length === 0 && <p className="p mute mt8">Nothing is waiting. Their entries appear here as they lock them.</p>}
        {snap.inbox.map(i => <Review key={i.entry.id} item={i} />)}

        {(pending.length > 0 || returned.length > 0) && (
          <section className="mt56">
            <span className="x">Yours, with {p.name.split(' ')[0]}</span>
            <div className="reg mt8">
              {[...returned, ...pending].map(e => (
                <Link className="r plain" key={e.id} to={`/entry/${e.id}`}>
                  <span><span className="t" style={{ display: 'block' }}>{title(e.standardId)}</span>
                    <span className={`s${e.witness.state === 'returned' ? ' sig' : ''}`} style={{ display: 'block' }}>{dm(e.day)} · {e.witness.state === 'returned' ? e.witness.reason || 'Returned' : 'Awaiting signature'}</span></span>
                  <Insignia state={markOf(e)} />
                </Link>
              ))}
            </div>
          </section>
        )}

        <div className="sp" style={{ minHeight: 56 }} />
        {unlinking
          ? <div className="stack g8"><Hold danger label="Hold to end the link" onDone={() => void repo.unlink().then(reload)} />
              <button className="link x" style={{ justifySelf: 'center' }} onClick={() => setUnlinking(false)}><u>Keep the link</u></button></div>
          : <button className="link x" style={{ alignSelf: 'center' }} onClick={() => setUnlinking(true)}><u>End the link</u></button>}
        </div>
      </>)}
      <Dock />
    </main>
  )
}
