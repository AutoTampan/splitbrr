-- Every receipt scan uses the app's one Gemini key, so scans are counted per browser,
-- per network and for the whole app. The server sends hashes, never an IP address.
create table private.scan_counts (
  day date not null,
  who text not null,
  scans integer not null,
  primary key (day, who)
);
alter table private.scan_counts enable row level security;
revoke all on private.scan_counts from public, anon, authenticated;

-- Counts one scan. Returns false, and counts nothing, when a limit has been reached.
create function private.count_scan(p_browser text, p_network text) returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
declare
  today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if p_browser is null or p_network is null or length(p_browser) > 100 or length(p_network) > 100 then
    return false;
  end if;

  -- One scan is counted at a time, so two at once cannot both take the last place.
  perform pg_advisory_xact_lock(hashtext('private.scan_counts'));
  if exists (
    select from private.scan_counts
    where day = today
      and ((who = 'app' and scans >= 200)
        or (who = 'browser:' || p_browser and scans >= 10)
        or (who = 'network:' || p_network and scans >= 60))
  ) then
    return false;
  end if;

  insert into private.scan_counts (day, who, scans)
  values (today, 'app', 1), (today, 'browser:' || p_browser, 1), (today, 'network:' || p_network, 1)
  on conflict (day, who) do update set scans = private.scan_counts.scans + 1;
  return true;
end;
$$;

create function public.take_scan(p_browser text, p_network text) returns boolean
language sql volatile security invoker set search_path = ''
as $$ select private.count_scan(p_browser, p_network); $$;

revoke execute on function private.count_scan(text, text) from public, authenticated;
revoke execute on function public.take_scan(text, text) from public, authenticated;
grant execute on function private.count_scan(text, text) to anon;
grant execute on function public.take_scan(text, text) to anon;

select cron.schedule('delete-old-scan-counts', '23 19 * * *',
  $$delete from private.scan_counts where day < (now() at time zone 'Asia/Jakarta')::date$$);
