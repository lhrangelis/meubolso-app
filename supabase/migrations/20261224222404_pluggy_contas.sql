create table pluggy.account_links (
  owner uuid not null references pluggy.connections(owner) on delete cascade,
  external_hash text not null check (external_hash ~ '^[a-f0-9]{64}$'),
  account text not null,
  linked_at timestamptz not null default now(),
  primary key(owner, external_hash),
  unique(owner, account),
  foreign key(owner, account) references financas.accounts(owner,id) on delete cascade
);
create table pluggy.previews (
  owner uuid not null references pluggy.connections(owner) on delete cascade,
  token uuid not null default gen_random_uuid(),
  external_hash text not null check (external_hash ~ '^[a-f0-9]{64}$'),
  proof bytea not null,
  created_at timestamptz not null default now(),
  primary key(owner, token),
  unique(owner, external_hash)
);
alter table pluggy.account_links enable row level security;
alter table pluggy.previews enable row level security;
revoke all on pluggy.account_links, pluggy.previews from public, anon, authenticated;
grant select, insert, delete on pluggy.previews to service_role;
grant select on pluggy.account_links to service_role;

-- Only the latest preview can be confirmed. No bank balance is stored here.
create function public.pluggy_preview(p_owner uuid, p_rows jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
begin
  perform 1 from pluggy.connections where owner=p_owner for update;
  if not found then raise exception 'connection'; end if;
  delete from pluggy.previews where owner=p_owner;
  with candidates as materialized (
    select gen_random_uuid() as nonce, r from jsonb_array_elements(p_rows) r
  )
  insert into pluggy.previews(owner,token,external_hash,proof)
    select p_owner, nonce, r->>'hash', sha256(convert_to(nonce::text || ':' || (r->>'cents'),'UTF8'))
    from candidates;
  return coalesce((select jsonb_agg(jsonb_build_object('token',p.token,'account',l.account,'hash',p.external_hash))
    from pluggy.previews p left join pluggy.account_links l using(owner,external_hash)
    where p.owner=p_owner),'[]'::jsonb);
end $$;

create function pluggy.link_account(p_owner uuid, p_item text, p_token uuid, p_cents bigint,
  p_revision bigint, p_account text, p_name text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  ext text;
  target text := p_account;
begin
  perform 1 from pluggy.connections where owner=p_owner and item_hash=p_item for update;
  if not found then return 'binding'; end if;
  select external_hash into ext from pluggy.previews where owner=p_owner and token=p_token
    and created_at > now() - interval '10 minutes'
    and proof=sha256(convert_to(p_token::text || ':' || p_cents::text,'UTF8'));
  if not found then return 'expired'; end if;
  perform 1 from financas.profiles where owner=p_owner and revision=p_revision for update;
  if not found then return 'conflict'; end if;
  if exists(select from pluggy.account_links where owner=p_owner and (external_hash=ext or account=target))
    then return 'linked'; end if;
  if target is null then
    if p_name is null or length(trim(p_name)) not between 1 and 60 or lower(trim(p_name))='todas as contas'
      or exists(select from financas.accounts where owner=p_owner and lower(name)=lower(trim(p_name)))
      then return 'name'; end if;
    target := gen_random_uuid()::text;
    insert into financas.accounts(owner,id,name,institution,opening,opened)
      values(p_owner,target,trim(p_name),'Mercado Pago',p_cents,(now() at time zone 'America/Sao_Paulo')::date);
  else
    perform 1 from financas.accounts where owner=p_owner and id=target and not archived and not synced for update;
    if not found then return 'conflict'; end if;
  end if;
  insert into pluggy.account_links(owner, external_hash, account) values(p_owner,ext,target);
  update financas.accounts set synced=true,
    history=jsonb_build_array(jsonb_build_object('at',now(),'status','Vínculo Pluggy')) || history
    where owner=p_owner and id=target;
  update financas.profiles set revision=revision+1 where owner=p_owner;
  delete from pluggy.previews where owner=p_owner;
  return 'linked_ok';
end $$;

create function public.pluggy_link(p_owner uuid, p_item text, p_token uuid, p_cents bigint,
  p_revision bigint, p_account text, p_name text) returns text
language sql security invoker set search_path = '' as $$
  select pluggy.link_account(p_owner,p_item,p_token,p_cents,p_revision,p_account,p_name);
$$;
revoke all on function public.pluggy_preview(uuid,jsonb),
  pluggy.link_account(uuid,text,uuid,bigint,bigint,text,text),
  public.pluggy_link(uuid,text,uuid,bigint,bigint,text,text) from public,anon,authenticated;
grant execute on function public.pluggy_preview(uuid,jsonb),
  pluggy.link_account(uuid,text,uuid,bigint,bigint,text,text),
  public.pluggy_link(uuid,text,uuid,bigint,bigint,text,text) to service_role;
