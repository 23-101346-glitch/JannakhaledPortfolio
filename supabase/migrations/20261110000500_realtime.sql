-- ════════════════════════════════════════════════════════════════════════════
--  Janna portfolio — 5/5  LIVE NOTIFICATIONS (optional but recommended)
--  Lets the admin dashboard hear about new contact messages the moment they
--  arrive. Realtime respects Row Level Security, so only admins receive them.
-- ════════════════════════════════════════════════════════════════════════════

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'contact_messages'
     ) then
    alter publication supabase_realtime add table public.contact_messages;
  end if;
end $$;
