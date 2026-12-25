create table pluggy.automation (
  owner uuid primary key,
  account text not null,
  destination text not null check (destination ~ '^https://[a-z0-9]+\.supabase\.co$'),
  enabled boolean not null default false,
  due timestamptz not null default now(),
  ticket uuid,
  dispatched timestamptz,
  claimed boolean not null default false,
  last_run timestamptz,
  last_result text,
  last_count integer not null default 0,
  last_event timestamptz,
  foreign key(owner,account) references pluggy.account_links(owner,account) on delete cascade
);
create table pluggy.events (
  owner uuid references pluggy.connections on delete cascade,
  event_hash text not null,
  received timestamptz not null default now(),
  primary key(owner,event_hash)
);
alter table pluggy.automation enable row level security;
alter table pluggy.events enable row level security;
revoke all on pluggy.automation,pluggy.events from public,anon,authenticated;

-- A background check must not replace an open preview or change the opening balance.
create function pluggy.apply_automatic(u uuid, item text, target text, rev bigint, report jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  initial bigint; balance_now bigint; incoming bigint; batch jsonb; result jsonb; choices jsonb;
  r jsonb; label text; kind_name text;
begin
  perform 1 from pluggy.account_links where owner=u and account=target for update;
  perform 1 from financas.profiles where owner=u and revision=rev for update;
  if not found then return '{"code":"retry"}'; end if;
  if exists(select from pluggy.statement_checks where owner=u and created_at>now()-interval '10 minutes')
    then return '{"code":"retry"}'; end if;
  select opening into initial from financas.accounts where owner=u and id=target and synced and not archived;
  if not found or exists(select from financas.links where owner=u and account=target)
    or not exists(select from pluggy.movements where owner=u and account=target)
    then return '{"code":"review"}'; end if;
  if exists(select from pluggy.movements m where m.owner=u and m.account=target
    and m.booked between (report->>'from')::date and (report->>'to')::date
    and not exists(select from jsonb_array_elements(report->'rows') t where t->>'key'=m.external_hash))
    then return '{"code":"review"}'; end if;
  result:=pluggy.statement_run(u,item,target,rev,'preview',report,null);
  if result->>'code' is distinct from 'statement' then return '{"code":"review"}'; end if;
  batch:=result->'packet';
  delete from pluggy.statement_checks where owner=u;
  select initial+coalesce(sum((case when destination=target or kind='Receita' then 1 else -1 end) *
    case when jsonb_array_length(payments)>0 then
      coalesce((select sum((p->>'cash')::bigint) from jsonb_array_elements(payments) p),0)
    when pending then 0 else cents end),0) into balance_now
    from financas.entries where owner=u and (account=target or destination=target);
  select coalesce(sum((t->>'cents')::bigint),0) into incoming from jsonb_array_elements(batch->'rows') t;
  if balance_now + incoming is distinct from (report->>'balance')::bigint
    then return '{"code":"review"}'; end if;
  if jsonb_array_length(batch->'rows')=0 then return '{"code":"current"}'; end if;
  choices:=jsonb_build_object('opening',initial);
  for r in select value from jsonb_array_elements(batch->'rows') loop
    if (r->>'own')::boolean or exists(select from financas.entries e where e.owner=u
      and (e.account=target or e.destination=target) and e.booked=(r->>'day')::date
      and e.cents=abs((r->>'cents')::bigint))
      then return '{"code":"review"}'; end if;
    kind_name:=case when (r->>'cents')::bigint>0 then 'Receita' else 'Despesa' end;
    select c.name into label from financas.categories c where c.owner=u and not c.archived
      and c.kind=kind_name and length(trim(c.keyword))>0
      and strpos(lower(concat_ws(' ',r->>'title',r->>'merchant')),lower(trim(c.keyword)))>0
      order by length(c.keyword) desc,c.name limit 1;
    if label is null and not (r->>'generic')::boolean then
      select e.category into label from financas.entries e join financas.categories c
        on c.owner=e.owner and c.name=e.category and not c.archived
        where e.owner=u and e.account=target and e.id like 'of:%' and e.kind=kind_name
          and lower(e.title)=lower(r->>'title') and e.category<>'Outros'
        order by e.booked desc,e.id desc limit 1;
    end if;
    label:=coalesce(label,r->>'suggested','Outros');
    if label='Fatura de cartão' or exists(select from financas.categories c where c.owner=u
      and lower(c.name)=lower(label) and (c.archived or c.name<>label or (label<>'Outros' and c.kind<>kind_name)))
      then return '{"code":"review"}'; end if;
    choices:=choices || jsonb_build_object(r->>'key',jsonb_build_object('category',label));
  end loop;
  insert into pluggy.statement_checks(owner,token,proof)
    values(u,(batch->>'token')::uuid,sha256(convert_to(batch::text,'UTF8')));
  return pluggy.statement_run(u,item,target,rev,'commit',batch,choices);
end $$;
revoke all on function pluggy.apply_automatic(uuid,text,text,bigint,jsonb) from public,anon,authenticated;

create function pluggy.control(u uuid,item text,op text,args jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  a pluggy.automation%rowtype; result jsonb; rev bigint;
begin
  if not exists(select from pluggy.connections where owner=u and item_hash=item)
    then return '{"code":"binding"}'; end if;
  if op='enable' then
    if not exists(select from pluggy.account_links l join financas.accounts f on f.owner=l.owner and f.id=l.account
      where l.owner=u and l.account=args->>'account' and f.synced and not f.archived
      and exists(select from pluggy.movements where owner=u and account=l.account)
      and not exists(select from financas.links where owner=u and account=l.account))
      then return '{"code":"ineligible"}'; end if;
    insert into pluggy.automation(owner,account,enabled,destination) values(u,args->>'account',true,args->>'url')
      on conflict(owner) do update set enabled=true,due=now(),ticket=null,claimed=false
      where not pluggy.automation.enabled and pluggy.automation.account=excluded.account;
  elsif op='pause' then
    update pluggy.automation set enabled=false,ticket=null,claimed=false where owner=u;
  end if;
  select * into a from pluggy.automation where owner=u for update;
  if op in ('status','enable','pause') then
    return jsonb_build_object('code','automation','enabled',coalesce(a.enabled,false),
      'account',a.account,'lastRun',a.last_run,'result',a.last_result,'count',a.last_count,
      'event',a.last_event,'next',case when a.enabled then a.due end);
  end if;
  if op='event' then
    if a.enabled and args->>'id' ~ '^[0-9a-f]{64}$' then
      insert into pluggy.events(owner,event_hash) values(u,args->>'id') on conflict do nothing;
      if found then
        update pluggy.automation set last_event=now(),due=least(due,now()) where owner=u;
        delete from pluggy.events where owner=u and received<now()-interval '7 days';
      end if;
    end if;
    return '{"code":"received"}';
  end if;
  if not coalesce(a.enabled,false) or a.ticket is null or a.ticket::text is distinct from args->>'ticket'
    or a.dispatched < now()-interval '3 minutes' then return '{"code":"denied"}'; end if;
  if op='claim' and not a.claimed then
    update pluggy.automation set claimed=true where owner=u;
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
      else now()+interval '6 hours' end where owner=u;
  return result;
end $$;
create function public.pluggy_auto(p_owner uuid,p_item text,p_op text,p_args jsonb)
returns jsonb language sql security invoker set search_path='' as $$
  select pluggy.control(p_owner,p_item,p_op,p_args);
$$;
revoke all on function pluggy.control(uuid,text,text,jsonb),public.pluggy_auto(uuid,text,text,jsonb)
  from public,anon,authenticated;
grant execute on function pluggy.control(uuid,text,text,jsonb),public.pluggy_auto(uuid,text,text,jsonb) to service_role;
