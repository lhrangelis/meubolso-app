create schema pluggy;
revoke all on schema pluggy from public, anon, authenticated;
grant usage on schema pluggy to service_role;

create table pluggy.connections (
  owner uuid primary key references auth.users(id) on delete cascade,
  item_hash text not null unique check (item_hash ~ '^[a-f0-9]{64}$'),
  verified_at timestamptz not null default now()
);
create table pluggy.checks (
  owner uuid primary key references auth.users(id) on delete cascade,
  attempted_at timestamptz not null default now()
);
alter table pluggy.connections enable row level security;
alter table pluggy.checks enable row level security;
revoke all on pluggy.connections, pluggy.checks from public, anon, authenticated;
grant select, insert, update on pluggy.connections, pluggy.checks to service_role;

-- Só o serviço verifica conexões. Sem políticas de cliente, a RLS nega acesso.
create function public.pluggy_claim(p_owner uuid) returns boolean
language sql security invoker set search_path = '' as $$
  with claimed as (
    insert into pluggy.checks (owner) values (p_owner)
    on conflict (owner) do update set attempted_at = excluded.attempted_at
      where pluggy.checks.attempted_at <= now() - interval '1 minute'
    returning owner
  ) select exists(select 1 from claimed);
$$;

create function public.pluggy_verified(p_owner uuid, p_hash text) returns boolean
language sql security invoker set search_path = '' as $$
  with verified as (
    insert into pluggy.connections (owner, item_hash) values (p_owner, p_hash)
    on conflict (owner) do update set verified_at = excluded.verified_at
      where pluggy.connections.item_hash = excluded.item_hash
    returning owner
  ) select exists(select 1 from verified);
$$;
revoke all on function public.pluggy_claim(uuid), public.pluggy_verified(uuid,text) from public, anon, authenticated;
grant execute on function public.pluggy_claim(uuid), public.pluggy_verified(uuid,text) to service_role;
