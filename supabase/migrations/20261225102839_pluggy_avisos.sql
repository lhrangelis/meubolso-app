create table financas.bank_notices (
  owner uuid not null,
  account text not null,
  id uuid not null default gen_random_uuid(),
  created_at timestamptz not null default clock_timestamp(),
  kind text not null check(kind in ('imported','manual','review','connection','failed','consent')),
  quantity integer not null default 0,
  seen boolean not null default false,
  primary key(owner,id),
  foreign key(owner,account) references pluggy.account_links(owner,account) on delete cascade
);
create index bank_notices_account on financas.bank_notices(owner,account,created_at desc);
create index bank_notices_recent on financas.bank_notices(owner,created_at desc);
alter table financas.bank_notices enable row level security;
revoke all on financas.bank_notices from public,anon,authenticated;
grant select,update(seen) on financas.bank_notices to authenticated;
create policy own_notices on financas.bank_notices to authenticated
  using (owner=(select auth.uid())) with check (owner=(select auth.uid()));

create function public.financas_bank_notices(mark_ids uuid[] default '{}')
returns jsonb language plpgsql security invoker set search_path='' as $$
begin
  if cardinality(mark_ids)>30 then raise exception 'invalid_batch'; end if;
  update financas.bank_notices set seen=true where owner=auth.uid() and not seen and id=any(mark_ids);
  return coalesce((select jsonb_agg(to_jsonb(n)-'owner' order by created_at desc)
    from financas.bank_notices n where owner=auth.uid()),'[]');
end $$;
revoke all on function public.financas_bank_notices(uuid[]) from public,anon;
grant execute on function public.financas_bank_notices(uuid[]) to authenticated;

-- Push is opt-in per device. Only a generic message leaves the server.
create table financas.bank_devices (
  owner uuid references financas.profiles on delete cascade,
  device text check(length(device) between 1 and 80),
  token text not null check(token ~ '^(Expo|Exponent)PushToken\[[a-zA-Z0-9_-]+\]$'),
  primary key(owner,device)
);
alter table financas.bank_devices enable row level security;
revoke all on financas.bank_devices from public,anon,authenticated;
grant select,insert,delete on financas.bank_devices to authenticated;
create policy own_bank_devices on financas.bank_devices to authenticated
  using(owner=(select auth.uid())) with check(owner=(select auth.uid()));
alter table financas.alerts drop constraint alerts_kind_check,
  add constraint alerts_kind_check check(kind in ('bill','close','due','week','bank'));

create function public.financas_alert_settings(device_id text,push_token text,items jsonb,bank_enabled boolean)
returns void language plpgsql security invoker set search_path='' as $$
begin
  if length(device_id)>80 or jsonb_array_length(items)>60 or
    exists(select from jsonb_array_elements(items) v where v->>'kind'='bank')
    then raise exception 'invalid_schedule'; end if;
  delete from financas.alerts where owner=auth.uid() and device=device_id
    and (kind<>'bank' or bank_enabled is not true or token is distinct from push_token);
  delete from financas.bank_devices where owner=auth.uid() and device=device_id;
  if bank_enabled then
    insert into financas.bank_devices(owner,device,token) values(auth.uid(),device_id,push_token);
  end if;
  insert into financas.alerts(owner,device,token,at_time,kind,entry)
    select auth.uid(),device_id,push_token,(v->>'at')::timestamptz,v->>'kind',coalesce(v->>'entry','')
    from jsonb_array_elements(items) v where (v->>'at')::timestamptz>now() on conflict do nothing;
end $$;
revoke all on function public.financas_alert_settings(text,text,jsonb,boolean) from public,anon;
grant execute on function public.financas_alert_settings(text,text,jsonb,boolean) to authenticated;

create or replace function public.financas_alerts(device_id text,push_token text,items jsonb)
returns void language sql security invoker set search_path='' as $$
  select public.financas_alert_settings(device_id,push_token,items,false);
$$;

create function pluggy.add_notice(u uuid,target text,event_kind text,n integer)
returns void language plpgsql security definer set search_path='' as $$
declare notice uuid;
begin
  if event_kind in ('manual','imported') and coalesce(n,0)<=0 then return; end if;
  if event_kind='consent' and exists(select from financas.bank_notices where owner=u
    and account=target and kind='consent' and created_at>now()-interval '7 days') then return; end if;
  insert into financas.bank_notices(owner,account,kind,quantity) values(u,target,event_kind,n) returning id into notice;
  delete from financas.bank_notices where owner=u and id in
    (select id from financas.bank_notices where owner=u order by created_at desc offset 30);
  if event_kind<>'manual' then
    insert into financas.alerts(owner,device,token,at_time,kind,entry)
      select owner,device,token,now(),'bank',notice::text from financas.bank_devices where owner=u
      on conflict do nothing;
  end if;
exception when others then
  -- A notification failure must not roll back a valid import.
  raise warning 'bank_notice_failed %',sqlstate;
end $$;

create function pluggy.sync_notice() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.last_result in ('imported','review','failed','connection') and
    (new.last_result='imported' or new.last_result is distinct from old.last_result
      or old.last_run<now()-interval '1 day') then
    perform pluggy.add_notice(new.owner,new.account,new.last_result,new.last_count);
  end if;
  return new;
end $$;
create trigger pluggy_sync_notice after update of last_run on pluggy.automation
  for each row when (new.last_run is not null) execute function pluggy.sync_notice();

create function pluggy.clear_notice_push() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  delete from financas.alerts where owner=old.owner and kind='bank' and entry=old.id::text;
  return null;
end $$;
create trigger discard_notice_push after delete or update of seen on financas.bank_notices
  for each row execute function pluggy.clear_notice_push();

create function pluggy.consent_notice(u uuid,src text) returns void
language plpgsql security definer set search_path='' as $$
declare target text;
begin
  for target in select l.account from pluggy.account_links l join financas.accounts a
    on a.owner=l.owner and a.id=l.account where l.owner=u and l.source_hash=src and a.synced and not a.archived
  loop
    perform pluggy.add_notice(u,target,'consent',0);
  end loop;
end $$;
create function public.pluggy_consent_notice(p_owner uuid,p_source text) returns boolean
language plpgsql security invoker set search_path='' as $$
begin
  perform pluggy.consent_notice(p_owner,p_source);
  return true;
end $$;
revoke all on function pluggy.add_notice(uuid,text,text,integer),pluggy.sync_notice(),pluggy.clear_notice_push(),
  pluggy.consent_notice(uuid,text),public.pluggy_consent_notice(uuid,text) from public,anon,authenticated;
grant execute on function pluggy.add_notice(uuid,text,text,integer),pluggy.consent_notice(uuid,text),
  public.pluggy_consent_notice(uuid,text) to service_role;

create or replace function public.pluggy_statement(p_owner uuid,p_item text,p_account text,p_revision bigint,
  p_mode text,p_packet jsonb,p_choices jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare result jsonb;
begin
  if p_mode='reconcile' then
    return pluggy.reconcile(p_owner,p_item,p_account,p_revision,p_packet);
  end if;
  result:=pluggy.review_rules(p_owner,p_item,p_account,p_revision,p_mode,p_packet,p_choices);
  if p_mode='commit' and result->>'code'='imported' then
    perform pluggy.add_notice(p_owner,p_account,'manual',(result->>'count')::int);
  end if;
  if p_mode='lookup' and result ? 'hash' then
    return result || jsonb_build_object('source',(select source_hash from pluggy.account_links
      where owner=p_owner and account=p_account));
  end if;
  return result;
end $$;
