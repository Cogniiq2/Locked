/* Development fixtures. Imported only behind import.meta.env.DEV. */
import type { Entry, InboxItem, Snapshot, Standard } from './types'
import { addDays, dayKey, uid } from '../lib/time'
import { clearBlobs, putBlob } from '../lib/idb'

let r = 11
const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647

async function scene(): Promise<Blob> {
  const c = document.createElement('canvas'); c.width = 1200; c.height = 1500
  const g = c.getContext('2d')!
  g.fillStyle = '#6f6a60'; g.fillRect(0, 0, 1200, 1500)
  g.fillStyle = '#4a463f'; g.fillRect(0, 900, 1200, 600)
  g.fillStyle = '#8b8578'; g.fillRect(0, 210, 1200, 16); g.fillRect(180, 210, 22, 700); g.fillRect(1000, 210, 22, 700)
  g.fillStyle = '#c9c2b2'; g.fillRect(60, 742, 1080, 22)
  for (const x of [290, 910]) {
    g.fillStyle = '#1c1a17'; g.beginPath(); g.arc(x, 752, 250, 0, 7); g.fill()
    g.fillStyle = '#3c3933'; g.beginPath(); g.arc(x, 752, 176, 0, 7); g.fill()
    g.fillStyle = '#1c1a17'; g.beginPath(); g.arc(x, 752, 150, 0, 7); g.fill()
    g.fillStyle = '#c9c2b2'; g.beginPath(); g.arc(x, 752, 26, 0, 7); g.fill()
  }
  const d = g.getImageData(0, 0, 1200, 1500)
  for (let i = 0; i < d.data.length; i += 4) { const n = (rnd() - 0.5) * 26; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n }
  g.putImageData(d, 0, 0)
  return new Promise(res => c.toBlob(b => res(b!), 'image/jpeg', 0.85))
}

export async function seed(kind: string) {
  localStorage.clear(); await clearBlobs()
  if (kind === 'none') return
  const today = dayKey()
  const span = kind === 'fresh' ? 0 : 61
  const start = addDays(today, -span)
  const defs: Omit<Standard, 'id' | 'order' | 'createdOn'>[] = kind === 'long' ? [
    { title: 'Train', kind: 'workout', due: '07:00' }, { title: 'Cold exposure', kind: 'proof' }, { title: 'Read twenty pages of non-fiction', kind: 'check' },
    { title: 'Deep work', kind: 'focus', minutes: 120, due: '14:00' }, { title: 'Meal as planned', kind: 'proof' }, { title: 'No alcohol', kind: 'check' },
    { title: 'Mobility', kind: 'focus', minutes: 15 }, { title: 'Walk ten thousand steps', kind: 'check' }, { title: 'Lights out', kind: 'check', due: '22:30' },
  ] : [
    { title: 'Train', kind: 'workout', due: '07:00' }, { title: 'Cold exposure', kind: 'proof' }, { title: 'Read', kind: 'check' },
    { title: 'Deep work', kind: 'focus', minutes: 90, due: '14:00' }, { title: 'Lights out', kind: 'check', due: '22:30' },
  ]
  const standards: Standard[] = defs.map((s, order) => ({ ...s, id: uid(), order, createdOn: start }))
  const photo = await scene(); const mediaId = uid(); await putBlob(mediaId, photo)
  const linked = kind !== 'fresh' && kind !== 'solo'
  const times = ['06:10', '07:14', '07:40', '15:32', '22:24', '12:40', '18:05', '19:30', '21:10']
  const entries: Entry[] = []
  const mk = (s: Standard, day: string, i: number, w: Entry['witness']): Entry => {
    const e: Entry = { id: uid(), standardId: s.id, day, lockedAt: new Date(`${day}T${times[i % times.length]}:${String(Math.floor(rnd() * 59)).padStart(2, '0')}`).toISOString(), witness: w }
    if (s.kind === 'workout') e.workout = { minutes: 48 + Math.floor(rnd() * 20), exercises: [
      { name: 'Back squat', sets: [5, 5, 5, 5].map(reps => ({ reps, kg: 100 + Math.floor(rnd() * 4) * 5 })) },
      { name: 'Romanian deadlift', sets: [8, 8, 8].map(reps => ({ reps, kg: 90 })) },
      { name: 'Walking lunge', sets: [12, 12].map(reps => ({ reps, kg: 40 })) }] }
    if (s.kind === 'focus') e.focus = { plannedMin: s.minutes!, seconds: s.minutes! * 60, pauses: rnd() > 0.7 ? 1 : 0 }
    if (s.kind === 'proof') e.mediaId = mediaId
    return e
  }
  for (let i = 0; i < span; i++) {
    const day = addDays(start, i)
    const broken = i === 5 || i === 13 || (kind === 'broken' && i === span - 1)
    standards.forEach((s, k) => {
      if (broken && k >= (i === 5 ? 3 : 2)) return
      const w: Entry['witness'] = !linked ? { state: 'none' } : rnd() > 0.06 ? { state: 'witnessed', by: 'Maya Okafor', at: new Date(`${day}T20:15:00`).toISOString() } : { state: 'returned', by: 'Maya Okafor', reason: 'Photo shows yesterday’s session.' }
      entries.push(mk(s, day, k, w))
    })
  }
  if (kind !== 'fresh') {
    const n = kind === 'held' ? standards.length : 3
    standards.slice(0, n).forEach((s, k) => entries.push(mk(s, today, k, !linked ? { state: 'none' } : k < 2 ? { state: 'witnessed', by: 'Maya Okafor', at: new Date(`${today}T07:02:00`).toISOString() } : { state: 'pending' })))
  }
  const theirs = (title: string, kindOf: Standard['kind'], t: string, extra: Partial<Entry>): InboxItem => ({ standardTitle: title, kind: kindOf,
    entry: { id: uid(), standardId: uid(), day: today, lockedAt: new Date(`${today}T${t}:00`).toISOString(), witness: { state: 'pending' }, ...extra } })
  const snap: Snapshot = {
    profile: { name: kind === 'long' ? 'Maximilian von Hohenberg-Lichtenstein' : 'Lazar Petrov', startedOn: start, appearance: 'system', haptics: true, unit: 'kg' },
    standards, entries,
    partner: linked ? { name: 'Maya Okafor', since: addDays(start, 2) } : null,
    inbox: linked ? [theirs('Run', 'proof', '06:02', { mediaId, note: '10 km along the river, 52 minutes.' }), theirs('Write', 'focus', '09:40', { focus: { plannedMin: 60, seconds: 3600, pauses: 1 } })] : [],
  }
  localStorage.setItem('locked.v1', JSON.stringify(snap))
  localStorage.setItem('locked.fixture', linked ? '1' : '0')
}
