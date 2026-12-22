begin;
alter table financas.categories add column kind text not null default 'Despesa' check(kind in ('Despesa','Receita')),
 add column parent text, add column keyword text, add column icon text, add column tint text,
 add column archived boolean not null default false,
 add foreign key(owner,parent) references financas.categories(owner,name) on update cascade;
grant delete on financas.categories to authenticated;
create table financas.cards (
 owner uuid not null default auth.uid(), id text not null, account text not null,
 name text not null check(length(trim(name)) between 1 and 60), brand text not null,
 ceiling bigint not null check(ceiling between 1 and 9999999999),
 closing int not null check(closing between 1 and 31), due int not null check(due between 1 and 31),
 primary key(owner,id),unique(owner,name),foreign key(owner,account) references financas.accounts on delete cascade
);
alter table financas.cards enable row level security;
create policy own_cards on financas.cards for all to authenticated using(owner=(select auth.uid())) with check(owner=(select auth.uid()));
grant select,insert on financas.cards to authenticated;
alter table financas.entries add column pending boolean not null default false, add column series text,add column part text,
 add column card text,add column bill date,add column closed boolean not null default false,add column paid date,
 add foreign key(owner,card) references financas.cards,add check((card is null)=(bill is null));
create index entries_bill on financas.entries(owner,card,bill);
create or replace function public.financas_snapshot() returns jsonb language sql stable security invoker set search_path='' as $$
 select public.financas_read() || jsonb_build_object(
 'cards',coalesce((select jsonb_agg(to_jsonb(k)-'owner') from financas.cards k),'[]'),
 'custom',coalesce(jsonb_agg(name order by name) filter(where not builtin),'[]'),
 'tags',coalesce(jsonb_agg(to_jsonb(c)-'owner' order by name),'[]'))
 from financas.categories c where owner=auth.uid()
$$;
alter table financas.goals add column deadline date,add column account text,
 add foreign key(owner,account) references financas.accounts,
 add column outcome text check(outcome in ('Concluída','Cancelada')),
 add column history jsonb not null default '[]';
alter table financas.accounts
 add column institution text not null default 'Outra',
 add column modality text not null default 'Corrente',
 add column icon text, add column tint text,
 add column archived boolean not null default false,
 add column synced boolean not null default false,
 add column history jsonb not null default '[]' check(jsonb_typeof(history)='array');

create or replace function public.financas_write(expected bigint, resource text, payload jsonb, removing boolean default false)
returns bigint language plpgsql security invoker set search_path='' as $$
declare new_revision bigint; item jsonb; prior bigint;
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
 if resource='cards' then
   insert into financas.cards(id,name,brand,account,ceiling,closing,due)
    values(payload->>'id',payload->>'name',payload->>'brand',payload->>'account',(payload->>'ceiling')::bigint,(payload->>'closing')::int,(payload->>'due')::int);
 elsif resource='invoice' then
   if payload->>'action'='pay' and payload->>'date' is null then raise exception 'missing_date'; end if;
   update financas.entries set closed=payload->>'action'<>'open',pending=payload->>'action'<>'pay',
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
       and k.ceiling >= (select sum(cents) from financas.entries where owner=k.owner and card=k.id and pending)))
   then raise exception 'invalid_card'; end if;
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

create function public.financas_months(start_day date,end_day date,source_id text default null)
returns jsonb language sql stable security invoker set search_path='' as $$
 with monthly as (
   select (extract(year from booked)::int*12+extract(month from booked)::int-1) as month,
    coalesce(sum(cents) filter(where kind='Receita'),0) income,
    coalesce(sum(cents) filter(where kind='Despesa'),0) spent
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
commit;