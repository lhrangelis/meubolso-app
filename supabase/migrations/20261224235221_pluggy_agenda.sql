create extension if not exists pg_cron;
create extension if not exists pg_net;
-- Each request uses one short-lived job ticket, never a project or Pluggy key.
create function pluggy.dispatch() returns void
language plpgsql security invoker set search_path='' as $$
declare j record;
begin
  for j in
    update pluggy.automation set ticket=gen_random_uuid(),claimed=false,dispatched=now(),
      due=now()+interval '15 minutes'
    where enabled and due<=now() and (ticket is null or dispatched<now()-interval '3 minutes')
    returning destination,ticket
  loop
    perform net.http_post(url:=j.destination||'/functions/v1/pluggy-sync',
      headers:=jsonb_build_object('Content-Type','application/json','x-job-ticket',j.ticket),
      body:='{}'::jsonb,timeout_milliseconds:=60000);
  end loop;
end $$;
revoke all on function pluggy.dispatch() from public,anon,authenticated;
select cron.schedule('meubolso-pluggy','*/5 * * * *','select pluggy.dispatch()');
