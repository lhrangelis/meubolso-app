-- pg_net is not relocatable. Never discard a request, response or active job.
do $$
begin
  if exists(select from pg_extension where extname='pg_net' and extnamespace='public'::regnamespace) then
    if exists(select from net.http_request_queue) or exists(select from net._http_response)
       or exists(select from pluggy.automation where enabled)
       or exists(select from cron.job where jobname is distinct from 'meubolso-pluggy') then
      raise exception 'pg_net_in_use';
    end if;
    drop extension pg_net;
    drop schema if exists net;
    create extension pg_net with schema extensions;
  end if;
end $$;
revoke usage on schema net from public,anon,authenticated;
