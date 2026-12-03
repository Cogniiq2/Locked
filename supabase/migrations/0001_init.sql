-- Locked: initial schema.
-- One profile per auth user, a protocol of standards, one entry per standard per day,
-- and at most one witness (partner) who may read entries and countersign them.

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  started_on date not null,
  appearance text not null default 'system' check (appearance in ('system','light','dark')),
  haptics boolean not null default true,
  unit text not null default 'kg' check (unit in ('kg','lb')),
  partner_id uuid references public.profiles on delete set null,
  partner_since date,
  check (partner_id is distinct from id)
);

create table public.standards (
  id uuid primary key,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  kind text not null check (kind in ('workout','focus','proof','check')),
  minutes int check (minutes between 1 and 600),
  due text check (due ~ '^[0-2][0-9]:[0-5][0-9]$'),
  "order" int not null default 0,
  created_on date not null,
  archived_on date
);
create index standards_user on public.standards (user_id);

create table public.entries (
  id uuid primary key,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  standard_id uuid not null references public.standards on delete cascade,
  day date not null,
  locked_at timestamptz not null default now(),
  note text check (char_length(note) <= 500),
  media_path text,
  workout jsonb,
  focus jsonb,
  witness_state text not null default 'none' check (witness_state in ('none','pending','witnessed','returned')),
  witness_at timestamptz,
  witness_by uuid references public.profiles on delete set null,
  witness_reason text check (char_length(witness_reason) <= 280),
  unique (standard_id, day)
);
create index entries_user_day on public.entries (user_id, day);

create table public.invites (
  code text primary key,
  inviter uuid not null references public.profiles on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days'
);

alter table public.profiles enable row level security;
alter table public.standards enable row level security;
alter table public.entries enable row level security;
alter table public.invites enable row level security;

-- Helper: is `other` the caller's linked witness? Security definer avoids recursive RLS on profiles.
create function public.is_partner(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.partner_id = other)
$$;
revoke execute on function public.is_partner(uuid) from public, anon;
grant execute on function public.is_partner(uuid) to authenticated;

create policy "own profile" on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "partner profile is readable" on public.profiles for select to authenticated
  using (public.is_partner(id));

create policy "own standards" on public.standards for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "partner standards are readable" on public.standards for select to authenticated
  using (public.is_partner(user_id));

create policy "own entries: read" on public.entries for select to authenticated
  using (user_id = (select auth.uid()) or public.is_partner(user_id));
create policy "own entries: insert" on public.entries for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "own entries: delete" on public.entries for delete to authenticated
  using (user_id = (select auth.uid()));
-- No update policy: entries are immutable once locked. Countersigning goes through review_entry().

-- Users may not link a partner or set witness fields directly.
revoke update (partner_id, partner_since) on public.profiles from authenticated;
revoke insert (partner_id, partner_since) on public.profiles from authenticated;

-- A new entry waits for the witness when one is linked. Clients cannot preset witness fields.
create function public.entries_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.witness_at := null; new.witness_by := null; new.witness_reason := null;
  new.witness_state := case when exists (select 1 from public.profiles p where p.id = new.user_id and p.partner_id is not null)
    then 'pending' else 'none' end;
  return new;
end $$;
create trigger entries_before_insert before insert on public.entries
  for each row execute function public.entries_before_insert();

create function public.create_invite() returns text
language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  if (select auth.uid()) is null then raise exception 'Not signed in'; end if;
  delete from public.invites where inviter = (select auth.uid());
  c := upper(substr(encode(extensions.gen_random_bytes(6), 'hex'), 1, 8));
  insert into public.invites (code, inviter) values (c, (select auth.uid()));
  return c;
end $$;

create function public.accept_invite(invite_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); other uuid;
begin
  if me is null then raise exception 'Not signed in'; end if;
  select inviter into other from public.invites where code = upper(invite_code) and expires_at > now();
  if other is null then raise exception 'This code is not valid or has expired.'; end if;
  if other = me then raise exception 'You cannot witness yourself.'; end if;
  if exists (select 1 from public.profiles where id in (me, other) and partner_id is not null) then
    raise exception 'One of you already has a witness.';
  end if;
  update public.profiles set partner_id = other, partner_since = current_date where id = me;
  update public.profiles set partner_id = me, partner_since = current_date where id = other;
  delete from public.invites where code = upper(invite_code);
end $$;

create function public.unlink_partner() returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); other uuid;
begin
  select partner_id into other from public.profiles where id = me;
  update public.profiles set partner_id = null, partner_since = null where id in (me, other);
  update public.entries set witness_state = 'none' where user_id in (me, other) and witness_state = 'pending';
end $$;

create function public.review_entry(entry_id uuid, verdict text, reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if verdict not in ('witnessed','returned') then raise exception 'Unknown verdict'; end if;
  update public.entries e set witness_state = verdict, witness_at = now(), witness_by = me, witness_reason = reason
  where e.id = entry_id and e.witness_state = 'pending'
    and exists (select 1 from public.profiles p where p.id = me and p.partner_id = e.user_id);
  if not found then raise exception 'This entry is not waiting for you.'; end if;
end $$;

revoke execute on function public.create_invite(), public.accept_invite(text), public.unlink_partner(), public.review_entry(uuid, text, text) from public, anon;
grant execute on function public.create_invite(), public.accept_invite(text), public.unlink_partner(), public.review_entry(uuid, text, text) to authenticated;

-- Proof images: private bucket, objects live under "<user id>/<file>".
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('proof', 'proof', false, 5242880, array['image/jpeg']);
create policy "proof: owner writes" on storage.objects for insert to authenticated
  with check (bucket_id = 'proof' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "proof: owner and witness read" on storage.objects for select to authenticated
  using (bucket_id = 'proof' and ((storage.foldername(name))[1] = (select auth.uid())::text
    or public.is_partner(((storage.foldername(name))[1])::uuid)));
create policy "proof: owner deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'proof' and (storage.foldername(name))[1] = (select auth.uid())::text);
