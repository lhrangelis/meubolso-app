-- Only newly created accounts may recalculate the opening on their first automatic import.
alter table pluggy.automation add column seed_balance bigint;

create function pluggy.link_auto(p_owner uuid,p_item text,p_token uuid,p_cents bigint,
  p_revision bigint,p_account text,p_name text,p_url text) returns text
language plpgsql security definer set search_path='' as $$
declare ext text; target text; result text;
begin
  perform 1 from pluggy.connections where owner=p_owner and item_hash=p_item for update;
  if not found then return 'binding'; end if;
  select external_hash into ext from pluggy.previews where owner=p_owner and token=p_token;
  if not found then return 'expired'; end if;
  perform 1 from financas.profiles where owner=p_owner and revision=p_revision for update;
  if not found then return 'conflict'; end if;
  if exists(select from financas.links where owner=p_owner and account=p_account)
    then return 'ineligible'; end if;
  result:=pluggy.link_account(p_owner,p_item,p_token,p_cents,p_revision,p_account,p_name);
  if result is distinct from 'linked_ok' then return result; end if;
  select account into strict target from pluggy.account_links where owner=p_owner and external_hash=ext;
  insert into pluggy.automation(owner,account,destination,enabled,seed_balance)
    values(p_owner,target,p_url,true,case when p_account is null then p_cents end);
  return 'sync_queued';
end $$;

create function public.pluggy_link_auto(p_owner uuid,p_item text,p_token uuid,p_cents bigint,
  p_revision bigint,p_account text,p_name text,p_url text) returns text
language sql security invoker set search_path='' as $$
  select pluggy.link_auto(p_owner,p_item,p_token,p_cents,p_revision,p_account,p_name,p_url);
$$;
revoke all on function pluggy.link_auto(uuid,text,uuid,bigint,bigint,text,text,text),
  public.pluggy_link_auto(uuid,text,uuid,bigint,bigint,text,text,text) from public,anon,authenticated;
grant execute on function pluggy.link_auto(uuid,text,uuid,bigint,bigint,text,text,text),
  public.pluggy_link_auto(uuid,text,uuid,bigint,bigint,text,text,text) to service_role;

create or replace function pluggy.apply_automatic(u uuid, item text, target text, rev bigint, report jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  initial bigint; seed bigint; balance_now bigint; incoming bigint; batch jsonb; result jsonb; choices jsonb;
  r jsonb; label text; kind_name text;
begin
  perform 1 from pluggy.account_links where owner=u and account=target for update;
  perform 1 from financas.profiles where owner=u and revision=rev for update;
  if not found then return '{"code":"retry"}'; end if;
  if exists(select from pluggy.statement_checks where owner=u and created_at>now()-interval '10 minutes')
    then return '{"code":"retry"}'; end if;
  update pluggy.automation set review_reason=null where owner=u and account=target and review_reason is not null;
  select opening into initial from financas.accounts where owner=u and id=target and synced and not archived;
  if not found or exists(select from financas.links where owner=u and account=target)
    or not exists(select from pluggy.automation where owner=u and account=target and enabled)
    then return pluggy.needs_review(u,target,'account'); end if;
  if exists(select from pluggy.movements m where m.owner=u and m.account=target
    and m.booked between (report->>'from')::date and (report->>'to')::date
    and not exists(select from jsonb_array_elements(report->'rows') t where t->>'key'=m.external_hash))
    then return pluggy.needs_review(u,target,'missing'); end if;
  result:=pluggy.statement_run(u,item,target,rev,'preview',report,null);
  if result->>'code' is distinct from 'statement' then return pluggy.needs_review(u,target,'changed'); end if;
  batch:=result->'packet';
  delete from pluggy.statement_checks where owner=u;
  select initial+coalesce(sum((case when destination=target or kind='Receita' then 1 else -1 end) *
    case when jsonb_array_length(payments)>0 then
      coalesce((select sum((p->>'cash')::bigint) from jsonb_array_elements(payments) p),0)
    when pending then 0 else cents end),0) into balance_now
    from financas.entries where owner=u and (account=target or destination=target);
  select coalesce(sum((t->>'cents')::bigint),0) into incoming from jsonb_array_elements(batch->'rows') t;
  select seed_balance into seed from pluggy.automation where owner=u and account=target;
  if seed is not null and (batch->>'first')::boolean and initial=seed
    and not exists(select from financas.entries where owner=u and (account=target or destination=target))
    and jsonb_array_length(batch->'rows')>0 then
    initial:=(report->>'balance')::bigint-incoming;
    if initial is null or abs(initial)>9999999999 then return pluggy.needs_review(u,target,'balance'); end if;
    balance_now:=initial;
  end if;
  if balance_now + incoming is distinct from (report->>'balance')::bigint
    then return pluggy.needs_review(u,target,'balance'); end if;
  if jsonb_array_length(batch->'rows')=0 then
    update pluggy.automation set seed_balance=null where owner=u and account=target and seed_balance is not null;
    return '{"code":"current"}';
  end if;
  choices:=jsonb_build_object('opening',initial);
  for r in select value from jsonb_array_elements(batch->'rows') loop
    -- A prior bank ID is already accounted for by the preview. Manual entries have no such proof.
    if exists(select from financas.entries e where e.owner=u
      and (e.account=target or e.destination=target) and e.booked=(r->>'day')::date
      and e.cents=abs((r->>'cents')::bigint)
      and not exists(select from pluggy.movements m where m.owner=u and m.account=target and m.entry=e.id))
      then return pluggy.needs_review(u,target,'duplicate'); end if;
    if r->>'suggested'='Fatura de cartão' then return pluggy.needs_review(u,target,'invoice'); end if;
    kind_name:=case when (r->>'cents')::bigint>0 then 'Receita' else 'Despesa' end;
    select c.name into label from financas.categories c where c.owner=u and not c.archived
      and c.kind=kind_name and length(trim(c.keyword))>0
      and strpos(lower(concat_ws(' ',r->>'title',r->>'merchant')),lower(trim(c.keyword)))>0
      order by length(c.keyword) desc,c.name limit 1;
    label:=coalesce(pluggy.rule_match(u,target,r)->>'category',label);
    if label is null and not (r->>'generic')::boolean then
      select e.category into label from financas.entries e join financas.categories c
        on c.owner=e.owner and c.name=e.category and not c.archived
        where e.owner=u and e.account=target and e.id like 'of:%' and e.kind=kind_name
          and not exists(select from financas.transfer_pairs p where p.owner=u and e.id in (p.outgoing,p.incoming))
          and lower(e.title)=lower(r->>'title') and e.category<>'Outros'
        order by e.booked desc,e.id desc limit 1;
    end if;
    -- Record only the posted side. Never infer a second account from a matching amount.
    if (r->>'own')::boolean then
      label:=case when kind_name='Receita' then 'Transferências recebidas' else 'Transferências enviadas' end;
    end if;
    label:=coalesce(label,r->>'suggested','Outros');
    if label='Fatura de cartão' or exists(select from financas.categories c where c.owner=u
      and lower(c.name)=lower(label) and (c.archived or c.name<>label or (label<>'Outros' and c.kind<>kind_name)))
      then return pluggy.needs_review(u,target,'category'); end if;
    choices:=choices || jsonb_build_object(r->>'key',jsonb_build_object('category',label));
  end loop;
  insert into pluggy.statement_checks(owner,token,proof)
    values(u,(batch->>'token')::uuid,sha256(convert_to(batch::text,'UTF8')));
  result:=pluggy.statement_run(u,item,target,rev,'commit',batch,choices);
  if result->>'code'='imported' and seed is not null then
    update pluggy.automation set seed_balance=null where owner=u and account=target;
  end if;
  return result;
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
      and (exists(select from pluggy.movements where owner=u and account=l.account)
        or exists(select from pluggy.automation where owner=u and account=l.account))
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
