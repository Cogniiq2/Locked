import { useMemo, useState } from 'react'
import { useStore } from '../data/store'
import { rangeStats, type DayStat } from '../data/derive'
import { dm, group } from '../lib/time'
import { Dock, Seg, Top } from '../ui/parts'

const SPANS = [['30', '30 D'], ['90', '90 D'], ['365', '1 Y']] as const
type Span = (typeof SPANS)[number][0]
const WD = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const WDL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

interface Col { ratio: number; broken: boolean; label: string }
function columns(days: DayStat[], weekly: boolean): Col[] {
  const live = days.filter(x => x.expected > 0)
  if (!weekly) return live.map(x => ({ ratio: x.locked / x.expected, broken: !x.held, label: dm(x.day) }))
  const out: Col[] = []
  for (let i = 0; i < live.length; i += 7) {
    const w = live.slice(i, i + 7)
    out.push({ ratio: w.reduce((t, x) => t + x.locked, 0) / w.reduce((t, x) => t + x.expected, 0), broken: w.some(x => !x.held), label: dm(w[0].day) })
  }
  return out
}

export function Record() {
  const { snap, d } = useStore()
  const [span, setSpan] = useState<Span>('90')
  const st = useMemo(() => rangeStats(snap, d, Number(span)), [snap, d, span])
  const weekly = span === '365'
  const cols = columns(st.days, weekly)
  const pct = st.adherence === null ? null : Math.round(st.adherence * 100)
  const worst = st.weekdays.reduce<number | null>((w, v, i) => (v !== null && (w === null || v < st.weekdays[w]!) ? i : w), null)
  const W = 342, H = 56, step = W / Math.max(cols.length, 30), bw = Math.max(1, Math.min(6, step * 0.58))
  const breaks = cols.filter(c => c.broken).length

  return (
    <main className="screen docked record enter">
      <Top label="Record" right={<Seg label="Range" value={span} options={SPANS} onChange={setSpan} />} />

      {pct === null ? (
        <section className="mt56 stack g24">
          <div className="num rec-n mute">00</div>
          <p className="p">The record opens when the first day closes. Until then there is nothing to measure.</p>
        </section>
      ) : (<>
        <div className="col-a">
        <section className="rec-hero mt24" aria-label={`Adherence ${pct} percent`}>
          <span className="num rec-n">{pct}</span><sup>%</sup>
          <span className="x rec-l">Adherence<br /><span className="mute">{st.days.length} {st.days.length === 1 ? 'day' : 'days'}</span></span>
        </section>

        <section className="mt40">
          <div className="split"><span className="x">By {weekly ? 'week' : 'day'}</span><span className={`x ${breaks ? 'sig' : 'mute'}`}>{breaks} {weekly ? (breaks === 1 ? 'week' : 'weeks') : (breaks === 1 ? 'day' : 'days')} broken</span></div>
          <svg className="strip" viewBox={`0 0 ${W} ${H + 12}`} preserveAspectRatio="none" role="img" aria-label={`Adherence by ${weekly ? 'week' : 'day'}: ${breaks} broken`}>
            {cols.map((c, i) => {
              const h = Math.max(c.ratio * H, c.ratio > 0 ? 3 : 0)
              return (
                <g key={i}>
                  {h > 0 && <rect x={i * step} y={H - h} width={bw} height={h} fill="var(--ink)" opacity={c.broken ? 0.42 : 1} />}
                  {c.broken && <rect x={i * step} y={H + 4} width={bw} height={8} fill="var(--signal)" />}
                </g>
              )
            })}
            <rect x="0" y={H + 1} width={W} height="1" fill="var(--faint)" />
          </svg>
          <div className="split m mute"><span>{cols[0]?.label}</span><span>{dm(d.today)}</span></div>
        </section>

        </div>
        <div className="col-b">
        <section className="mt40">
          <span className="x">By standard</span>
          <div className="tbl mt8">
            {st.perStandard.map(s => (
              <div className="trow" key={s.id}>
                <span className="clip">{s.title}</span>
                <span className="n">{Math.round(s.rate * 100)}</span>
                <span className="gauge"><i style={{ transform: `scaleX(${s.rate})` }} /></span>
              </div>
            ))}
          </div>
        </section>

        <section className="mt40">
          <div className="split"><span className="x">By weekday</span>{worst !== null && st.weekdays[worst]! < 1 && <span className="x mute">Weakest {WDL[worst]}</span>}</div>
          <div className="wk mt16">
            {st.weekdays.map((v, i) => (
              <div key={i} className={i === worst && v !== null && v < 1 ? 'low' : ''}>
                <span className="col"><i style={{ transform: `scaleY(${v ?? 0})` }} /></span>
                <span className="m">{v === null ? '–' : Math.round(v * 100)}</span>
                <span className="x mute">{WD[i]}</span>
              </div>
            ))}
          </div>
        </section>

        <div className="rule mt40" />
        <section className="trio mt16">
          <div><span className="x mute">Focus</span><b className="fig">{(st.focusSec / 3600).toFixed(st.focusSec >= 36000 ? 0 : 1)}<small>h</small></b></div>
          <div><span className="x mute">Volume</span><b className="fig">{st.volumeKg >= 10000 ? (st.volumeKg / 1000).toFixed(1) : group(st.volumeKg)}<small>{st.volumeKg >= 10000 ? 't' : 'kg'}</small></b></div>
          <div><span className="x mute">Witnessed</span><b className="fig">{st.witnessedRate === null ? '–' : Math.round(st.witnessedRate * 100)}{st.witnessedRate !== null && <small>%</small>}</b></div>
        </section>
        </div>
      </>)}
      <Dock />
    </main>
  )
}
