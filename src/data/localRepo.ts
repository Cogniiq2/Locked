import type { Entry, Repo, Snapshot } from './types'
import { Unavailable } from './types'
import { clearBlobs, delBlob, getBlob, putBlob } from '../lib/idb'
import { uid } from '../lib/time'

const KEY = 'locked.v1'
const empty = (): Snapshot => ({ profile: null, standards: [], entries: [], partner: null, inbox: [] })
const read = (): Snapshot => {
  try { return { ...empty(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } } catch { return empty() }
}
const write = (s: Snapshot) => localStorage.setItem(KEY, JSON.stringify(s))
const urls = new Map<string, string>()

/**
 * Keeps the whole record on this device: JSON in localStorage, proof images in IndexedDB.
 * Accounts and witnesses need a server, so those calls reject with `Unavailable`.
 * `fixtureWitness` exists for development fixtures only.
 */
export function createLocalRepo(fixtureWitness = false): Repo {
  const no = (what: string) => () => Promise.reject(new Unavailable(what))
  return {
    capabilities: { account: false, witness: fixtureWitness },
    load: async () => read(),
    saveProfile: async p => write({ ...read(), profile: p }),
    saveStandards: async standards => write({ ...read(), standards }),
    addEntry: async (e: Entry, media?: Blob) => {
      const s = read()
      const entry = { ...e }
      if (media) { entry.mediaId = uid(); await putBlob(entry.mediaId, media) }
      write({ ...s, entries: [...s.entries, entry] })
      return entry
    },
    removeEntry: async id => {
      const s = read()
      const e = s.entries.find(x => x.id === id)
      if (e?.mediaId) await delBlob(e.mediaId)
      write({ ...s, entries: s.entries.filter(x => x.id !== id) })
    },
    mediaUrl: async id => {
      if (urls.has(id)) return urls.get(id)!
      const b = await getBlob(id)
      if (!b) return null
      const u = URL.createObjectURL(b)
      urls.set(id, u)
      return u
    },
    eraseAll: async () => { localStorage.removeItem(KEY); await clearBlobs(); urls.clear() },
    sessionEmail: async () => null,
    requestCode: no('Signing in'),
    verifyCode: no('Signing in'),
    signOut: async () => {},
    createInvite: no('Inviting a witness'),
    acceptInvite: no('Linking a witness'),
    unlink: async () => { if (fixtureWitness) write({ ...read(), partner: null, inbox: [] }) },
    review: async (entryId, verdict, reason) => {
      if (!fixtureWitness) throw new Unavailable('Countersigning')
      const s = read()
      void verdict; void reason
      write({ ...s, inbox: s.inbox.filter(i => i.entry.id !== entryId) })
    },
  }
}
