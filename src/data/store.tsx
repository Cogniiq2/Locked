import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Entry, Profile, Repo, Snapshot, Standard } from './types'
import { derive, type Derived } from './derive'
import { dayKey } from '../lib/time'
import { setHaptics } from '../lib/haptics'

interface Store {
  repo: Repo
  snap: Snapshot
  d: Derived
  email: string | null
  reload(): Promise<void>
  saveProfile(p: Profile): Promise<void>
  saveStandards(s: Standard[]): Promise<void>
  lock(e: Entry, media?: Blob): Promise<Entry>
  removeEntry(id: string): Promise<void>
  review(entryId: string, verdict: 'witnessed' | 'returned', reason?: string): Promise<void>
}
const Ctx = createContext<Store | null>(null)
export const useStore = () => useContext(Ctx)!

type Phase = { s: 'loading' } | { s: 'error'; message: string } | { s: 'ready'; snap: Snapshot; email: string | null }

export function StoreProvider({ repo, children, fallback }: { repo: Repo; children: ReactNode; fallback: (error: string | null, retry: () => void) => ReactNode }) {
  const [phase, setPhase] = useState<Phase>({ s: 'loading' })
  const [today, setToday] = useState(dayKey())

  const reload = useCallback(async () => {
    try {
      const [snap, email] = await Promise.all([repo.load(), repo.sessionEmail()])
      setPhase({ s: 'ready', snap, email })
    } catch (e) {
      setPhase({ s: 'error', message: e instanceof Error ? e.message : 'The record could not be read.' })
    }
  }, [repo])
  useEffect(() => { void reload() }, [reload])

  // The day turns over at local midnight, also while the app stays open or returns from the background.
  useEffect(() => {
    const tick = () => setToday(dayKey())
    const t = setInterval(tick, 30_000)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick) }
  }, [])

  const snap = phase.s === 'ready' ? phase.snap : null
  useEffect(() => {
    const a = snap?.profile?.appearance ?? 'system'
    if (a === 'system') delete document.documentElement.dataset.theme
    else document.documentElement.dataset.theme = a
    setHaptics(snap?.profile?.haptics ?? true)
  }, [snap?.profile?.appearance, snap?.profile?.haptics])

  const store = useMemo<Store | null>(() => {
    if (phase.s !== 'ready') return null
    const { snap, email } = phase
    const set = (f: (s: Snapshot) => Snapshot) => setPhase(p => (p.s === 'ready' ? { ...p, snap: f(p.snap) } : p))
    return {
      repo, snap, email, reload, d: derive(snap, today),
      saveProfile: async p => { await repo.saveProfile(p); set(s => ({ ...s, profile: p })) },
      saveStandards: async list => { await repo.saveStandards(list); set(s => ({ ...s, standards: list })) },
      lock: async (e, media) => { const saved = await repo.addEntry(e, media); set(s => ({ ...s, entries: [...s.entries, saved] })); return saved },
      removeEntry: async id => { await repo.removeEntry(id); set(s => ({ ...s, entries: s.entries.filter(x => x.id !== id) })) },
      review: async (id, v, r) => { await repo.review(id, v, r); set(s => ({ ...s, inbox: s.inbox.filter(i => i.entry.id !== id) })) },
    }
  }, [phase, today, repo, reload])

  if (!store) return <>{fallback(phase.s === 'error' ? phase.message : null, () => { setPhase({ s: 'loading' }); void reload() })}</>
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}
