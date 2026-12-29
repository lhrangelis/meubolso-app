-- Deleting the Auth user ends its sessions. Foreign keys remove the ledger, bank links and queues.
create function financas.delete_account() returns void
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); mail text;
begin
  if u is null then raise exception 'login'; end if;
  -- A stolen or unattended session is not enough. Token refreshes keep the original sign-in time.
  if not exists(
    select from jsonb_array_elements(case when jsonb_typeof(auth.jwt()->'amr')='array'
      then auth.jwt()->'amr' else '[]' end) m
    where m->>'method' in ('password','oauth')
      and to_timestamp((m->>'timestamp')::double precision)>now()-interval '5 minutes'
  ) then raise exception 'reauth'; end if;
  -- Same lock order as the bank worker.
  perform 1 from pluggy.connections where owner=u for update;
  perform 1 from pluggy.account_links where owner=u order by account for update;
  perform 1 from financas.profiles where owner=u for update;
  select lower(trim(email)) into mail from auth.users where id=u;
  delete from financas.invites where email=mail;
  delete from auth.users where id=u;
  if not found then raise exception 'login'; end if;
end $$;
revoke all on function financas.delete_account() from public,anon;
grant execute on function financas.delete_account() to authenticated;
create function public.financas_delete_account() returns void
language sql security invoker set search_path='' as $$select financas.delete_account()$$;
revoke all on function public.financas_delete_account() from public,anon;
grant execute on function public.financas_delete_account() to authenticated;
