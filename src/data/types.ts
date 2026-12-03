export type Kind = 'workout' | 'focus' | 'proof' | 'check'
export type WitnessState = 'none' | 'pending' | 'witnessed' | 'returned'
export type Appearance = 'system' | 'light' | 'dark'

export interface Standard {
  id: string
  title: string
  kind: Kind
  /** Required minutes for focus standards. */
  minutes?: number
  /** Local time the standard is due, HH:MM. */
  due?: string
  order: number
  createdOn: string
  archivedOn?: string
}

export interface WorkoutSet { reps: number; kg: number }
export interface Exercise { name: string; sets: WorkoutSet[] }

export interface Entry {
  id: string
  standardId: string
  /** Local day, YYYY-MM-DD. */
  day: string
  lockedAt: string
  note?: string
  mediaId?: string
  workout?: { exercises: Exercise[]; minutes: number }
  focus?: { plannedMin: number; seconds: number; pauses: number }
  witness: { state: WitnessState; at?: string; by?: string; reason?: string }
}

export interface Profile {
  name: string
  startedOn: string
  appearance: Appearance
  haptics: boolean
  unit: 'kg' | 'lb'
}

export interface Partner { name: string; since: string }

/** An entry of the partner's that waits for this user's countersignature. */
export interface InboxItem {
  entry: Entry
  standardTitle: string
  kind: Kind
}

export interface Snapshot {
  profile: Profile | null
  standards: Standard[]
  entries: Entry[]
  partner: Partner | null
  inbox: InboxItem[]
}

export interface Capabilities {
  /** Sign-in and cross-device sync. */
  account: boolean
  /** Linking a witness and countersigning. */
  witness: boolean
}

export interface Repo {
  readonly capabilities: Capabilities
  load(): Promise<Snapshot>
  saveProfile(p: Profile): Promise<void>
  saveStandards(s: Standard[]): Promise<void>
  addEntry(e: Entry, media?: Blob): Promise<Entry>
  removeEntry(id: string): Promise<void>
  mediaUrl(mediaId: string): Promise<string | null>
  eraseAll(): Promise<void>
  // account
  sessionEmail(): Promise<string | null>
  requestCode(email: string): Promise<void>
  verifyCode(email: string, code: string): Promise<void>
  signOut(): Promise<void>
  // witness
  createInvite(): Promise<string>
  acceptInvite(code: string): Promise<void>
  unlink(): Promise<void>
  review(entryId: string, verdict: 'witnessed' | 'returned', reason?: string): Promise<void>
}

export class Unavailable extends Error {
  constructor(what: string) {
    super(`${what} needs a connected server.`)
    this.name = 'Unavailable'
  }
}
