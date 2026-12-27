-- Shared bills are reachable only by someone who has the link. The table is never exposed:
-- the app goes through save_bill and get_bill, so bills cannot be listed or guessed.
create extension if not exists pg_cron;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon;

create table private.shared_bills (
  id text primary key,
  secret_hash bytea not null,
  data jsonb not null check (pg_column_size(data) <= 32768),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days'
);
create index shared_bills_created_at on private.shared_bills (created_at);
create index shared_bills_expires_at on private.shared_bills (expires_at);
alter table private.shared_bills enable row level security;
revoke all on private.shared_bills from public, anon, authenticated;

create function private.read_bill(p_id text) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select data from private.shared_bills where id = p_id and expires_at > now();
$$;

-- Without an id this creates a bill and returns its id and the secret needed to change it.
-- With an id and its secret it replaces the bill. Returns null when the two don't match.
create function private.write_bill(p_data jsonb, p_id text, p_secret text) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  new_id text;
  new_secret text;
begin
  if p_data is null or length(p_data::text) > 32768 then
    raise exception 'bill too large' using errcode = '22023';
  end if;

  if p_id is not null then
    update private.shared_bills
    set data = p_data, expires_at = now() + interval '30 days'
    where id = p_id
      and secret_hash = extensions.digest(coalesce(p_secret, ''), 'sha256')
      and expires_at > now();
    if not found then
      return null;
    end if;
    return jsonb_build_object('id', p_id, 'secret', p_secret);
  end if;

  -- A ceiling for the whole app, so a script cannot fill the free database.
  if (select count(*) from private.shared_bills where created_at > now() - interval '1 hour') >= 300 then
    raise exception 'too many bills right now' using errcode = '53400';
  end if;

  new_id := translate(encode(extensions.gen_random_bytes(12), 'base64'), '+/', '-_');
  new_secret := encode(extensions.gen_random_bytes(24), 'hex');
  insert into private.shared_bills (id, secret_hash, data)
  values (new_id, extensions.digest(new_secret, 'sha256'), p_data);
  return jsonb_build_object('id', new_id, 'secret', new_secret);
end;
$$;

create function public.get_bill(p_id text) returns jsonb
language sql stable security invoker set search_path = ''
as $$ select private.read_bill(p_id); $$;

create function public.save_bill(p_data jsonb, p_id text default null, p_secret text default null) returns jsonb
language sql volatile security invoker set search_path = ''
as $$ select private.write_bill(p_data, p_id, p_secret); $$;

revoke execute on function private.read_bill(text) from public, authenticated;
revoke execute on function private.write_bill(jsonb, text, text) from public, authenticated;
revoke execute on function public.get_bill(text) from public, authenticated;
revoke execute on function public.save_bill(jsonb, text, text) from public, authenticated;
grant execute on function private.read_bill(text) to anon;
grant execute on function private.write_bill(jsonb, text, text) to anon;
grant execute on function public.get_bill(text) to anon;
grant execute on function public.save_bill(jsonb, text, text) to anon;

select cron.schedule('delete-expired-bills', '17 19 * * *', 'delete from private.shared_bills where expires_at <= now()');
