-- Aplicar em um projeto Supabase dedicado. O esquema privado não deve ser exposto pela Data API.
begin;
create schema financas;
revoke all on schema financas from public, anon;
grant usage on schema financas to authenticated;

create table financas.profiles (
 owner uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 revision bigint not null default 0 check(revision >= 0)
);
create table financas.accounts (
 owner uuid not null default auth.uid() references financas.profiles on delete cascade,
 id text not null check(length(id) between 1 and 64),
 name text not null check(length(trim(name)) between 1 and 60),
 opening bigint not null check(opening between 0 and 9999999999),
 primary key(owner,id)
);
create unique index account_names on financas.accounts(owner,lower(trim(name)));
create table financas.entries (
 owner uuid not null default auth.uid() references financas.profiles on delete cascade,
 id text not null check(length(id) between 1 and 64),
 title text not null check(length(trim(title)) between 1 and 60),
 cents bigint not null check(cents between 1 and 9999999999),
 kind text not null check(kind in ('Receita','Despesa','Transferência')),
 category text not null check(category in ('Alimentação','Transporte','Compras','Moradia','Lazer','Outros')),
 account text not null,
 destination text,
 booked date not null,
 primary key(owner,id),
 foreign key(owner,account) references financas.accounts,
 foreign key(owner,destination) references financas.accounts,
 check ((kind='Transferência')=(destination is not null) and account is distinct from destination)
);
create index entries_by_date on financas.entries(owner,booked desc);
create table financas.goals (
 owner uuid not null default auth.uid() references financas.profiles on delete cascade,
 id text not null check(length(id) between 1 and 64),
 name text not null check(length(trim(name)) between 1 and 60),
 target bigint not null check(target between 1 and 9999999999),
 saved bigint not null check(saved between 0 and 9999999999),
 primary key(owner,id)
);
create table financas.budgets (
 owner uuid not null default auth.uid() references financas.profiles on delete cascade,
 month integer not null check(month between 0 and 119999),
 category text not null check(category in ('Alimentação','Transporte','Compras','Moradia','Lazer','Outros')),
 ceiling bigint not null check(ceiling between 1 and 9999999999),
 primary key(owner,month,category)
);
do $$
declare t text;
begin
 foreach t in array array['profiles','accounts','entries','goals','budgets'] loop
 execute format('alter table financas.%I enable row level security',t);
 execute format('create policy owner_only on financas.%I for all to authenticated using (owner=(select auth.uid())) with check (owner=(select auth.uid()))',t);
 execute format('grant select,insert,update,delete on financas.%I to authenticated',t);
 end loop;
end $$;

create function public.financas_read() returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
 'revision',coalesce((select revision from financas.profiles),0),
 'accounts',coalesce((select jsonb_agg(to_jsonb(a)-'owner' order by a.id) from financas.accounts a),'[]'),
 'entries',coalesce((select jsonb_agg(to_jsonb(e)-'owner' order by booked desc,id desc) from financas.entries e),'[]'),
 'goals',coalesce((select jsonb_agg(to_jsonb(g)-'owner' order by id) from financas.goals g),'[]'),
 'budgets',coalesce((select jsonb_agg(to_jsonb(b)-'owner' order by month,category) from financas.budgets b),'[]'));
$$;

-- Uma operação por envio. O controle de versão também cobre edições em aparelhos diferentes.
create function public.financas_write(expected bigint, resource text, payload jsonb, removing boolean default false)
returns bigint language plpgsql security invoker set search_path='' as $$
declare new_revision bigint;
begin
 insert into financas.profiles(owner) values(auth.uid()) on conflict do nothing;
 update financas.profiles set revision=revision+1 where owner=auth.uid() and revision=expected returning revision into new_revision;
 if not found then raise exception 'revision_conflict'; end if;
 if removing then
   if resource<>'entries' then raise exception 'invalid_resource'; end if;
   delete from financas.entries where owner=auth.uid() and id=payload->>'id';
   if not found then raise exception 'missing_entry'; end if;
 elsif resource='accounts' then
   insert into financas.accounts(id,name,opening) values(payload->>'id',payload->>'name',(payload->>'opening')::bigint)
   on conflict(owner,id) do update set name=excluded.name,opening=excluded.opening;
 elsif resource='entries' then
   insert into financas.entries(id,title,cents,kind,category,account,destination,booked)
   values(payload->>'id',payload->>'title',(payload->>'cents')::bigint,payload->>'kind',payload->>'category',payload->>'account',payload->>'destination',(payload->>'booked')::date)
   on conflict(owner,id) do update set title=excluded.title,cents=excluded.cents,kind=excluded.kind,category=excluded.category,account=excluded.account,destination=excluded.destination,booked=excluded.booked;
 elsif resource='goals' then
   insert into financas.goals(id,name,target,saved) values(payload->>'id',payload->>'name',(payload->>'target')::bigint,(payload->>'saved')::bigint)
   on conflict(owner,id) do update set name=excluded.name,target=excluded.target,saved=excluded.saved;
 elsif resource='budgets' then
   insert into financas.budgets(month,category,ceiling) values((payload->>'month')::integer,payload->>'category',(payload->>'ceiling')::bigint)
   on conflict(owner,month,category) do update set ceiling=excluded.ceiling;
 else raise exception 'invalid_resource';
 end if;
 return new_revision;
end $$;
revoke all on function public.financas_read(), public.financas_write(bigint,text,jsonb,boolean) from public,anon;
grant execute on function public.financas_read(), public.financas_write(bigint,text,jsonb,boolean) to authenticated;
commit;
