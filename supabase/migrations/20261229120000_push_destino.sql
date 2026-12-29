-- Each environment names its own project. Without a row, nothing leaves the queue.
create table financas.push_target (
  id boolean primary key default true check (id),
  url text not null check (url ~ '^https://[a-z0-9]+\.supabase\.co$')
);
alter table financas.push_target enable row level security;
revoke all on financas.push_target from public,anon,authenticated;

create or replace function financas.wake_push() returns void language plpgsql security invoker set search_path='' as $$
declare job uuid; base text;
begin
  delete from financas.push_wake where created_at < now() - interval '2 minutes';
  delete from financas.push_receipts where created_at<now()-interval '1 day';
  if exists(select from financas.push_wake) or (
    not exists(select from financas.alerts where at_time<=now() and (retry_at is null or retry_at<now()))
    and not exists(select from financas.push_receipts where next_check<=now())
  ) then return; end if;
  select url into base from financas.push_target;
  -- The failure stays visible in cron.job_run_details.
  if base is null then raise exception 'push_target_missing'; end if;
  insert into financas.push_wake default values returning ticket into job;
  perform net.http_post(url:=base||'/functions/v1/meubolso-push',
    headers:=jsonb_build_object('Content-Type','application/json','x-push-ticket',job),
    body:='{}'::jsonb, timeout_milliseconds:=25000);
end $$;
