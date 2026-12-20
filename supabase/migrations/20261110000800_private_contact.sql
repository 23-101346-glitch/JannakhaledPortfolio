-- ════════════════════════════════════════════════════════════════════════════
--  Janna portfolio — 8  CONTACT FORM BEHIND THE PRIVATE SCHEMA
--  Same rules as before (validation + rate limits). The privileged part moves to
--  private.submit_contact_message; the public RPC is a SECURITY INVOKER wrapper.
-- ════════════════════════════════════════════════════════════════════════════

create or replace function private.submit_contact_message(
  p_name text,
  p_email text,
  p_message text,
  p_subject text default null,
  p_topics text[] default '{}'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := public.trim_text(p_name);
  v_email text := lower(public.trim_text(p_email));
  v_message text := public.trim_text(p_message);
  v_subject text := public.trim_text(p_subject);
  v_topics text[];
  v_id uuid;
begin
  if v_name is null or char_length(v_name) > 100 then
    raise exception 'Please add your name (up to 100 characters).' using errcode = '22023';
  end if;
  if v_email is null or v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_email) > 200 then
    raise exception 'Please add a valid email address.' using errcode = '22023';
  end if;
  if v_message is null or char_length(v_message) > 5000 then
    raise exception 'Please write a message (up to 5000 characters).' using errcode = '22023';
  end if;
  if v_subject is not null and char_length(v_subject) > 160 then
    raise exception 'The subject is too long.' using errcode = '22023';
  end if;

  select coalesce(array_agg(t), '{}') into v_topics
  from (select distinct left(public.trim_text(x), 40) as t from unnest(coalesce(p_topics, '{}')) as x limit 10) s
  where t is not null;

  -- rate limits: 3 messages per address per 10 minutes, 30 per hour overall
  if (select count(*) from public.contact_messages m
      where lower(m.email) = v_email and m.created_at > now() - interval '10 minutes') >= 3 then
    raise exception 'You have sent a few messages already — please wait a little before sending another.' using errcode = '53400';
  end if;
  if (select count(*) from public.contact_messages m where m.created_at > now() - interval '1 hour') >= 30 then
    raise exception 'The inbox is busy right now — please try again later.' using errcode = '53400';
  end if;

  insert into public.contact_messages (name, email, subject, topics, message)
  values (v_name, v_email, v_subject, v_topics, v_message)
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function private.submit_contact_message(text, text, text, text, text[]) from public;
grant execute on function private.submit_contact_message(text, text, text, text, text[]) to anon, authenticated;

create or replace function public.submit_contact_message(
  p_name text,
  p_email text,
  p_message text,
  p_subject text default null,
  p_topics text[] default '{}'
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.submit_contact_message(p_name, p_email, p_message, p_subject, p_topics);
$$;

revoke all on function public.submit_contact_message(text, text, text, text, text[]) from public;
grant execute on function public.submit_contact_message(text, text, text, text, text[]) to anon, authenticated;
