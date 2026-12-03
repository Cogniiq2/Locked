import { createClient } from '@supabase/supabase-js'
import type { Entry, InboxItem, Profile, Repo, Snapshot, Standard } from './types'

/* eslint-disable @typescript-eslint/no-explicit-any */
const toStandard = (r: any): Standard => ({
  id: r.id, title: r.title, kind: r.kind, minutes: r.minutes ?? undefined, due: r.due ?? undefined,
  order: r.order, createdOn: r.created_on, archivedOn: r.archived_on ?? undefined,
})
const toEntry = (r: any, names: Map<string, string>): Entry => ({
  id: r.id, standardId: r.standard_id, day: r.day, lockedAt: r.locked_at, note: r.note ?? undefined,
  mediaId: r.media_path ?? undefined, workout: r.workout ?? undefined, focus: r.focus ?? undefined,
  witness: { state: r.witness_state, at: r.witness_at ?? undefined, by: r.witness_by ? names.get(r.witness_by) : undefined, reason: r.witness_reason ?? undefined },
})

/** Server-backed repository. Schema: supabase/migrations/0001_init.sql. */
export function createSupabaseRepo(url: string, key: string): Repo {
  const sb = createClient(url, key)
  const uidOrThrow = async () => {
    const { data } = await sb.auth.getUser()
    if (!data.user) throw new Error('You are signed out.')
    return data.user.id
  }
  const ok = <T,>(r: { data: T; error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); return r.data }

  return {
    capabilities: { account: true, witness: true },
    async load(): Promise<Snapshot> {
      const { data: s } = await sb.auth.getSession()
      const me = s.session?.user.id
      if (!me) return { profile: null, standards: [], entries: [], partner: null, inbox: [] }
      const [profiles, standards, entries] = await Promise.all([
        sb.from('profiles').select('*').then(ok),
        sb.from('standards').select('*').then(ok),
        sb.from('entries').select('*').order('locked_at').then(ok),
      ])
      const mine = (profiles as any[]).find(p => p.id === me)
      const other = (profiles as any[]).find(p => p.id !== me)
      const names = new Map<string, string>((profiles as any[]).map(p => [p.id, p.name]))
      const titles = new Map<string, any>((standards as any[]).map(x => [x.id, x]))
      const profile: Profile | null = mine
        ? { name: mine.name, startedOn: mine.started_on, appearance: mine.appearance, haptics: mine.haptics, unit: mine.unit } : null
      const inbox: InboxItem[] = (entries as any[])
        .filter(e => e.user_id !== me && e.witness_state === 'pending')
        .map(e => ({ entry: toEntry(e, names), standardTitle: titles.get(e.standard_id)?.title ?? '', kind: titles.get(e.standard_id)?.kind ?? 'check' }))
      return {
        profile,
        standards: (standards as any[]).filter(x => x.user_id === me).map(toStandard),
        entries: (entries as any[]).filter(e => e.user_id === me).map(e => toEntry(e, names)),
        partner: other && mine?.partner_id === other.id ? { name: other.name, since: mine.partner_since } : null,
        inbox,
      }
    },
    async saveProfile(p) {
      const id = await uidOrThrow()
      ok(await sb.from('profiles').upsert({ id, name: p.name, started_on: p.startedOn, appearance: p.appearance, haptics: p.haptics, unit: p.unit }))
    },
    async saveStandards(list) {
      await uidOrThrow()
      ok(await sb.from('standards').upsert(list.map(s => ({
        id: s.id, title: s.title, kind: s.kind, minutes: s.minutes ?? null, due: s.due ?? null,
        order: s.order, created_on: s.createdOn, archived_on: s.archivedOn ?? null,
      }))))
    },
    async addEntry(e, media) {
      const me = await uidOrThrow()
      let mediaId: string | undefined
      if (media) {
        mediaId = `${me}/${e.id}.jpg`
        ok(await sb.storage.from('proof').upload(mediaId, media, { contentType: 'image/jpeg' }))
      }
      const row = ok(await sb.from('entries').insert({
        id: e.id, standard_id: e.standardId, day: e.day, locked_at: e.lockedAt, note: e.note ?? null,
        media_path: mediaId ?? null, workout: e.workout ?? null, focus: e.focus ?? null,
      }).select().single())
      return toEntry(row, new Map())
    },
    async removeEntry(id) {
      const row: any = ok(await sb.from('entries').delete().eq('id', id).select().maybeSingle())
      if (row?.media_path) await sb.storage.from('proof').remove([row.media_path])
    },
    async mediaUrl(path) {
      const { data } = await sb.storage.from('proof').createSignedUrl(path, 3600)
      return data?.signedUrl ?? null
    },
    async eraseAll() {
      const me = await uidOrThrow()
      const { data: files } = await sb.storage.from('proof').list(me)
      if (files?.length) await sb.storage.from('proof').remove(files.map(f => `${me}/${f.name}`))
      ok(await sb.from('profiles').delete().eq('id', me))
      await sb.auth.signOut()
    },
    async sessionEmail() { return (await sb.auth.getSession()).data.session?.user.email ?? null },
    async requestCode(email) { ok({ data: null, error: (await sb.auth.signInWithOtp({ email })).error }) },
    async verifyCode(email, token) { ok({ data: null, error: (await sb.auth.verifyOtp({ email, token, type: 'email' })).error }) },
    async signOut() { await sb.auth.signOut() },
    async createInvite() { return ok(await sb.rpc('create_invite')) as string },
    async acceptInvite(code) { ok(await sb.rpc('accept_invite', { invite_code: code })) },
    async unlink() { ok(await sb.rpc('unlink_partner')) },
    async review(entryId, verdict, reason) { ok(await sb.rpc('review_entry', { entry_id: entryId, verdict, reason: reason ?? null })) },
  }
}
