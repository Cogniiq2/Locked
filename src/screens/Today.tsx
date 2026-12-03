import { Link } from 'react-router-dom'
import { useStore } from '../data/store'
import { activeOn, volumeOf } from '../data/derive'
import type { Entry, Standard } from '../data/types'
import { clock, dm, group, pad3, weekday } from '../lib/time'
import { Dock, Glyph, Insignia, initials, useInvert, type Mark } from '../ui/parts'

export const markOf = (e?: Entry): Mark => (!e ? 'open' : e.witness.state === 'none' ? 'locked' : e.witness.state)

const cue: Record<Standard['kind'], string> = { workout: 'Log', focus: 'Begin', proof: 'Capture', check: 'Lock' }

function summary(s: Standard, e: Entry | undefined, partner: string | undefined, now: string) {
  if (!e) {
    const what = s.kind === 'focus' ? `${s.minutes} min` : s.kind === 'workout' ? 'Training log' : s.kind === 'proof' ? 'Photo proof' : 'Your word'
    if (!s.due) return <>{what}</>
    return now > s.due ? <>{what} · <span className="sig">overdue since {s.due}</span></> : <>{what} · due {s.due}</>
  }
  const bits: string[] = []
  if (e.workout) bits.push(`${group(volumeOf(e))} kg`, `${e.workout.minutes} min`)
  if (e.focus) bits.push(`${Math.round(e.focus.seconds / 60)} min`)
  if (e.mediaId) bits.push('Photo')
  bits.push(clock(e.lockedAt))
  if (e.witness.state === 'returned') return <>{bits.join(' · ')} · <span className="sig">returned</span></>
  if (e.witness.state === 'pending') bits.push(partner ? `awaiting ${partner.split(' ')[0]}` : 'awaiting witness')
  return <>{bits.join(' · ')}</>
}

export function Today() {
  const { snap, d } = useStore()
  const act = activeOn(snap.standards, d.today)
  const mine = new Map(snap.entries.filter(e => e.day === d.today).map(e => [e.standardId, e]))
  const next = act.find(s => !mine.has(s.id))
  const held = d.todayStat.held
  const now = clock(new Date())
  useInvert(held)
  const digits = String(d.run).length
  const awaiting = [...mine.values()].filter(e => e.witness.state === 'pending').length

  return (
    <main className={`screen docked today${next || held ? ' acting' : ''}`}>
      <header className="top">
        <span className="x">{weekday(d.today)} {dm(d.today)}</span>
        <span className="right">
          <span className="x mute">{d.todayStat.locked} of {d.todayStat.expected} locked</span>
          <Link to="/settings" className="mono-sq" aria-label="Account and settings"><span className="x">{initials(snap.profile!.name)}</span></Link>
        </span>
      </header>

      <div className="col-a">
      <section className="hero" aria-label={`${d.run} days unbroken`}>
        <div className={`num hero-n${digits > 3 ? ' n4' : ''}`} key={d.run}>{pad3(d.run)}</div>
        <div className="hero-l x">{d.run === 1 ? 'Day' : 'Days'}<br />unbroken</div>
      </section>

      <div className="dayrule" aria-hidden="true">
        {act.map(s => <Insignia key={s.id} state={markOf(mine.get(s.id))} />)}
      </div>

      {d.run === 0 && d.brokenOn && !held && (
        <p className="note err mt16">Broken on {dm(d.brokenOn.day)} with {d.brokenOn.locked} of {d.brokenOn.expected} locked. The count restarts today.</p>
      )}

      </div>
      <div className="col-b">
      <div className="reg mt24">
        {act.map((s, i) => {
          const e = mine.get(s.id)
          return (
            <Link key={s.id} to={e ? `/entry/${e.id}` : `/lock/${s.id}`} className={`r${e ? '' : ' open'}`}>
              <span className="m mute">{String(i + 1).padStart(2, '0')}</span>
              <span><span className="t" style={{ display: 'block' }}>{s.title}</span><span className="s" style={{ display: 'block' }}>{summary(s, e, snap.partner?.name, now)}</span></span>
              <Insignia state={markOf(e)} />
            </Link>
          )
        })}
      </div>

      {act.length === 0 && (
        <div className="stack g16 mt24">
          <p className="p">No standard is set. A day can only be held against something.</p>
          <Link to="/settings/standards/new" className="bar">Set a standard<Glyph name="go" /></Link>
        </div>
      )}


      </div>
      <Dock action={held ? (
        <p className="closing x">{weekday(d.today)} {dm(d.today)} is held{awaiting ? ` · ${awaiting} await witness` : ''}</p>
      ) : next && (
        <Link to={`/lock/${next.id}`} className="bar">
          <span className="clip">{next.title}</span>
          <span className="x cue">{cue[next.kind]}{next.kind === 'focus' ? ` ${next.minutes}:00` : ''}<Glyph name="go" size={16} /></span>
        </Link>
      )} />
    </main>
  )
}
