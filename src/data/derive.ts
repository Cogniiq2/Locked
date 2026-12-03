import type { Entry, Kind, Snapshot, Standard } from './types'
import { addDays, daysBetween, parseDay } from '../lib/time'

export const activeOn = (standards: Standard[], day: string) =>
  standards.filter(s => s.createdOn <= day && (!s.archivedOn || s.archivedOn > day)).sort((a, b) => a.order - b.order)

export interface DayStat { day: string; expected: number; locked: number; held: boolean }

export interface Tier { n: number; name: string; from: number }
export const TIERS: Tier[] = [
  { n: 0, name: 'Unranked', from: 0 },
  { n: 1, name: 'Entered', from: 1 },
  { n: 2, name: 'Held', from: 7 },
  { n: 3, name: 'Set', from: 30 },
  { n: 4, name: 'Fixed', from: 90 },
  { n: 5, name: 'Locked', from: 365 },
]

export interface Mark { id: string; title: string; unit: string; target: number; value: number; earnedOn?: string }

export interface Derived {
  today: string
  todayStat: DayStat
  /** Consecutive held days, counting today once it is held. */
  run: number
  longest: number
  /** The most recent day that was not held, if the run was cut. */
  brokenOn?: DayStat
  tier: Tier
  next?: Tier
  days: DayStat[]
  marks: Mark[]
  totals: { entries: number; focusSec: number; volumeKg: number; sessions: number; witnessed: number; reviewed: number }
}

export const verb: Record<Kind, string> = { workout: 'Trained', focus: 'Focused', proof: 'Proven', check: 'Held' }
export const kindLabel: Record<Kind, string> = { workout: 'Training log', focus: 'Timed session', proof: 'Photo proof', check: 'Your word' }
export const volumeOf = (e: Entry) => e.workout?.exercises.reduce((t, x) => t + x.sets.reduce((u, s) => u + s.reps * s.kg, 0), 0) ?? 0

export function derive(snap: Snapshot, today: string): Derived {
  const start = snap.profile?.startedOn ?? today
  const byDay = new Map<string, Set<string>>()
  for (const e of snap.entries) {
    if (!byDay.has(e.day)) byDay.set(e.day, new Set())
    byDay.get(e.day)!.add(e.standardId)
  }
  const stat = (day: string): DayStat => {
    const act = activeOn(snap.standards, day)
    const done = byDay.get(day)
    const locked = act.filter(s => done?.has(s.id)).length
    return { day, expected: act.length, locked, held: act.length > 0 && locked === act.length }
  }
  const n = Math.max(0, daysBetween(start, today))
  const days: DayStat[] = []
  for (let i = 0; i <= n; i++) days.push(stat(addDays(start, i)))
  const todayStat = days[days.length - 1]

  // Runs. A day without any standard neither extends nor cuts a run.
  let cur = 0, longest = 0
  const runAt: number[] = []
  days.forEach((d, i) => {
    const isToday = i === days.length - 1
    if (d.held) cur++
    else if (d.expected > 0 && !isToday) cur = 0
    longest = Math.max(longest, cur)
    runAt.push(cur)
  })
  const run = cur
  let brokenOn: DayStat | undefined
  for (let i = days.length - 2; i >= 0; i--) {
    if (days[i].expected === 0) continue
    if (!days[i].held) brokenOn = days[i]
    break
  }

  const tier = [...TIERS].reverse().find(t => run >= t.from)!
  const next = TIERS[tier.n + 1]

  // Totals and marks
  const sorted = [...snap.entries].sort((a, b) => a.lockedAt.localeCompare(b.lockedAt))
  const totals = { entries: 0, focusSec: 0, volumeKg: 0, sessions: 0, witnessed: 0, reviewed: 0 }
  const firstAt: Record<string, string | undefined> = {}
  const cross = (id: string, value: number, target: number, day: string) => { if (value >= target && !firstAt[id]) firstAt[id] = day }
  for (const e of sorted) {
    totals.entries++
    totals.focusSec += e.focus?.seconds ?? 0
    totals.volumeKg += volumeOf(e)
    if (e.workout) totals.sessions++
    if (e.witness.state === 'witnessed') totals.witnessed++
    if (e.witness.state === 'witnessed' || e.witness.state === 'returned') totals.reviewed++
    cross('e1', totals.entries, 1, e.day); cross('e100', totals.entries, 100, e.day); cross('e500', totals.entries, 500, e.day)
    cross('w1', totals.witnessed, 1, e.day); cross('w100', totals.witnessed, 100, e.day)
    cross('f10', totals.focusSec / 3600, 10, e.day); cross('f100', totals.focusSec / 3600, 100, e.day)
    cross('t10', totals.sessions, 10, e.day); cross('t100', totals.sessions, 100, e.day)
  }
  days.forEach((d, i) => { for (const t of [7, 30, 90, 365]) cross('r' + t, runAt[i], t, d.day) })
  const h = totals.focusSec / 3600
  const m = (id: string, title: string, unit: string, target: number, value: number): Mark =>
    ({ id, title, unit, target, value: Math.min(value, target), earnedOn: firstAt[id] })
  const marks: Mark[] = [
    m('e1', 'First entry', 'entry', 1, totals.entries),
    m('r7', 'Seven days unbroken', 'days', 7, longest),
    m('w1', 'First countersignature', 'entry', 1, totals.witnessed),
    m('t10', 'Ten training sessions', 'sessions', 10, totals.sessions),
    m('f10', 'Ten hours of focus', 'hours', 10, h),
    m('r30', 'Thirty days unbroken', 'days', 30, longest),
    m('e100', 'One hundred entries', 'entries', 100, totals.entries),
    m('r90', 'Ninety days unbroken', 'days', 90, longest),
    m('w100', 'One hundred countersigned', 'entries', 100, totals.witnessed),
    m('f100', 'One hundred hours of focus', 'hours', 100, h),
    m('t100', 'One hundred training sessions', 'sessions', 100, totals.sessions),
    m('e500', 'Five hundred entries', 'entries', 500, totals.entries),
    m('r365', 'One year unbroken', 'days', 365, longest),
  ]
  return { today, todayStat, run, longest, brokenOn, tier, next, days, marks, totals }
}

export interface RangeStats {
  days: DayStat[]
  adherence: number | null
  perStandard: { id: string; title: string; rate: number }[]
  weekdays: (number | null)[]
  focusSec: number; volumeKg: number; witnessedRate: number | null
}

/** Statistics over the last `span` days. Today counts only once it is held. */
export function rangeStats(snap: Snapshot, d: Derived, span: number): RangeStats {
  const closed = d.todayStat.held ? d.days : d.days.slice(0, -1)
  const days = closed.slice(-span)
  const from = days[0]?.day ?? d.today
  const exp = days.reduce((t, x) => t + x.expected, 0)
  const got = days.reduce((t, x) => t + x.locked, 0)
  const inRange = snap.entries.filter(e => e.day >= from && e.day <= d.today)
  const perStandard = snap.standards.filter(s => !s.archivedOn).sort((a, b) => a.order - b.order).map(s => {
    const due = days.filter(x => s.createdOn <= x.day).length
    const done = new Set(inRange.filter(e => e.standardId === s.id && days.some(x => x.day === e.day)).map(e => e.day)).size
    return { id: s.id, title: s.title, rate: due ? done / due : -1 }
  }).filter(x => x.rate >= 0)
  const wd: [number, number][] = Array.from({ length: 7 }, () => [0, 0])
  for (const x of days) { const i = (parseDay(x.day).getDay() + 6) % 7; wd[i][0] += x.locked; wd[i][1] += x.expected }
  const reviewed = inRange.filter(e => e.witness.state === 'witnessed' || e.witness.state === 'returned')
  return {
    days,
    adherence: exp ? got / exp : null,
    perStandard,
    weekdays: wd.map(([a, b]) => (b ? a / b : null)),
    focusSec: inRange.reduce((t, e) => t + (e.focus?.seconds ?? 0), 0),
    volumeKg: inRange.reduce((t, e) => t + volumeOf(e), 0),
    witnessedRate: reviewed.length ? reviewed.filter(e => e.witness.state === 'witnessed').length / reviewed.length : null,
  }
}
