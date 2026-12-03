const pad = (n: number, w = 2) => String(n).padStart(w, '0')

export const dayKey = (d: Date = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const parseDay = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d) }
export const addDays = (k: string, n: number) => { const d = parseDay(k); d.setDate(d.getDate() + n); return dayKey(d) }
export const daysBetween = (a: string, b: string) => Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 864e5)

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const weekday = (k: string) => WD[parseDay(k).getDay()]
/** 03.12 */
export const dm = (k: string) => { const d = parseDay(k); return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}` }
/** 03.12.2026 */
export const dmy = (k: string) => `${dm(k)}.${parseDay(k).getFullYear()}`
/** 3 Dec 2026 */
export const longDay = (k: string) => { const d = parseDay(k); return `${d.getDate()} ${MO[d.getMonth()]} ${d.getFullYear()}` }
export const clock = (iso: string | Date, secs = false) => {
  const d = typeof iso === 'string' ? new Date(iso) : iso
  return `${pad(d.getHours())}:${pad(d.getMinutes())}${secs ? ':' + pad(d.getSeconds()) : ''}`
}
/** 90:00 from seconds */
export const mmss = (s: number) => { s = Math.max(0, Math.round(s)); return `${pad(Math.floor(s / 60))}:${pad(s % 60)}` }
export const pad3 = (n: number) => pad(n, 3)
export const uid = () => crypto.randomUUID()
export const group = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
