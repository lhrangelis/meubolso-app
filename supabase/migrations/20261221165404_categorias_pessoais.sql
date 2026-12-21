begin;

create table financas.categories (
  owner uuid not null default auth.uid() references financas.profiles(owner) on delete cascade,
  name text not null check (name = trim(name) and length(name) between 1 and 28 and lower(name) <> 'todas'),
  builtin boolean not null default false,
  primary key (owner, name)
);
create unique index categories_owner_normalized on financas.categories(owner, lower(name));
alter table financas.categories enable row level security;
create policy categories_by_owner on financas.categories for all to authenticated
 using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
grant select, insert, update on financas.categories to authenticated;

create function financas.seed_categories(user_id uuid) returns void
language sql security invoker set search_path='' as $$
  insert into financas.categories(owner,name,builtin)
  select user_id, value, true from unnest(array['Alimentação','Transporte','Compras','Moradia','Lazer','Outros']) value;
$$;
create function financas.seed_profile() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 perform financas.seed_categories(new.owner);
 return new;
end $$;
revoke execute on function financas.seed_categories(uuid), financas.seed_profile() from public, anon;
grant execute on function financas.seed_categories(uuid), financas.seed_profile() to authenticated;
create trigger seed_categories after insert on financas.profiles
 for each row execute function financas.seed_profile();
select financas.seed_categories(owner) from financas.profiles;

alter table financas.entries drop constraint entries_category_check,
 add constraint entries_category_fk foreign key(owner,category) references financas.categories(owner,name) on update cascade;
alter table financas.budgets drop constraint budgets_category_check,
 add constraint budgets_category_fk foreign key(owner,category) references financas.categories(owner,name) on update cascade;
create index entries_owner_category on financas.entries(owner,category);
create index budgets_owner_category on financas.budgets(owner,category);
create index entries_owner_account on financas.entries(owner,account);
create index entries_owner_destination on financas.entries(owner,destination);

create function public.financas_snapshot() returns jsonb
language sql stable security invoker set search_path='' as $$
 select public.financas_read() || jsonb_build_object('custom',
 coalesce((select jsonb_agg(name order by name) from financas.categories where not builtin),'[]'::jsonb))
$$;
create function public.financas_category(expected bigint, previous_name text, new_name text)
returns bigint language plpgsql security invoker set search_path='' as $$
declare new_revision bigint;
begin
 update financas.profiles set revision=revision+1 where owner=auth.uid() and revision=expected returning revision into new_revision;
 if not found then raise exception 'revision_conflict'; end if;
 if previous_name is null then
   insert into financas.categories(name) values(new_name);
 else
   update financas.categories set name=new_name where owner=auth.uid() and name=previous_name and not builtin;
   if not found then raise exception 'invalid_category'; end if;
 end if;
 return new_revision;
end $$;
revoke all on function public.financas_snapshot(), public.financas_category(bigint,text,text) from public, anon;
grant execute on function public.financas_snapshot(), public.financas_category(bigint,text,text) to authenticated;
commit;
