-- Keep both source entries intact. Removing an import also dissolves its pair.
create table financas.transfer_pairs (
  owner uuid not null,
  outgoing text not null,
  incoming text not null,
  primary key(owner,outgoing),
  unique(owner,incoming),
  check (outgoing<>incoming),
  foreign key(owner,outgoing) references financas.entries(owner,id) on delete cascade,
  foreign key(owner,incoming) references financas.entries(owner,id) on delete cascade
);
alter table financas.transfer_pairs enable row level security;
revoke all on financas.transfer_pairs from public,anon,authenticated;
grant select on financas.transfer_pairs to authenticated;
create policy own_transfers on financas.transfer_pairs for select to authenticated
  using (owner=(select auth.uid()));

create function pluggy.protect_pair() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if exists(select from financas.transfer_pairs where owner=old.owner and old.id in (outgoing,incoming))
    then raise exception 'paired_transfer'; end if;
  return new;
end $$;
revoke all on function pluggy.protect_pair() from public,anon,authenticated;
create trigger protect_transfer before update on financas.entries
  for each row when (old.* is distinct from new.*) execute function pluggy.protect_pair();

create function pluggy.transfer(u uuid,item text,op text,expected bigint,src text,dst text)
returns text language plpgsql security definer set search_path='' as $$
declare
  debit financas.entries%rowtype; credit financas.entries%rowtype;
begin
  if not exists(select from pluggy.connections where owner=u and item_hash=item)
    then return 'binding'; end if;
  perform 1 from financas.profiles where owner=u and revision=expected for update;
  if not found then return 'conflict'; end if;
  if op='unpair' then
    delete from financas.transfer_pairs where owner=u and outgoing=src and incoming=dst;
    if not found then return 'conflict'; end if;
  elsif op='pair' then
    select * into debit from financas.entries where owner=u and id=src and kind='Despesa' for update;
    if not found then return 'invalid'; end if;
    select * into credit from financas.entries where owner=u and id=dst and kind='Receita' for update;
    if not found or debit.account=credit.account or debit.cents<>credit.cents or debit.booked<>credit.booked
      or exists(select from financas.entries where owner=u and id in (src,dst)
        and (pending or card is not null or closed or payments<>'[]' or applied<>0 or rebate<>0
          or series is not null or part is not null or paid is not null))
      or exists(select from financas.accounts where owner=u and id in (debit.account,credit.account) and archived)
      or exists(select from financas.links where owner=u and account in (debit.account,credit.account))
      or not exists(select from pluggy.movements where owner=u and entry in (src,dst))
      then return 'invalid'; end if;
    if exists(select from financas.transfer_pairs where owner=u and (outgoing=src or incoming=dst))
      then return 'conflict'; end if;
    insert into financas.transfer_pairs(owner,outgoing,incoming) values(u,src,dst);
  else return 'invalid';
  end if;
  update financas.profiles set revision=revision+1 where owner=u;
  return 'ok';
end $$;
create function public.pluggy_transfer(p_owner uuid,p_item text,p_op text,p_revision bigint,p_src text,p_dst text)
returns text language sql security invoker set search_path='' as $$
  select pluggy.transfer(p_owner,p_item,p_op,p_revision,p_src,p_dst);
$$;
revoke all on function pluggy.transfer(uuid,text,text,bigint,text,text),
  public.pluggy_transfer(uuid,text,text,bigint,text,text) from public,anon,authenticated;
grant execute on function pluggy.transfer(uuid,text,text,bigint,text,text),
  public.pluggy_transfer(uuid,text,text,bigint,text,text) to service_role;

create or replace function public.financas_snapshot() returns jsonb language sql stable security invoker set search_path='' as $$
 select public.financas_read() || jsonb_build_object(
 'pairs',coalesce((select jsonb_object_agg(outgoing,incoming) from financas.transfer_pairs where owner=auth.uid()),'{}'),
 'labels',coalesce((select jsonb_agg(to_jsonb(t)-'owner' order by name) from financas.tags t),'[]'),
 'links',coalesce((select jsonb_object_agg(entry,ids) from
 (select entry,jsonb_agg(tag) ids from financas.transaction_tags group by entry) l),'{}'),
 'cards',coalesce((select jsonb_agg(to_jsonb(k)-'owner') from financas.cards k),'[]'),
 'custom',coalesce(jsonb_agg(name order by name) filter(where not builtin),'[]'),
 'tags',coalesce(jsonb_agg(to_jsonb(c)-'owner' order by name),'[]'))
 from financas.categories c where owner=auth.uid()
$$;

create or replace function public.financas_months(start_day date,end_day date,source_id text default null)
returns jsonb language sql stable security invoker set search_path='' as $$
 with monthly as (
   select (extract(year from booked)::int*12+extract(month from booked)::int-1) as month,
    coalesce(sum(cents) filter(where kind='Receita'),0) income,
    coalesce(sum(cents-rebate) filter(where kind='Despesa'),0) spent
   from financas.entries e
   where e.owner=auth.uid() and booked between start_day and end_day
     and (source_id is null or account=source_id) and kind<>'Transferência'
     and not exists(select from financas.transfer_pairs p where p.owner=e.owner and e.id in (p.outgoing,p.incoming))
   group by 1
 )
 select jsonb_build_object('revision',(select revision from financas.profiles where owner=auth.uid()),
   'months',coalesce((select jsonb_agg(to_jsonb(m) order by month) from monthly m),'[]'))
$$;
