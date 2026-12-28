alter table pluggy.automation add column review_reason text;

create function pluggy.needs_review(u uuid, target text, reason text) returns jsonb
language plpgsql security invoker set search_path='' as $$
begin
  update pluggy.automation set review_reason=reason where owner=u and account=target;
  return '{"code":"review"}';
end $$;
revoke all on function pluggy.needs_review(uuid,text,text) from public,anon,authenticated;

create or replace function pluggy.apply_automatic(u uuid, item text, target text, rev bigint, report jsonb)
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
  update pluggy.automation set review_reason=null where owner=u and account=target and review_reason is not null;
  select opening into initial from financas.accounts where owner=u and id=target and synced and not archived;
  if not found or exists(select from financas.links where owner=u and account=target)
    or not exists(select from pluggy.movements where owner=u and account=target)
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
  if balance_now + incoming is distinct from (report->>'balance')::bigint
    then return pluggy.needs_review(u,target,'balance'); end if;
  if jsonb_array_length(batch->'rows')=0 then return '{"code":"current"}'; end if;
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
  return pluggy.statement_run(u,item,target,rev,'commit',batch,choices);
end $$;

create or replace function pluggy.dispatch() returns void
language plpgsql security invoker set search_path='' as $$
declare j record;
begin
  for j in
    -- Serialize jobs per ledger to avoid competing revisions and the shared API cooldown.
    with ready as (
      select distinct on (j1.owner) j1.owner,j1.account from pluggy.automation j1
      where j1.enabled and j1.due<=now()
        and not exists(select from pluggy.checks c where c.owner=j1.owner
          and c.attempted_at>now()-interval '1 minute')
        and not exists(select from pluggy.automation running where running.owner=j1.owner
          and running.ticket is not null and running.dispatched>=now()-interval '3 minutes')
      order by j1.owner,j1.due,j1.account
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

-- Only enabled accounts waiting for review are retried after the upgrade.
update pluggy.automation set due=now() where enabled and ticket is null and last_result='review';
select cron.alter_job(jobid, schedule := '* * * * *')
  from cron.job where jobname='meubolso-pluggy';
