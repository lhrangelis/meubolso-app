-- Short-lived delivery diagnostics. Do not store notification contents or raw device tokens here.
create table financas.push_receipts (
  id text primary key,
  created_at timestamptz not null default now(),
  next_check timestamptz default now()+interval '15 minutes',
  token_hash bytea not null,
  result text
);
alter table financas.push_receipts enable row level security;
revoke all on financas.push_receipts from public,anon,authenticated;
create index push_receipts_pending on financas.push_receipts(next_check);

create function public.financas_push_receipts(op text, payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r jsonb; ids jsonb; h bytea; status text;
begin
  if op='pending' then
    delete from financas.push_receipts where created_at<now()-interval '1 day';
    with due as (select id from financas.push_receipts where next_check<=now()
      order by next_check limit 100 for update skip locked),
    batch as (update financas.push_receipts p set next_check=now()+interval '15 minutes'
      from due where p.id=due.id returning p.id)
    select coalesce(jsonb_agg(id),'[]') into ids from batch;
    return ids;
  end if;
  for r in select value from jsonb_array_elements(payload) loop
    status:=r->>'status';
    if op='store' then
      h:=sha256(convert_to(r->>'token','UTF8'));
      insert into financas.push_receipts(id,token_hash,result,next_check)
        values(r->>'id',h,status,case when status is null then now()+interval '15 minutes' end)
        on conflict do nothing;
    elsif op='finish' then
      update financas.push_receipts set next_check=null,result=status
        where id=r->>'id' and result is null returning token_hash into h;
    else raise exception 'invalid_operation'; end if;
    if status='DeviceNotRegistered' and h is not null then
      delete from financas.bank_devices where sha256(convert_to(token,'UTF8'))=h;
      delete from financas.alerts where sha256(convert_to(token,'UTF8'))=h;
    end if;
  end loop;
  return '[]';
end $$;
revoke all on function public.financas_push_receipts(text,jsonb) from public,anon,authenticated;
grant execute on function public.financas_push_receipts(text,jsonb) to service_role;

create or replace function financas.wake_push() returns void language plpgsql security invoker set search_path='' as $$
declare job uuid;
begin
  delete from financas.push_wake where created_at < now() - interval '2 minutes';
  delete from financas.push_receipts where created_at<now()-interval '1 day';
  if exists(select from financas.push_wake) or (
    not exists(select from financas.alerts where at_time<=now() and (retry_at is null or retry_at<now()))
    and not exists(select from financas.push_receipts where next_check<=now())
  ) then return; end if;
  insert into financas.push_wake default values returning ticket into job;
  perform net.http_post(url:='https://cswejqukjphfgvjvjdjc.supabase.co/functions/v1/meubolso-push',
    headers:=jsonb_build_object('Content-Type','application/json','x-push-ticket',job),
    body:='{}'::jsonb, timeout_milliseconds:=25000);
end $$;
