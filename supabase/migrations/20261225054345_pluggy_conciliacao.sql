-- Compare only posted transactions inside this collection window. No inferred deletions.
create function pluggy.reconcile(u uuid,item text,target text,rev bigint,report jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  binding jsonb; issues jsonb; fresh int; checked int; skipped int; preview jsonb;
  start_day date:=(report->>'from')::date; end_day date:=(report->>'to')::date;
begin
  binding:=pluggy.statement_run(u,item,target,rev,'lookup',null,null);
  if not (binding ? 'hash') then return binding; end if;
  if report->>'hash' is distinct from binding->>'hash' then return '{"code":"binding"}'; end if;
  if start_day is null or end_day is null or end_day-start_day not between 0 and 89
    or jsonb_typeof(report->'rows') is distinct from 'array' then return '{"code":"transactions"}'; end if;

  with incoming as (
    select r->>'key' as ref,(r->>'day')::date as day,(r->>'cents')::bigint as cents,r->>'title' as title
    from jsonb_array_elements(report->'rows') r
  ), prior as (
    select m.external_hash as ref,m.booked,m.cents,m.entry,e.title
    from pluggy.movements m left join financas.entries e on e.owner=m.owner and e.id=m.entry
    where m.owner=u and m.account=target
  )
  select
    count(*) filter(where i.day=p.booked and i.cents=p.cents and p.entry is not null),
    count(*) filter(where i.day=p.booked and i.cents=p.cents and p.entry is null),
    count(*) filter(where p.ref is null),
    coalesce(jsonb_agg(jsonb_build_object(
      'type',case when i.ref is null then 'missing' else 'changed' end,
      'title',coalesce(p.title,i.title,'Marcado como já registrado'),
      'skipped',p.entry is null,'day',p.booked,'cents',p.cents,'bankDay',i.day,'bankCents',i.cents)
      order by p.booked desc,p.ref) filter(where p.ref is not null and
      ((i.ref is null and p.booked between start_day and end_day) or
       (i.ref is not null and (i.day<>p.booked or i.cents<>p.cents)))),'[]')
    into checked,skipped,fresh,issues
    from incoming i full join prior p on p.ref=i.ref;

  -- Do not replace an open preview or postpone the worker when there is nothing to import.
  if fresh>0 and jsonb_array_length(issues)=0 then
    preview:=pluggy.review_rules(u,item,target,rev,'preview',report,null);
    if preview->>'code' is distinct from 'statement' then return preview; end if;
  end if;
  return jsonb_build_object('code','reconciled','account',target,'revision',rev,
    'from',start_day,'to',end_day,'checked',now(),'balance',report->'balance',
    'matched',checked,'skipped',skipped,'pending',coalesce(report->'pending','0'),
    'repeated',coalesce(report->'repeated','0'),'zero',coalesce(report->'zero','0'),
    'issues',issues,'packet',preview->'packet',
    'unreviewable',case when preview is null then fresh else 0 end);
end $$;
revoke all on function pluggy.reconcile(uuid,text,text,bigint,jsonb) from public,anon,authenticated;
grant execute on function pluggy.reconcile(uuid,text,text,bigint,jsonb) to service_role;

create or replace function public.pluggy_statement(p_owner uuid,p_item text,p_account text,p_revision bigint,
  p_mode text,p_packet jsonb,p_choices jsonb) returns jsonb
language sql security invoker set search_path='' as $$
  select case when p_mode='reconcile'
    then pluggy.reconcile(p_owner,p_item,p_account,p_revision,p_packet)
    else pluggy.review_rules(p_owner,p_item,p_account,p_revision,p_mode,p_packet,p_choices) end;
$$;
