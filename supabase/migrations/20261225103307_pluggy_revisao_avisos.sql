create or replace function pluggy.sync_notice() returns trigger
language plpgsql security definer set search_path='' as $$
declare previous financas.bank_notices%rowtype;
begin
  if new.last_result in ('imported','review','failed','connection') then
    if new.last_result <> 'imported' and new.last_result = old.last_result then
      select * into previous from financas.bank_notices
        where owner=new.owner and account=new.account and kind <> 'consent'
        order by created_at desc limit 1;
      if previous.kind=new.last_result and previous.created_at>now()-interval '1 day'
        and not (new.last_result='review' and previous.seen and
          coalesce(new.last_event>previous.created_at,false)) then
        return new;
      end if;
    end if;
    perform pluggy.add_notice(new.owner,new.account,new.last_result,new.last_count);
  end if;
  return new;
end $$;
