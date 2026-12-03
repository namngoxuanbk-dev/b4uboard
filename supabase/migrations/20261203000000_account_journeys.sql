-- One current journey per verified student account. Demo observations stay in the MIS data store.
create table public.account_journeys (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plan jsonb not null check (jsonb_typeof(plan) = 'object'),
  check (plan ?& array['request', 'main', 'release', 'savedAt'])
);

alter table public.account_journeys enable row level security;

revoke all on table public.account_journeys from public, anon, authenticated;
grant select, insert, update, delete on table public.account_journeys to authenticated;

create policy "Students access their own journey"
on public.account_journeys
for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
