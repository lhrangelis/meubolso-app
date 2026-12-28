create or replace function pluggy.manage(u uuid,item text,op text,args jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  target text:=args->>'account'; ext text; initial bigint; active boolean;
  total int; adjustment bigint; result jsonb;
begin
  if op not in ('disconnect','reconnect') then
    if op='enable' then
      perform 1 from pluggy.connections where owner=u for update;
    end if;
    result:=pluggy.control(u,item,op,args);
    if result->>'code'='automation' then
      return result || jsonb_build_object('runs',coalesce(
        (select runs from pluggy.automation where owner=u and account=result->>'account'),'[]'::jsonb));
    end if;
    return result;
  end if;

  perform 1 from pluggy.connections where owner=u and item_hash=item for update;
  if not found then return '{"code":"binding"}'; end if;
  perform 1 from pluggy.automation where owner=u and account=target for update;
  select external_hash into ext from pluggy.account_links where owner=u and account=target for update;
  if not found then return '{"code":"binding"}'; end if;
  perform 1 from financas.profiles where owner=u and revision=(args->>'revision')::bigint for update;
  if not found then return '{"code":"conflict"}'; end if;
  select opening,synced into initial,active from financas.accounts where owner=u and id=target for update;
  if not found or exists(select from financas.links where owner=u and account=target)
    then return '{"code":"ineligible"}'; end if;

  if op='reconnect' then
    if active or exists(select from financas.accounts where owner=u and id=target and archived)
      then return '{"code":"conflict"}'; end if;
    if not exists(select from pluggy.previews where owner=u and external_hash=ext
      and source_hash=(select source_hash from pluggy.account_links where owner=u and account=target)
      and token=(args->>'token')::uuid and created_at>now()-interval '10 minutes'
      and proof=sha256(convert_to(token::text||':'||(args->>'cents'),'UTF8')))
      then return '{"code":"expired"}'; end if;
  else
    if not active or coalesce(args->>'mode','') not in ('keep','erase')
      then return '{"code":"conflict"}'; end if;
    select count(*),coalesce(sum(m.cents),0) into total,adjustment
      from pluggy.movements m join financas.entries e on e.owner=m.owner and e.id=m.entry
      where m.owner=u and m.account=target and e.account=target and e.id like 'of:%';
    if total is distinct from (args->>'count')::int or
       total <> (select count(entry) from pluggy.movements where owner=u and account=target)
      then return '{"code":"conflict"}'; end if;

    if args->>'mode'='erase' then
      initial:=initial+adjustment;
      if initial is distinct from (args->>'opening')::bigint or abs(initial)>9999999999
        then return '{"code":"conflict"}'; end if;
      delete from financas.entries e using pluggy.movements m
        where e.owner=u and e.account=target and e.id like 'of:%'
          and m.owner=u and m.account=target and m.entry=e.id;
    end if;
    if args->>'mode'='erase' or not exists(select from pluggy.movements where owner=u and account=target)
    then
      delete from pluggy.automation where owner=u and account=target;
      delete from pluggy.account_links where owner=u and account=target;
    else
      update pluggy.automation set enabled=false,ticket=null,claimed=false,seed_balance=null
        where owner=u and account=target;
    end if;
  end if;
  delete from pluggy.previews where owner=u;
  delete from pluggy.statement_checks where owner=u;
  update financas.accounts set synced=(op='reconnect'),opening=initial,
    history=jsonb_build_array(jsonb_build_object('at',now(),'status',
      case when op='reconnect' then 'Vínculo Pluggy restaurado'
           when args->>'mode'='erase' then 'Desvinculada com exclusão das importações'
           else 'Desvinculada da Pluggy' end)) || history
    where owner=u and id=target;
  update financas.profiles set revision=revision+1 where owner=u;
  return jsonb_build_object('code',case when op='reconnect' then 'linked_ok' else 'disconnected' end);
end $$;

-- A confirmed preview grants one immediate import. Cron recovers an interrupted job.
create or replace function pluggy.connect_and_import(p_owner uuid,p_item text,p_token uuid,p_cents bigint,
  p_revision bigint,p_account text,p_name text,p_url text,p_passport uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare ext text; result text; job uuid; target text;
begin
  perform 1 from pluggy.connections where owner=p_owner and item_hash=p_item for update;
  if not found or p_url is null then return '{"code":"binding"}'; end if;
  select external_hash into ext from pluggy.previews where owner=p_owner and token=p_token;
  if not found then return '{"code":"expired"}'; end if;
  if p_passport is null and exists(select from pluggy.account_links
    where owner=p_owner and account=p_account and external_hash=ext) then
    result:=pluggy.manage(p_owner,p_item,'reconnect',jsonb_build_object(
      'account',p_account,'revision',p_revision,'token',p_token,'cents',p_cents))->>'code';
    if result is distinct from 'linked_ok' then return jsonb_build_object('code',result); end if;
    insert into pluggy.automation(owner,account,enabled,destination)
      values(p_owner,p_account,true,p_url)
      on conflict(owner,account) do update set enabled=true,destination=excluded.destination,
        ticket=null,claimed=false,last_run=null,last_result=null,last_count=0,review_reason=null,seed_balance=null;
    result:='sync_queued';
  elsif p_passport is null then
    result:=pluggy.link_auto(p_owner,p_item,p_token,p_cents,p_revision,p_account,p_name,p_url);
  else
    result:=pluggy.link_passport(p_owner,p_item,p_token,p_cents,p_revision,p_account,p_name,p_url,p_passport);
  end if;
  if result is distinct from 'sync_queued' then return jsonb_build_object('code',result); end if;
  update pluggy.automation a set ticket=gen_random_uuid(),dispatched=now(),due=now()+interval '3 minutes'
    from pluggy.account_links l where l.owner=p_owner and l.external_hash=ext
      and a.owner=l.owner and a.account=l.account and a.enabled and a.ticket is null
    returning a.ticket,a.account into strict job,target;
  return jsonb_build_object('code',result,'ticket',job,'account',target);
end $$;
