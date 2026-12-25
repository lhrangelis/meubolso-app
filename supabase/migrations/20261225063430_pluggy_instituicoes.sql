-- The original connection remains the owner binding. Each linked account also pins its own Passport item.
alter table pluggy.account_links add column source_hash text check(source_hash ~ '^[a-f0-9]{64}$'),
  add column institution text not null default 'Mercado Pago' check(length(institution) between 1 and 40);
update pluggy.account_links l set source_hash=c.item_hash from pluggy.connections c where c.owner=l.owner;
alter table pluggy.account_links alter column source_hash set not null;
alter table pluggy.previews add column source_hash text check(source_hash ~ '^[a-f0-9]{64}$'),
  add column institution text not null default 'Mercado Pago' check(length(institution) between 1 and 40);
update pluggy.previews p set source_hash=c.item_hash from pluggy.connections c where c.owner=p.owner;
alter table pluggy.previews alter column source_hash set not null;
alter table pluggy.automation drop constraint automation_pkey, add primary key(owner,account);
create unique index pluggy_tickets on pluggy.automation(ticket) where ticket is not null;

create function public.pluggy_sources(p_owner uuid,p_item text)
returns jsonb language sql security invoker set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('account',l.account,'source',l.source_hash,
    'institution',l.institution)),'[]') from pluggy.account_links l join pluggy.connections c using(owner)
  where l.owner=p_owner and c.item_hash=p_item;
$$;
revoke all on function public.pluggy_sources(uuid,text) from public,anon,authenticated;
grant execute on function public.pluggy_sources(uuid,text) to service_role;

create or replace function public.pluggy_preview(p_owner uuid, p_rows jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare primary_hash text; src text; label text;
begin
  select item_hash into primary_hash from pluggy.connections where owner=p_owner for update;
  if not found then raise exception 'connection'; end if;
  src:=coalesce(p_rows->0->>'source',primary_hash);
  label:=coalesce(p_rows->0->>'institution','Mercado Pago');
  if exists(select from jsonb_array_elements(p_rows) r left join pluggy.account_links l
    on l.owner=p_owner and l.external_hash=r->>'hash'
    where coalesce(r->>'source',primary_hash)<>src or l.source_hash<>src)
    then raise exception 'wrong_source'; end if;
  delete from pluggy.previews where owner=p_owner;
  with candidates as materialized (
    select gen_random_uuid() as nonce, r from jsonb_array_elements(p_rows) r
  )
  insert into pluggy.previews(owner,token,external_hash,source_hash,institution,proof)
    select p_owner,nonce,r->>'hash',src,label,sha256(convert_to(nonce::text||':'||(r->>'cents'),'UTF8'))
    from candidates;
  return coalesce((select jsonb_agg(jsonb_build_object('token',p.token,'account',l.account,'hash',p.external_hash))
    from pluggy.previews p left join pluggy.account_links l using(owner,external_hash)
    where p.owner=p_owner),'[]'::jsonb);
end $$;

create or replace function public.pluggy_statement(p_owner uuid,p_item text,p_account text,p_revision bigint,
  p_mode text,p_packet jsonb,p_choices jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare result jsonb;
begin
  if p_mode='reconcile' then
    return pluggy.reconcile(p_owner,p_item,p_account,p_revision,p_packet);
  end if;
  result:=pluggy.review_rules(p_owner,p_item,p_account,p_revision,p_mode,p_packet,p_choices);
  if p_mode='lookup' and result ? 'hash' then
    return result || jsonb_build_object('source',(select source_hash from pluggy.account_links
      where owner=p_owner and account=p_account));
  end if;
  return result;
end $$;

create or replace function pluggy.link_account(p_owner uuid, p_item text, p_token uuid, p_cents bigint,
  p_revision bigint, p_account text, p_name text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  ext text; src text; label text;
  target text := p_account;
begin
  perform 1 from pluggy.connections where owner=p_owner and item_hash=p_item for update;
  if not found then return 'binding'; end if;
  select external_hash,source_hash,institution into ext,src,label from pluggy.previews where owner=p_owner and token=p_token
    and created_at > now() - interval '10 minutes'
    and proof=sha256(convert_to(p_token::text || ':' || p_cents::text,'UTF8'));
  if not found then return 'expired'; end if;
  perform 1 from financas.profiles where owner=p_owner and revision=p_revision for update;
  if not found then return 'conflict'; end if;
  if exists(select from pluggy.account_links where owner=p_owner and (external_hash=ext or account=target))
    then return 'linked'; end if;
  if target is null then
    if p_name is null or length(trim(p_name)) not between 1 and 60 or lower(trim(p_name))='todas as contas'
      or exists(select from financas.accounts where owner=p_owner and lower(name)=lower(trim(p_name)))
      then return 'name'; end if;
    target := gen_random_uuid()::text;
    insert into financas.accounts(owner,id,name,institution,opening,opened)
      values(p_owner,target,trim(p_name),label,p_cents,(now() at time zone 'America/Sao_Paulo')::date);
  else
    perform 1 from financas.accounts where owner=p_owner and id=target and not archived and not synced for update;
    if not found then return 'conflict'; end if;
  end if;
  insert into pluggy.account_links(owner, external_hash, account, source_hash, institution) values(p_owner,ext,target,src,label);
  update financas.accounts set synced=true,
    history=jsonb_build_array(jsonb_build_object('at',now(),'status','Vínculo Pluggy')) || history
    where owner=p_owner and id=target;
  update financas.profiles set revision=revision+1 where owner=p_owner;
  delete from pluggy.previews where owner=p_owner;
  return 'linked_ok';
end $$;

create or replace function pluggy.control(u uuid,item text,op text,args jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  a pluggy.automation%rowtype; result jsonb; rev bigint;
  target text:=nullif(args->>'account',''); src text:=coalesce(args->>'source',item);
begin
  if not exists(select from pluggy.connections where owner=u and item_hash=item)
    then return '{"code":"binding"}'; end if;
  if op='event' then
    if args->>'id' ~ '^[0-9a-f]{64}$' and exists(
      select from pluggy.automation j join pluggy.account_links l using(owner,account)
      where j.owner=u and j.enabled and l.source_hash=src) then
      insert into pluggy.events(owner,event_hash) values(u,args->>'id') on conflict do nothing;
      if found then
        update pluggy.automation j set last_event=now(),due=least(due,now())
          from pluggy.account_links l where j.owner=u and j.enabled and l.owner=u
            and l.account=j.account and l.source_hash=src;
        delete from pluggy.events where owner=u and received<now()-interval '7 days';
      end if;
    end if;
    return '{"code":"received"}';
  end if;
  if op in ('status','pause') and target is null then
    -- Older clients can only operate an unambiguous schedule.
    if (select count(*) from pluggy.automation where owner=u)>1 then return '{"code":"ineligible"}'; end if;
    select account into target from pluggy.automation where owner=u;
  end if;
  if op='enable' then
    if not exists(select from pluggy.account_links l join financas.accounts f on f.owner=l.owner and f.id=l.account
      where l.owner=u and l.account=target and f.synced and not f.archived
      and exists(select from pluggy.movements where owner=u and account=l.account)
      and not exists(select from financas.links where owner=u and account=l.account))
      then return '{"code":"ineligible"}'; end if;
    insert into pluggy.automation(owner,account,enabled,destination) values(u,target,true,args->>'url')
      on conflict(owner,account) do update set enabled=true,due=now(),ticket=null,claimed=false
      where not pluggy.automation.enabled;
  elsif op='pause' then
    update pluggy.automation set enabled=false,ticket=null,claimed=false where owner=u and account=target;
  end if;
  if op in ('status','enable','pause') then
    select * into a from pluggy.automation where owner=u and account=target for update;
    return jsonb_build_object('code','automation','enabled',coalesce(a.enabled,false),
      'account',target,'lastRun',a.last_run,'result',a.last_result,'count',a.last_count,
      'event',a.last_event,'next',case when a.enabled then a.due end);
  end if;
  select * into a from pluggy.automation where owner=u and ticket::text=args->>'ticket' for update;
  if not coalesce(a.enabled,false) or a.ticket is null or a.ticket::text is distinct from args->>'ticket'
    or a.dispatched < now()-interval '3 minutes' then return '{"code":"denied"}'; end if;
  if op='claim' and not a.claimed then
    update pluggy.automation set claimed=true where owner=u and account=a.account;
    select revision into rev from financas.profiles where owner=u;
    return jsonb_build_object('code','claimed','account',a.account,'revision',rev);
  end if;
  if op<>'finish' or not a.claimed then return '{"code":"denied"}'; end if;
  if args->>'error' in ('retry','connection','failed') then
    result:=jsonb_build_object('code',args->>'error');
  else
    result:=pluggy.apply_automatic(u,item,a.account,(args->>'revision')::bigint,args->'report');
  end if;
  update pluggy.automation set ticket=null,claimed=false,last_run=now(),last_result=result->>'code',
    last_count=coalesce((result->>'count')::int,0),
    due=case when last_event>dispatched then now()
      when result->>'code'='retry' then now()+interval '15 minutes'
      when result->>'code'='failed' then now()+interval '1 hour'
      else now()+interval '6 hours' end where owner=u and account=a.account;
  return result;
end $$;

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

create or replace function pluggy.dispatch() returns void
language plpgsql security invoker set search_path='' as $$
declare j record;
begin
  for j in
    -- Serialize jobs per ledger to avoid competing revisions and the shared API cooldown.
    with ready as (
      select distinct on (owner) owner,account from pluggy.automation
      where enabled and due<=now() and (ticket is null or dispatched<now()-interval '3 minutes')
      order by owner,due,account
    )
    update pluggy.automation a set ticket=gen_random_uuid(),claimed=false,dispatched=now(),
      due=now()+interval '15 minutes'
    from ready r where a.owner=r.owner and a.account=r.account and a.enabled and a.due<=now()
    returning destination,ticket
  loop
    perform net.http_post(url:=j.destination||'/functions/v1/pluggy-sync',
      headers:=jsonb_build_object('Content-Type','application/json','x-job-ticket',j.ticket),
      body:='{}'::jsonb,timeout_milliseconds:=60000);
  end loop;
end $$;
revoke all on function pluggy.dispatch() from public,anon,authenticated;
