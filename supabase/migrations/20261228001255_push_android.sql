-- Only wake the worker for a due notification. No device or service keys in pg_net.
create table financas.push_wake (
  ticket uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now()
);
alter table financas.push_wake enable row level security;
revoke all on financas.push_wake from public,anon,authenticated;
create function financas.wake_push() returns void language plpgsql security invoker set search_path='' as $$
declare job uuid;
begin
  delete from financas.push_wake where created_at < now() - interval '2 minutes';
  if exists(select from financas.push_wake) or not exists(
    select from financas.alerts where at_time<=now() and (retry_at is null or retry_at<now())
  ) then return; end if;
  insert into financas.push_wake default values returning ticket into job;
  perform net.http_post(url:='https://cswejqukjphfgvjvjdjc.supabase.co/functions/v1/meubolso-push',
    headers:=jsonb_build_object('Content-Type','application/json','x-push-ticket',job),
    body:='{}'::jsonb, timeout_milliseconds:=25000);
end $$;
revoke all on function financas.wake_push() from public,anon,authenticated;
create function public.financas_push_claim(p_ticket uuid) returns boolean
language plpgsql security definer set search_path='' as $$
begin
  delete from financas.push_wake where ticket=p_ticket and created_at>=now()-interval '2 minutes';
  return found;
end $$;
revoke all on function public.financas_push_claim(uuid) from public,anon,authenticated;
grant execute on function public.financas_push_claim(uuid) to service_role;

-- An authenticated device can request a generic test, without replacing its calendar.
alter table financas.alerts drop constraint alerts_kind_check,
  add constraint alerts_kind_check check(kind in ('bill','close','due','week','bank','test'));
-- Only validated schedules may enter the live queue.
revoke insert on financas.alerts,financas.bank_devices from authenticated;
create function financas.save_push(device_id text,push_token text,items jsonb,bank_enabled boolean)
returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
  if u is null or length(device_id) not between 1 and 80 or jsonb_array_length(items)>60 or
    exists(select from jsonb_array_elements(items) v where v->>'kind' not in ('bill','close','week','due')
      or length(v->>'entry')>160 or (v->>'at')::timestamptz>now()+interval '10 years')
    then raise exception 'invalid_schedule'; end if;
  perform 1 from financas.profiles where owner=u for update;
  if not found then raise exception 'profile'; end if;
  delete from financas.alerts where owner=u and device=device_id and
    (token<>push_token or (kind<>'test' and (kind<>'bank' or bank_enabled is not true)));
  delete from financas.bank_devices where owner=u and device=device_id;
  if bank_enabled then
    insert into financas.bank_devices(owner,device,token) values(u,device_id,push_token);
  end if;
  insert into financas.alerts(owner,device,token,at_time,kind,entry)
    select u,device_id,push_token,(v->>'at')::timestamptz,v->>'kind',coalesce(v->>'entry','')
    from jsonb_array_elements(items) v where (v->>'at')::timestamptz>now() on conflict do nothing;
end $$;
create or replace function public.financas_alert_settings(device_id text,push_token text,items jsonb,bank_enabled boolean)
returns void language sql security invoker set search_path='' as $$
  select financas.save_push(device_id,push_token,items,bank_enabled);
$$;
create function financas.push_test(device_id text) returns void
language plpgsql security definer set search_path='' as $$
declare target text;
begin
  perform 1 from financas.profiles where owner=auth.uid() for update;
  if not found or exists(select from financas.alerts where owner=auth.uid() and kind='test')
    then raise exception 'test_pending'; end if;
  select token into target from financas.bank_devices where owner=auth.uid() and device=device_id;
  if target is null then
    select token into target from financas.alerts where owner=auth.uid() and device=device_id and kind<>'test' limit 1;
  end if;
  if target is null then raise exception 'not_registered'; end if;
  insert into financas.alerts(owner,device,token,at_time,kind,entry)
    values(auth.uid(),device_id,target,now()+interval '20 seconds','test','');
end $$;
revoke all on function financas.push_test(text),financas.save_push(text,text,jsonb,boolean) from public,anon;
grant execute on function financas.push_test(text),financas.save_push(text,text,jsonb,boolean) to authenticated;
create function public.financas_push_test(device_id text) returns void
language sql security invoker set search_path='' as $$select financas.push_test(device_id)$$;
revoke all on function public.financas_push_test(text) from public,anon;
grant execute on function public.financas_push_test(text) to authenticated;
select cron.schedule('meubolso-push','* * * * *','select financas.wake_push()');
