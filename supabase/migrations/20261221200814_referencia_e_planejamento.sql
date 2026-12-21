-- A referência corresponde ao começo do dia, antes dos lançamentos.
alter table financas.accounts add column opened date,
 drop constraint accounts_opening_check,
 add constraint accounts_opening_check check (opening between -9999999999 and 9999999999);
alter table financas.goals add column archived boolean not null default false;

create or replace function public.financas_write(expected bigint, resource text, payload jsonb, removing boolean default false)
returns bigint language plpgsql security invoker set search_path='' as $$
declare new_revision bigint;
begin
 insert into financas.profiles(owner) values(auth.uid()) on conflict do nothing;
 update financas.profiles set revision=revision+1 where owner=auth.uid() and revision=expected returning revision into new_revision;
 if not found then raise exception 'revision_conflict'; end if;
 if removing then
   if resource='entries' then
     delete from financas.entries where owner=auth.uid() and id=payload->>'id';
   elsif resource='budgets' then
     delete from financas.budgets where owner=auth.uid() and month=(payload->>'month')::integer and category=payload->>'category';
   elsif resource='accounts' then
     if (select count(*) from financas.accounts where owner=auth.uid())<2 then raise exception 'last_account'; end if;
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
 elsif resource='entries' then
   if exists (select 1 from financas.accounts where owner=auth.uid()
     and id in (payload->>'account',payload->>'destination') and opened>(payload->>'booked')::date)
     then raise exception 'before_opening'; end if;
   insert into financas.entries(id,title,cents,kind,category,account,destination,booked)
   values(payload->>'id',payload->>'title',(payload->>'cents')::bigint,payload->>'kind',payload->>'category',payload->>'account',payload->>'destination',(payload->>'booked')::date)
   on conflict(owner,id) do update set title=excluded.title,cents=excluded.cents,kind=excluded.kind,category=excluded.category,account=excluded.account,destination=excluded.destination,booked=excluded.booked;
 elsif resource='goals' then
   insert into financas.goals(id,name,target,saved,archived) values(payload->>'id',payload->>'name',(payload->>'target')::bigint,(payload->>'saved')::bigint,coalesce((payload->>'archived')::boolean,false))
   on conflict(owner,id) do update set name=excluded.name,target=excluded.target,saved=excluded.saved,archived=coalesce((payload->>'archived')::boolean,financas.goals.archived);
 elsif resource='budgets' then
   insert into financas.budgets(month,category,ceiling) values((payload->>'month')::integer,payload->>'category',(payload->>'ceiling')::bigint)
   on conflict(owner,month,category) do update set ceiling=excluded.ceiling;
 else raise exception 'invalid_resource';
 end if;
 return new_revision;
end $$;
