create table pluggy.passport_items (
  owner uuid references pluggy.connections(owner) on delete cascade,
  source_hash text not null,
  institution text not null,
  secret_id uuid not null unique,
  primary key(owner,source_hash)
);
create unique index passport_names on pluggy.passport_items(owner,lower(institution));
alter table pluggy.passport_items enable row level security;
revoke all on pluggy.passport_items from public,anon,authenticated,service_role;

create function pluggy.passport_items_for(u uuid,primary_hash text) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('institution',p.institution,'item',v.decrypted_secret)),'[]')
    from pluggy.passport_items p join pluggy.connections c using(owner)
    join vault.decrypted_secrets v on v.id=p.secret_id
    where p.owner=u and c.item_hash=primary_hash;
$$;
create function public.pluggy_passport_items(p_owner uuid,p_item text) returns jsonb
language sql stable security invoker set search_path='' as $$
  select pluggy.passport_items_for(p_owner,p_item);
$$;

-- Bind the ID to the server-verified preview and store it only after confirmation.
create function pluggy.link_passport(p_owner uuid,p_item text,p_token uuid,p_cents bigint,
  p_revision bigint,p_account text,p_name text,p_url text,p_passport uuid) returns text
language plpgsql security definer set search_path='' as $$
declare src text:=encode(sha256(convert_to(p_passport::text,'UTF8')),'hex'); label text; result text;
begin
  perform 1 from pluggy.connections where owner=p_owner and item_hash=p_item for update;
  if not found then return 'binding'; end if;
  select institution into label from pluggy.previews where owner=p_owner and token=p_token and source_hash=src;
  if not found or src=p_item then return 'expired'; end if;
  if exists(select from pluggy.passport_items where owner=p_owner and
    (lower(institution)=lower(label) or source_hash=src)) then return 'linked'; end if;
  if p_url is null then
    result:=pluggy.link_account(p_owner,p_item,p_token,p_cents,p_revision,p_account,p_name);
  else
    result:=pluggy.link_auto(p_owner,p_item,p_token,p_cents,p_revision,p_account,p_name,p_url);
  end if;
  if result in ('linked_ok','sync_queued') then
    insert into pluggy.passport_items(owner,source_hash,institution,secret_id)
      values(p_owner,src,label,vault.create_secret(p_passport::text));
  end if;
  return result;
end $$;
create function public.pluggy_link_passport(p_owner uuid,p_item text,p_token uuid,p_cents bigint,
  p_revision bigint,p_account text,p_name text,p_url text,p_passport uuid) returns text
language sql security invoker set search_path='' as $$
  select pluggy.link_passport(p_owner,p_item,p_token,p_cents,p_revision,p_account,p_name,p_url,p_passport);
$$;

create function pluggy.forget_passport() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='passport_items' then
    delete from vault.secrets where id=old.secret_id;
  elsif not exists(select from pluggy.account_links where owner=old.owner and source_hash=old.source_hash) then
    delete from pluggy.passport_items where owner=old.owner and source_hash=old.source_hash;
  end if;
  return old;
end $$;
create trigger remove_passport after delete on pluggy.account_links
  for each row execute function pluggy.forget_passport();
create trigger remove_passport_secret after delete on pluggy.passport_items
  for each row execute function pluggy.forget_passport();
revoke all on function pluggy.forget_passport() from public,anon,authenticated;
revoke all on function pluggy.passport_items_for(uuid,text),public.pluggy_passport_items(uuid,text),
  pluggy.link_passport(uuid,text,uuid,bigint,bigint,text,text,text,uuid),
  public.pluggy_link_passport(uuid,text,uuid,bigint,bigint,text,text,text,uuid) from public,anon,authenticated;
grant execute on function pluggy.passport_items_for(uuid,text),public.pluggy_passport_items(uuid,text),
  pluggy.link_passport(uuid,text,uuid,bigint,bigint,text,text,text,uuid),
  public.pluggy_link_passport(uuid,text,uuid,bigint,bigint,text,text,text,uuid) to service_role;
