begin;
create table financas.workspaces(id uuid primary key default gen_random_uuid(),name text not null check(length(trim(name)) between 1 and 60),admin uuid not null references financas.profiles on delete cascade);
create table financas.members(workspace_id uuid references financas.workspaces on delete cascade,owner uuid references financas.profiles on delete cascade,primary key(workspace_id,owner));
create table financas.invites(workspace_id uuid references financas.workspaces on delete cascade,email text check(email=lower(trim(email)) and length(email)<=254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'),expires timestamptz default now()+interval '7 days',primary key(workspace_id,email));
create table financas.links(
 workspace_id uuid not null,owner uuid not null,account text,card text,month integer,category text,
 foreign key(workspace_id,owner) references financas.members on delete cascade,
 foreign key(owner,account) references financas.accounts on delete cascade,
 foreign key(owner,card) references financas.cards on delete cascade,
 foreign key(owner,month,category) references financas.budgets on delete cascade on update cascade,
 check(num_nonnulls(account,card,category)=1 and (month is null)=(category is null)),
 unique(workspace_id,owner,account),unique(workspace_id,owner,card),unique(workspace_id,owner,month,category));
alter table financas.workspaces enable row level security;
alter table financas.members enable row level security;
alter table financas.invites enable row level security;
alter table financas.links enable row level security;
revoke all on financas.workspaces,financas.members,financas.invites,financas.links from public,anon,authenticated;
grant select on financas.members,financas.workspaces,financas.links to authenticated;
create policy my_membership on financas.members for select to authenticated using(owner=(select auth.uid()));
create policy my_spaces on financas.workspaces for select to authenticated using(id in (select workspace_id from financas.members where owner=(select auth.uid())));
create policy shared_links on financas.links for select to authenticated using(workspace_id in (select workspace_id from financas.members where owner=(select auth.uid())));

-- Only the authenticated member can link their own records. No grants on other owners' ledgers.
create function financas.space_command(op text,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); w uuid:=(p->>'workspace')::uuid; mail text; target text:=lower(trim(p->>'email')); boss uuid;
begin
 if u is null then raise exception 'login'; end if;
 select lower(trim(email)) into mail from auth.users where id=u and email_confirmed_at is not null;
 if op='create' then
 insert into financas.workspaces(name,admin) values(trim(p->>'name'),u) returning id into w;
 insert into financas.members values(w,u);
 elsif op in ('accept','reject') then
 delete from financas.invites where workspace_id=w and email=mail and expires>now();
 if not found then raise exception 'invalid_invite'; end if;
 if op='accept' then insert into financas.members values(w,u) on conflict do nothing; end if;
 elsif op<>'list' then
 select admin into boss from financas.workspaces where id=w for update;
 if not exists(select 1 from financas.members where workspace_id=w and owner=u) then raise exception 'membership'; end if;
 if op='leave' and u<>boss then delete from financas.members where workspace_id=w and owner=u;
 elsif op='link' then
 insert into financas.links values(w,u,p->>'account',p->>'card',(p->>'month')::int,p->>'category') on conflict do nothing;
 elsif op='unlink' then
 delete from financas.links where workspace_id=w and owner=u and
 (account=p->>'account' or card=p->>'card' or (month=(p->>'month')::int and category=p->>'category'));
 elsif boss<>u then raise exception 'admin_only';
 elsif op='invite' and target<>mail then
 insert into financas.invites(workspace_id,email) values(w,target) on conflict(workspace_id,email) do update set expires=excluded.expires;
 elsif op='cancel' then delete from financas.invites where workspace_id=w and email=target;
 elsif op='remove' then delete from financas.members where workspace_id=w and owner=(p->>'member')::uuid and owner<>u;
 elsif op='delete' then delete from financas.workspaces where id=w;
 else raise exception 'invalid_action'; end if;
 end if;
 return jsonb_build_object('pending',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name)) from financas.invites i join financas.workspaces s on s.id=i.workspace_id where i.email=mail and expires>now()),'[]'),
 'spaces',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'admin',s.admin=u,
 'members',case when s.admin=u then (select jsonb_agg(jsonb_build_object('id',m.owner,'email',a.email)) from financas.members m join auth.users a on a.id=m.owner where m.workspace_id=s.id and m.owner<>u) end,
 'invites',case when s.admin=u then (select jsonb_agg(email) from financas.invites where workspace_id=s.id and expires>now()) end,
 'resources',coalesce((select jsonb_agg(jsonb_build_object('mine',l.owner=u,'account',l.account,'card',l.card,'month',l.month,'category',l.category,
 'name',coalesce(a.name,k.name,l.category),'value',case when a.id is not null then a.opening+coalesce((select sum(case when e.account=a.id then case when e.kind='Receita' then e.cents else -(e.cents-e.rebate) end else e.cents end) from financas.entries e where e.owner=a.owner and (e.account=a.id or e.destination=a.id) and not e.pending),0)-coalesce((select sum(e.applied) from financas.entries e where e.owner=a.owner and e.account=a.id and e.pending),0)
 when k.id is not null then k.ceiling-coalesce((select sum(e.cents-e.applied-e.rebate) from financas.entries e where e.owner=k.owner and e.card=k.id and e.pending),0)
 else b.ceiling end))
 from financas.links l left join financas.accounts a on a.owner=l.owner and a.id=l.account
 left join financas.cards k on k.owner=l.owner and k.id=l.card
 left join financas.budgets b on b.owner=l.owner and b.month=l.month and b.category=l.category
 where l.workspace_id=s.id),'[]')))
 from financas.workspaces s join financas.members own on own.workspace_id=s.id where own.owner=u),'[]'));
end $$;
revoke all on function financas.space_command(text,jsonb) from public,anon;
grant execute on function financas.space_command(text,jsonb) to authenticated;
create function public.financas_space(op text,p jsonb) returns jsonb language sql security invoker set search_path='' as $$select financas.space_command(op,p)$$;
revoke all on function public.financas_space(text,jsonb) from public,anon;
grant execute on function public.financas_space(text,jsonb) to authenticated;

create table financas.alerts(
 owner uuid references financas.profiles on delete cascade,device text,token text not null check(token ~ '^(Expo|Exponent)PushToken\[[a-zA-Z0-9_-]+\]$'),
 at_time timestamptz,kind text check(kind in ('bill','close','due','week')) not null,entry text,
 primary key(owner,device,at_time,kind,entry));
alter table financas.alerts enable row level security;
revoke all on financas.alerts from public,anon,authenticated;
grant select,delete,insert on financas.alerts to authenticated;
create policy own_alerts on financas.alerts to authenticated using(owner=(select auth.uid())) with check(owner=(select auth.uid()));
create function public.financas_alerts(device_id text,push_token text,items jsonb) returns void language plpgsql security invoker set search_path='' as $$
begin
 if length(device_id)>80 or jsonb_array_length(items)>60 then raise exception 'invalid_schedule'; end if;
 delete from financas.alerts where owner=auth.uid() and device=device_id;
 insert into financas.alerts select auth.uid(),device_id,push_token,(v->>'at')::timestamptz,v->>'kind',coalesce(v->>'entry','')
 from jsonb_array_elements(items) v where (v->>'at')::timestamptz>now() on conflict do nothing;
end $$;
revoke all on function public.financas_alerts(text,text,jsonb) from public,anon;
grant execute on function public.financas_alerts(text,text,jsonb) to authenticated;
alter table financas.alerts add column lease uuid,add column retry_at timestamptz;
create index alerts_dispatch on financas.alerts(at_time);
create function public.financas_dispatch(batch_id uuid,done boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare tasks jsonb;
begin
 if batch_id is null then raise exception 'missing_batch';end if;
 if done then delete from financas.alerts where lease=batch_id;return '[]';end if;
 delete from financas.alerts where at_time<now()-interval '1 day';
 with due as (select ctid from financas.alerts where at_time<=now() and (retry_at is null or retry_at<now()) order by at_time limit 100 for update skip locked),
 claimed as (update financas.alerts a set lease=batch_id,retry_at=now()+interval '5 minutes' from due where a.ctid=due.ctid returning a.owner,a.kind,a.entry,a.token)
 select coalesce(jsonb_agg(to_jsonb(claimed)),'[]') into tasks from claimed;
 return tasks;
end $$;
revoke all on function public.financas_dispatch(uuid,boolean) from public,anon,authenticated;
grant execute on function public.financas_dispatch(uuid,boolean) to service_role;
commit;
