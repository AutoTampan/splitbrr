-- New links are also counted per network, so one script can't use up the whole app's 300 an hour.
-- Kept apart from the bills, so a bill never says which network it came from.
create table private.link_counts (
  hour timestamptz not null,
  network text not null,
  links integer not null,
  primary key (network, hour)
);
alter table private.link_counts enable row level security;
revoke all on private.link_counts from public, anon, authenticated;

-- Without an id this creates a bill and returns its id and the secret needed to change it.
-- With an id and its secret it replaces the bill. Returns null when the two don't match.
-- The server sends a hash of the network, never an IP address.
create function private.write_bill(p_data jsonb, p_id text, p_secret text, p_network text) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  this_hour timestamptz := date_trunc('hour', now());
  from_network text := coalesce(p_network, 'unknown');
  new_id text;
  new_secret text;
begin
  if p_data is null or length(p_data::text) > 32768 then
    raise exception 'bill too large' using errcode = '22023';
  end if;
  if length(from_network) > 100 then
    raise exception 'network too long' using errcode = '22023';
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

  -- One new bill is counted at a time, so two at once cannot both take the last place.
  perform pg_advisory_xact_lock(hashtext('private.link_counts'));
  -- A ceiling for the whole app, so a script cannot fill the free database.
  if (select count(*) from private.shared_bills where created_at > now() - interval '1 hour') >= 300 then
    raise exception 'too many bills right now' using errcode = '53400';
  end if;
  -- Roomy, because a whole restaurant or many people on mobile data can share one network.
  if exists (
    select from private.link_counts
    where network = from_network and hour > this_hour - interval '24 hours'
    having sum(links) >= 200 or sum(links) filter (where hour = this_hour) >= 60
  ) then
    raise exception 'too many bills from this network' using errcode = '53400';
  end if;
  insert into private.link_counts (hour, network, links) values (this_hour, from_network, 1)
  on conflict (network, hour) do update set links = private.link_counts.links + 1;

  new_id := translate(encode(extensions.gen_random_bytes(12), 'base64'), '+/', '-_');
  new_secret := encode(extensions.gen_random_bytes(24), 'hex');
  insert into private.shared_bills (id, secret_hash, data)
  values (new_id, extensions.digest(new_secret, 'sha256'), p_data);
  return jsonb_build_object('id', new_id, 'secret', new_secret);
end;
$$;

-- The versions without a network stay, so nothing breaks while the app is being updated.
-- They now go through the same limits, and everyone who uses them counts as one network.
create or replace function private.write_bill(p_data jsonb, p_id text, p_secret text) returns jsonb
language sql volatile security definer set search_path = ''
as $$ select private.write_bill(p_data, p_id, p_secret, 'unknown'); $$;

-- No defaults: a call without a network has to mean the other version.
create function public.save_bill(p_data jsonb, p_id text, p_secret text, p_network text) returns jsonb
language sql volatile security invoker set search_path = ''
as $$ select private.write_bill(p_data, p_id, p_secret, p_network); $$;

revoke execute on function private.write_bill(jsonb, text, text, text) from public, authenticated;
revoke execute on function public.save_bill(jsonb, text, text, text) from public, authenticated;
grant execute on function private.write_bill(jsonb, text, text, text) to anon;
grant execute on function public.save_bill(jsonb, text, text, text) to anon;

select cron.schedule('delete-old-link-counts', '29 19 * * *',
  $$delete from private.link_counts where hour <= now() - interval '25 hours'$$);
