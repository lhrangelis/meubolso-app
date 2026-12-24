begin;
create table financas.tags(
 owner uuid not null default auth.uid() references financas.profiles on delete cascade,
 id text not null check(length(id) between 1 and 64),name text not null check(length(trim(name)) between 1 and 32),
 primary key(owner,id));
create unique index tags_name on financas.tags(owner,lower(trim(name)));
create table financas.transaction_tags(
 owner uuid not null default auth.uid(),entry text not null,tag text not null,
 primary key(owner,entry,tag),
 foreign key(owner,entry) references financas.entries on delete cascade,
 foreign key(owner,tag) references financas.tags on delete cascade);
create index tag_links on financas.transaction_tags(owner,tag);
create table financas.receipts(
 owner uuid not null default auth.uid() references financas.profiles on delete cascade,
 token uuid not null,revision bigint not null,primary key(owner,token));
do $$
declare t text;
begin
 foreach t in array array['tags','transaction_tags','receipts'] loop
 execute format('alter table financas.%I enable row level security',t);
 execute format('create policy owner_only on financas.%I for all to authenticated using(owner=(select auth.uid())) with check(owner=(select auth.uid()))',t);
 execute format('grant select,insert on financas.%I to authenticated',t);
 end loop;
end $$;
grant update,delete on financas.tags to authenticated;
grant delete on financas.transaction_tags to authenticated;
alter table financas.entries add column payments jsonb not null default '[]',
 add column applied bigint not null default 0, add column rebate bigint not null default 0,
 add check(applied>=0 and rebate>=0 and applied+rebate<=cents);
create or replace function public.financas_snapshot() returns jsonb language sql stable security invoker set search_path='' as $$
 select public.financas_read() || jsonb_build_object(
 'labels',coalesce((select jsonb_agg(to_jsonb(t)-'owner' order by name) from financas.tags t),'[]'),
 'links',coalesce((select jsonb_object_agg(entry,ids) from
 (select entry,jsonb_agg(tag) ids from financas.transaction_tags group by entry) l),'{}'),
 'cards',coalesce((select jsonb_agg(to_jsonb(k)-'owner') from financas.cards k),'[]'),
 'custom',coalesce(jsonb_agg(name order by name) filter(where not builtin),'[]'),
 'tags',coalesce(jsonb_agg(to_jsonb(c)-'owner' order by name),'[]'))
 from financas.categories c where owner=auth.uid()
$$;

create or replace function public.financas_write(expected bigint, resource text, payload jsonb, removing boolean default false)
returns bigint language plpgsql security invoker set search_path='' as $$
declare new_revision bigint; item jsonb; prior bigint; cash bigint; credit bigint;
begin
 if resource='batch' then
   new_revision:=expected;
   for item in select value from jsonb_array_elements(payload) loop
     if item->>'resource' not in ('entries','budgets') then raise exception 'invalid_batch'; end if;
     new_revision:=public.financas_write(new_revision,item->>'resource',item->'row',false);
   end loop;
   return new_revision;
 end if;
 insert into financas.profiles(owner) values(auth.uid()) on conflict do nothing;
 update financas.profiles set revision=revision+1 where owner=auth.uid() and revision=expected returning revision into new_revision;
 if not found then raise exception 'revision_conflict'; end if;
 if resource='labels' then
   if removing then
     delete from financas.tags where owner=auth.uid() and id=payload->>'id';
   else
     insert into financas.tags(id,name) values(payload->>'id',payload->>'name')
     on conflict(owner,id) do update set name=excluded.name;
   end if;
 elsif resource='settle' then
   for item in select value from jsonb_array_elements(payload->'items') loop
     cash:=(item->>'cash')::bigint;
     credit:=(item->>'credit')::bigint;
     if cash<0 or credit<0 or cash+credit<=0 or item->>'day' is null then raise exception 'invalid_amount'; end if;
     update financas.entries set
       applied=applied+cash,rebate=rebate+credit,payments=payments||jsonb_build_array(item-'id'),
       pending=applied+rebate+cash+credit<cents,
       paid=case when applied+rebate+cash+credit=cents then (item->>'day')::date end
     where owner=auth.uid() and id=item->>'id' and card=payload->>'card' and pending and applied+rebate+cash+credit<=cents;
     if not found then raise exception 'invalid_settlement'; end if;
   end loop;
 elsif resource='entries' and exists(select 1 from financas.entries where owner=auth.uid() and id=payload->>'id' and payments<>'[]') then
   raise exception 'protected_entry';
 elsif resource='cards' then
   insert into financas.cards(id,name,brand,account,ceiling,closing,due)
    values(payload->>'id',payload->>'name',payload->>'brand',payload->>'account',(payload->>'ceiling')::bigint,(payload->>'closing')::int,(payload->>'due')::int);
 elsif resource='invoice' then
   if payload->>'action'='open' and exists(select 1 from financas.entries where owner=auth.uid() and card=payload->>'card' and bill=(payload->>'bill')::date and payments<>'[]') then raise exception 'protected_invoice';end if;
   if payload->>'action'='pay' and payload->>'date' is null then raise exception 'missing_date'; end if;
   update financas.entries set closed=payload->>'action'<>'open',pending=payload->>'action'<>'pay',
     payments=case when payload->>'action'='pay' and payments<>'[]' then payments||jsonb_build_array(jsonb_build_object('day',payload->>'date','cash',cents-applied-rebate,'credit',0)) else payments end,
     applied=case when payload->>'action'='pay' and payments<>'[]' then cents-rebate else applied end,
     paid=case when payload->>'action'='pay' then (payload->>'date')::date end
   where owner=auth.uid() and card=payload->>'card' and bill=(payload->>'bill')::date and pending
     and (payload->>'action'='close' or (closed and payload->>'action' in ('open','pay')));
   if not found then raise exception 'invalid_invoice'; end if;
 elsif resource='tags' then
   if removing then
     delete from financas.categories where owner=auth.uid() and name=payload->>'name' and not builtin;
     if not found then raise exception 'invalid_category'; end if;
   else
     if payload->>'parent' is not null and (
       not exists(select 1 from financas.categories where owner=auth.uid() and name=payload->>'parent' and parent is null and kind=payload->>'kind' and name<>payload->>'name')
       or exists(select 1 from financas.categories where owner=auth.uid() and parent=payload->>'previous'))
       then raise exception 'invalid_parent'; end if;
     if payload->>'previous' is null then
       insert into financas.categories(name,kind) values(payload->>'name',payload->>'kind');
     end if;
     update financas.categories set name=payload->>'name',parent=payload->>'parent',keyword=payload->>'keyword',
       icon=payload->>'icon',tint=payload->>'tint',archived=coalesce((payload->>'archived')::boolean,false)
       where owner=auth.uid() and name=coalesce(payload->>'previous',payload->>'name') and kind=payload->>'kind'
       and (name<>'Outros' or not coalesce((payload->>'archived')::boolean,false))
       and (not builtin or name=payload->>'name');
     if not found then raise exception 'invalid_category'; end if;
   end if;
 elsif resource='entries' and exists(select 1 from financas.entries where owner=auth.uid() and id=payload->>'id' and closed) then
   raise exception 'closed_invoice';
 elsif removing then
   if resource='entries' then
     delete from financas.entries where owner=auth.uid() and id=payload->>'id';
   elsif resource='budgets' then
     delete from financas.budgets where owner=auth.uid() and month=(payload->>'month')::integer and category=payload->>'category';
   elsif resource='accounts' then
     if (select count(*) from financas.accounts where owner=auth.uid())<2 then raise exception 'last_account'; end if;
     if exists(select 1 from financas.cards where owner=auth.uid() and account=payload->>'id') then raise exception 'linked_account'; end if;
     delete from financas.accounts where owner=auth.uid() and id=payload->>'id' and opening=0;
   else raise exception 'invalid_resource';
   end if;
   if not found then raise exception 'missing_record'; end if;
 elsif resource='accounts' then
   if exists (select 1 from financas.entries where owner=auth.uid()
     and (account=payload->>'id' or destination=payload->>'id') and booked<(payload->>'opened')::date)
     then raise exception 'before_opening'; end if;
   insert into financas.accounts(id,name,opening,opened)
   values(payload->>'id',payload->>'name',(payload->>'opening')::bigint,(payload->>'opened')::date)
   on conflict(owner,id) do update set name=excluded.name,opening=excluded.opening,
     opened=coalesce(excluded.opened,financas.accounts.opened);
 update financas.accounts set institution=coalesce(payload->>'institution',institution),
     modality=coalesce(payload->>'modality',modality), icon=coalesce(payload->>'icon',icon),
     tint=coalesce(payload->>'tint',tint), archived=coalesce((payload->>'archived')::boolean,archived)
     where owner=auth.uid() and id=payload->>'id';
 elsif resource='entries' then
   if exists(select 1 from financas.accounts a where a.owner=auth.uid() and archived
     and a.id in (payload->>'account',payload->>'destination')
     and not exists(select 1 from financas.entries e where e.owner=a.owner and e.id=payload->>'id' and a.id in(e.account,e.destination)))
     then raise exception 'archived_account'; end if;
   if exists (select 1 from financas.accounts where owner=auth.uid()
     and id in (payload->>'account',payload->>'destination') and opened>(payload->>'booked')::date)
     then raise exception 'before_opening'; end if;
   if exists(select 1 from financas.categories c where c.owner=auth.uid() and c.name=payload->>'category' and archived
      and not exists(select 1 from financas.entries e where e.owner=c.owner and e.id=payload->>'id' and e.category=c.name))
   then raise exception 'archived_category'; end if;
   if payload->>'category'<>'Outros' and not exists(select 1 from financas.categories where owner=auth.uid() and name=payload->>'category' and kind=payload->>'kind')
     then raise exception 'wrong_kind'; end if;
   insert into financas.entries(id,title,cents,kind,category,account,destination,booked)
   values(payload->>'id',payload->>'title',(payload->>'cents')::bigint,payload->>'kind',payload->>'category',payload->>'account',payload->>'destination',(payload->>'booked')::date)
   on conflict(owner,id) do update set title=excluded.title,cents=excluded.cents,kind=excluded.kind,category=excluded.category,account=excluded.account,destination=excluded.destination,booked=excluded.booked;
   update financas.entries set pending=coalesce((payload->>'pending')::boolean,false),
     series=payload->>'series',part=payload->>'part',card=payload->>'card',bill=(payload->>'bill')::date
     where owner=auth.uid() and id=payload->>'id';
   if payload->>'card' is not null and (
     payload->>'kind'<>'Despesa' or not coalesce((payload->>'pending')::boolean,false)
     or exists(select 1 from financas.entries where owner=auth.uid() and card=payload->>'card' and bill=(payload->>'bill')::date and closed)
     or not exists(select 1 from financas.cards k where k.owner=auth.uid() and k.id=payload->>'card' and k.account=payload->>'account'
       and k.ceiling >= (select sum(cents-applied-rebate) from financas.entries where owner=k.owner and card=k.id and pending)))
   then raise exception 'invalid_card'; end if;
   if payload?'labels' then
     delete from financas.transaction_tags where owner=auth.uid() and entry=payload->>'id';
     insert into financas.transaction_tags(entry,tag) select payload->>'id',value from jsonb_array_elements_text(payload->'labels');
   end if;
 elsif resource='goals' then
   select saved into prior from financas.goals where owner=auth.uid() and id=payload->>'id';
   insert into financas.goals(id,name,target,saved,archived) values(payload->>'id',payload->>'name',(payload->>'target')::bigint,(payload->>'saved')::bigint,coalesce((payload->>'archived')::boolean,false))
   on conflict(owner,id) do update set name=excluded.name,target=excluded.target,saved=excluded.saved,archived=coalesce((payload->>'archived')::boolean,financas.goals.archived);
   update financas.goals set
    account=case when payload?'account' then payload->>'account' else account end,
    deadline=case when payload?'deadline' then (payload->>'deadline')::date else deadline end,
    outcome=case when archived then payload->>'outcome' end,
    history=case when saved=coalesce(prior,0) then history else history||jsonb_build_array(jsonb_build_object(
      'day',coalesce((payload->'history'->-1->>'day')::date,current_date),'delta',saved-coalesce(prior,0))) end
    where owner=auth.uid() and id=payload->>'id';
 elsif resource='budgets' then
   insert into financas.budgets(month,category,ceiling) values((payload->>'month')::integer,payload->>'category',(payload->>'ceiling')::bigint)
   on conflict(owner,month,category) do update set ceiling=excluded.ceiling;
 else raise exception 'invalid_resource';
 end if;
 if resource='accounts' and not exists(select 1 from financas.accounts where owner=auth.uid() and not archived)
 then raise exception 'last_account'; end if;
 return new_revision;
end $$;

create or replace function public.financas_months(start_day date,end_day date,source_id text default null)
returns jsonb language sql stable security invoker set search_path='' as $$
 with monthly as (
   select (extract(year from booked)::int*12+extract(month from booked)::int-1) as month,
    coalesce(sum(cents) filter(where kind='Receita'),0) income,
    coalesce(sum(cents-rebate) filter(where kind='Despesa'),0) spent
   from financas.entries
   where owner=auth.uid() and booked between start_day and end_day
     and (source_id is null or account=source_id) and kind<>'Transferência'
   group by 1
 )
 select jsonb_build_object('revision',(select revision from financas.profiles where owner=auth.uid()),
   'months',coalesce((select jsonb_agg(to_jsonb(m) order by month) from monthly m),'[]'))
$$;
revoke all on function public.financas_months(date,date,text) from public,anon;
grant execute on function public.financas_months(date,date,text) to authenticated;
-- O recibo e a mutação são confirmados na mesma transação.
create function public.financas_sync(expected bigint,token_id uuid,ops jsonb,owner_id uuid) returns bigint
language plpgsql security invoker set search_path='' as $$
declare result bigint; op jsonb;
begin
 if owner_id is distinct from auth.uid() then raise exception 'wrong_owner'; end if;
 perform 1 from financas.profiles where owner=auth.uid() for update;
 select revision into result from financas.receipts where owner=auth.uid() and token=token_id;
 if found then return result; end if;
 if jsonb_array_length(ops)<1 then raise exception 'empty_batch'; end if;
 result:=expected;
 for op in select value from jsonb_array_elements(ops) loop
   result:=public.financas_write(result,'entries',op->'row',coalesce((op->>'remove')::boolean,false));
 end loop;
 insert into financas.receipts(token,revision) values(token_id,result);
 return result;
end $$;
revoke all on function public.financas_sync(bigint,uuid,jsonb,uuid) from public,anon;
grant execute on function public.financas_sync(bigint,uuid,jsonb,uuid) to authenticated;
commit;