import { useStore } from '../data/store'
import { addDays, dm, longDay } from '../lib/time'
import { Dock, Tally, Top } from '../ui/parts'

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))

export function Standing() {
  const { d } = useStore()
  const { tier, next, run } = d
  const since = run > 0 ? addDays(d.today, -(run - (d.todayStat.held ? 1 : 0))) : null
  const earned = d.marks.filter(m => m.earnedOn)
  const open = d.marks.filter(m => !m.earnedOn)

  return (
    <main className="screen docked standing enter">
      <div className="col-a">
      <section className="field-block invert">
        <Top label="Standing" right={since && <span className="x mute">Since {longDay(since)}</span>} />
        <div className="st-tally">
          <Tally n={tier.n} of={4} />
        </div>
        <h1 className="word st-name">{tier.name}</h1>
        <p className="p mt16">
          {run === 0 && (d.brokenOn ? `The run was cut on ${dm(d.brokenOn.day)}. Standing is held, not kept.` : 'No day has closed yet. The first held day enters you.')}
          {run > 0 && `${run} ${run === 1 ? 'day' : 'days'} unbroken. Longest on record: ${d.longest}.`}
        </p>
        {next && (
          <div className="st-next" role="progressbar" aria-valuemin={0} aria-valuemax={next.from} aria-valuenow={run} aria-label={`Progress to ${next.name}`}>
            <div className="split x"><span>Next — {next.name}</span><span>{run} / {next.from} days</span></div>
            <div className="gauge lg"><i style={{ transform: `scaleX(${Math.min(1, run / next.from)})` }} /></div>
          </div>
        )}
        {!next && <p className="x mt40">The highest standing. It lasts as long as the run does.</p>}
      </section>
      </div>

      <div className="col-b">
      <section className="mt40">
        <div className="split"><span className="x">Marks</span><span className="x mute">{earned.length} of {d.marks.length} · permanent</span></div>
        <div className="reg mt8">
          {earned.map(m => (
            <div className="r plain" key={m.id}>
              <span className="t">{m.title}</span>
              <span className="aside m">{dm(m.earnedOn!)}.{m.earnedOn!.slice(2, 4)}<i className="pip f" /></span>
            </div>
          ))}
          {open.map(m => (
            <div className="r plain open" key={m.id}>
              <span className="t mute">{m.title}</span>
              <span className="aside m">{fmt(Math.floor(m.value * 10) / 10)} / {m.target}<i className="pip" /></span>
            </div>
          ))}
        </div>
      </section>
      </div>
      <Dock />
    </main>
  )
}
