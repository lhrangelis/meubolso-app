create table pluggy.category_rules (
  owner uuid not null,
  account text not null,
  kind text not null check(kind in ('Receita','Despesa')),
  term text not null check(length(term) between 3 and 60),
  category text not null,
  primary key(owner,account,kind,term),
  foreign key(owner,account) references pluggy.account_links(owner,account) on delete cascade,
  foreign key(owner,category) references financas.categories(owner,name) on update cascade on delete cascade
);
create index category_rules_category on pluggy.category_rules(owner,category);
alter table pluggy.category_rules enable row level security;
revoke all on pluggy.category_rules from public,anon,authenticated;

create function pluggy.words(s text) returns text language sql immutable set search_path='' as $$
  select trim(regexp_replace(translate(lower(coalesce(s,'')),
    'áàâãäéèêëíìîïóòôõöúùûüçñ','aaaaaeeeeiiiiooooouuuucn'),'[^a-z0-9]+',' ','g'));
$$;

create function pluggy.rule_match(u uuid,target text,r jsonb) returns jsonb
language sql stable security invoker set search_path='' as $$
  select jsonb_build_object('category',b.category,'term',b.term)
  from pluggy.category_rules b join financas.categories c
    on c.owner=b.owner and c.name=b.category and c.kind=b.kind and not c.archived
  where b.owner=u and b.account=target
    and b.kind=case when (r->>'cents')::bigint>0 then 'Receita' else 'Despesa' end
    and (strpos(' '||pluggy.words(r->>'title')||' ',' '||b.term||' ')>0
      or strpos(' '||pluggy.words(r->>'merchant')||' ',' '||b.term||' ')>0)
  order by length(b.term) desc,b.term limit 1;
$$;

create function pluggy.put_rule(u uuid,target text,direction text,phrase text,label text,replace_existing boolean)
returns text language plpgsql security invoker set search_path='' as $$
declare pattern text:=pluggy.words(phrase);
begin
  if length(pattern) not between 3 and 60 or pattern !~ '[a-z]'
    or pattern ~ '^(pix|transferencia|pagamento|compra|deposito|movimento bancario|ted|doc|cartao|debito|credito)( enviado| recebido| via pix)?$'
    or label='Outros' or not exists(select from financas.categories where owner=u and name=label
      and not archived and kind=direction) then return 'invalid_rule'; end if;
  if not replace_existing and exists(select from pluggy.category_rules b where b.owner=u and b.account=target
    and b.kind=direction and b.term=pattern and b.category<>label) then return 'rule_exists'; end if;
  insert into pluggy.category_rules(owner,account,kind,term,category)
    values(u,target,direction,pattern,label)
    on conflict(owner,account,kind,term) do update set category=excluded.category;
  return 'saved';
end $$;

create function pluggy.rules(u uuid,item text,op text,args jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  target text:=args->>'account'; direction text:=args->>'kind'; label text:=args->>'category';
  pattern text:=pluggy.words(args->>'term'); outcome text; entry_id text:=args->>'entry';
begin
  if not exists(select from pluggy.connections where owner=u and item_hash=item) then return '{"code":"binding"}'; end if;
  if op='rules' then
    return jsonb_build_object('code','rules','rules',coalesce((select jsonb_agg(to_jsonb(b)-'owner' order by b.term,b.kind)
      from pluggy.category_rules b where b.owner=u),'[]'));
  end if;
  perform 1 from pluggy.account_links where owner=u and account=target for update;
  if not found then return '{"code":"binding"}'; end if;
  perform 1 from financas.profiles where owner=u and revision=(args->>'revision')::bigint for update;
  if not found then return '{"code":"conflict"}'; end if;
  if op='delete_rule' then
    delete from pluggy.category_rules where owner=u and account=target and kind=direction and term=pattern;
    if not found then return '{"code":"conflict"}'; end if;
  elsif op in ('save_rule','correct') then
    if not exists(select from financas.accounts where owner=u and id=target and synced and not archived)
      or exists(select from financas.links where owner=u and account=target) then return '{"code":"ineligible"}'; end if;
    if op='correct' then
      if not exists(select from pluggy.movements m join financas.entries e on e.owner=m.owner and e.id=m.entry
        where m.owner=u and m.account=target and m.entry=entry_id and e.account=target and e.kind=direction
          and not exists(select from financas.transfer_pairs where owner=u and entry_id in (outgoing,incoming)))
        or length(trim(coalesce(args->>'title',''))) not between 1 and 60
        or jsonb_typeof(args->'labels') is distinct from 'array'
        then return '{"code":"invalid_rule"}'; end if;
    end if;
    outcome:=pluggy.put_rule(u,target,direction,pattern,label,op='save_rule' and coalesce(args->>'replace','')='true');
    if outcome<>'saved' then return jsonb_build_object('code',outcome); end if;
    if op='correct' then
      update financas.entries set title=trim(args->>'title'),category=label where owner=u and id=entry_id;
      delete from financas.transaction_tags where owner=u and entry=entry_id;
      insert into financas.transaction_tags(owner,entry,tag)
        select distinct u,entry_id,value from jsonb_array_elements_text(args->'labels');
    end if;
  else return '{"code":"invalid"}';
  end if;
  update financas.profiles set revision=revision+1 where owner=u;
  return '{"code":"saved"}';
end $$;

create function public.pluggy_rules(p_owner uuid,p_item text,p_op text,p_args jsonb)
returns jsonb language sql security invoker set search_path='' as $$
  select pluggy.rules(p_owner,p_item,p_op,p_args);
$$;

-- Add the matching rule before the preview is signed. Save opt-in rules only after a valid import.
create function pluggy.review_rules(u uuid,item text,target text,rev bigint,op text,packet jsonb,choices jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; row_data jsonb; decision jsonb; outcome text;
begin
  if op='preview' then
    packet:=jsonb_set(packet,'{rows}',coalesce((select jsonb_agg(
      (r-'rule') || jsonb_strip_nulls(jsonb_build_object('rule',pluggy.rule_match(u,target,r))))
      from jsonb_array_elements(packet->'rows') r),'[]'));
  end if;
  result:=pluggy.statement_run(u,item,target,rev,op,packet,choices);
  if op='commit' and result->>'code'='imported' then
    for row_data in select value from jsonb_array_elements(packet->'rows') loop
      decision:=choices->(row_data->>'key');
      if decision ? 'remember' and decision->>'skip' is distinct from 'true' then
        outcome:=pluggy.put_rule(u,target,case when (row_data->>'cents')::bigint>0 then 'Receita' else 'Despesa' end,
          decision->>'remember',decision->>'category',false);
        if outcome<>'saved' then raise exception using errcode='P0590',message=outcome; end if;
      end if;
    end loop;
  end if;
  return result;
exception when sqlstate 'P0590' then return jsonb_build_object('code',sqlerrm);
end $$;

create or replace function public.pluggy_statement(p_owner uuid,p_item text,p_account text,p_revision bigint,
  p_mode text,p_packet jsonb,p_choices jsonb) returns jsonb
language sql security invoker set search_path='' as $$
  select pluggy.review_rules(p_owner,p_item,p_account,p_revision,p_mode,p_packet,p_choices);
$$;
revoke all on function pluggy.words(text),pluggy.rule_match(uuid,text,jsonb),pluggy.put_rule(uuid,text,text,text,text,boolean),
  pluggy.rules(uuid,text,text,jsonb),public.pluggy_rules(uuid,text,text,jsonb),
  pluggy.review_rules(uuid,text,text,bigint,text,jsonb,jsonb) from public,anon,authenticated;
grant execute on function pluggy.rules(uuid,text,text,jsonb),public.pluggy_rules(uuid,text,text,jsonb),
  pluggy.review_rules(uuid,text,text,bigint,text,jsonb,jsonb) to service_role;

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
    if (r->>'own')::boolean or r->>'suggested'='Fatura de cartão' or exists(select from financas.entries e where e.owner=u
      and (e.account=target or e.destination=target) and e.booked=(r->>'day')::date
      and e.cents=abs((r->>'cents')::bigint))
      then return '{"code":"review"}'; end if;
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
