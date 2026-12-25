alter table pluggy.automation add column runs jsonb not null default '[]';
update pluggy.automation set runs=jsonb_build_array(jsonb_build_object(
  'at',last_run,'result',last_result,'count',last_count)) where last_run is not null;

create function pluggy.record_run() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  new.runs := jsonb_build_array(jsonb_build_object(
    'at',new.last_run,'result',new.last_result,'count',new.last_count)) || (old.runs - 9);
  return new;
end $$;
revoke all on function pluggy.record_run() from public,anon,authenticated;
create trigger pluggy_record_run before update of last_run on pluggy.automation
  for each row when (new.last_run is not null) execute function pluggy.record_run();

create function pluggy.manage(u uuid,item text,op text,args jsonb)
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
        (select runs from pluggy.automation where owner=u),'[]'::jsonb));
    end if;
    return result;
  end if;

  perform 1 from pluggy.connections where owner=u and item_hash=item for update;
  if not found then return '{"code":"binding"}'; end if;
  perform 1 from pluggy.automation where owner=u for update;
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
    delete from pluggy.automation where owner=u and account=target;
    -- Preserve only an inactive mapping for duplicate detection when history is kept.
    if args->>'mode'='erase' or not exists(select from pluggy.movements where owner=u and account=target)
      then delete from pluggy.account_links where owner=u and account=target; end if;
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
revoke all on function pluggy.manage(uuid,text,text,jsonb) from public,anon,authenticated;
grant execute on function pluggy.manage(uuid,text,text,jsonb) to service_role;
create or replace function public.pluggy_auto(p_owner uuid,p_item text,p_op text,p_args jsonb)
returns jsonb language sql security invoker set search_path='' as $$
  select pluggy.manage(p_owner,p_item,p_op,p_args);
$$;
