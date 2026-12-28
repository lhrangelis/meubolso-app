-- A confirmed preview grants one immediate import. Cron recovers an interrupted job.
create function pluggy.connect_and_import(p_owner uuid,p_item text,p_token uuid,p_cents bigint,
  p_revision bigint,p_account text,p_name text,p_url text,p_passport uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare ext text; result text; job uuid; target text;
begin
  perform 1 from pluggy.connections where owner=p_owner and item_hash=p_item for update;
  if not found or p_url is null then return '{"code":"binding"}'; end if;
  select external_hash into ext from pluggy.previews where owner=p_owner and token=p_token;
  if not found then return '{"code":"expired"}'; end if;
  if p_passport is null then
    result:=pluggy.link_auto(p_owner,p_item,p_token,p_cents,p_revision,p_account,p_name,p_url);
  else
    result:=pluggy.link_passport(p_owner,p_item,p_token,p_cents,p_revision,p_account,p_name,p_url,p_passport);
  end if;
  if result is distinct from 'sync_queued' then return jsonb_build_object('code',result); end if;
  update pluggy.automation a set ticket=gen_random_uuid(),dispatched=now(),due=now()+interval '3 minutes'
    from pluggy.account_links l where l.owner=p_owner and l.external_hash=ext
      and a.owner=l.owner and a.account=l.account and a.enabled and a.ticket is null
    returning a.ticket,a.account into strict job,target;
  return jsonb_build_object('code',result,'ticket',job,'account',target);
end $$;
create function public.pluggy_connect(p_owner uuid,p_item text,p_token uuid,p_cents bigint,
  p_revision bigint,p_account text,p_name text,p_url text,p_passport uuid) returns jsonb
language sql security invoker set search_path='' as $$
  select pluggy.connect_and_import(p_owner,p_item,p_token,p_cents,p_revision,p_account,p_name,p_url,p_passport);
$$;

create function pluggy.source_status(u uuid,primary_hash text) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('account',l.account,'source',l.source_hash,
    'institution',l.institution,'sync',case when a.enabled then coalesce(a.last_result,'waiting') end)),'[]')
  from pluggy.account_links l join pluggy.connections c using(owner)
  left join pluggy.automation a using(owner,account)
  where l.owner=u and c.item_hash=primary_hash;
$$;
create or replace function public.pluggy_sources(p_owner uuid,p_item text) returns jsonb
language sql stable security invoker set search_path='' as $$
  select pluggy.source_status(p_owner,p_item);
$$;
revoke all on function pluggy.source_status(uuid,text),
  pluggy.connect_and_import(uuid,text,uuid,bigint,bigint,text,text,text,uuid),
  public.pluggy_connect(uuid,text,uuid,bigint,bigint,text,text,text,uuid) from public,anon,authenticated;
grant execute on function pluggy.source_status(uuid,text),
  pluggy.connect_and_import(uuid,text,uuid,bigint,bigint,text,text,text,uuid),
  public.pluggy_connect(uuid,text,uuid,bigint,bigint,text,text,text,uuid) to service_role;
