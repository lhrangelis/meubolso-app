create or replace function pluggy.statement_run(p_owner uuid,p_item text,p_account text,p_revision bigint,
  p_mode text,p_packet jsonb,p_choices jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  ext text; current_opening bigint; delta bigint; new_opening bigint; incoming bigint;
  first_batch boolean; packet jsonb; receipt uuid; r jsonb; row_id text;
  choice jsonb; token_hash text; category_name text; kind_name text; n int:=0;
begin
  select l.external_hash into ext from pluggy.account_links l join pluggy.connections c using(owner)
    where l.owner=p_owner and l.account=p_account and c.item_hash=p_item for update of l;
  if not found then return '{"code":"binding"}'; end if;
  perform 1 from financas.profiles where owner=p_owner and revision=p_revision for update;
  if not found then return '{"code":"conflict"}'; end if;
  select opening into current_opening from financas.accounts
    where owner=p_owner and id=p_account and synced and not archived for update;
  if not found then return '{"code":"binding"}'; end if;
  if p_mode='lookup' then return jsonb_build_object('hash',ext); end if;

  if p_mode='preview' then
    if p_packet->>'hash' is distinct from ext then return '{"code":"binding"}'; end if;
    if exists(select from jsonb_array_elements(p_packet->'rows') t join pluggy.movements m
      on m.owner=p_owner and m.account=p_account and m.external_hash=t->>'key'
      where m.booked<>(t->>'day')::date or m.cents<>(t->>'cents')::bigint)
      then return '{"code":"changed"}'; end if;

    select not exists(select from pluggy.movements where owner=p_owner and account=p_account)
      into first_batch;
    select coalesce(jsonb_agg(t order by t->>'day' desc,t->>'key'),'[]'::jsonb) into packet
      from jsonb_array_elements(p_packet->'rows') t
      where not exists(select from pluggy.movements m where m.owner=p_owner
        and m.account=p_account and m.external_hash=t->>'key');
    receipt:=gen_random_uuid();
    packet := (p_packet-'hash'-'rows') || jsonb_build_object('account',p_account,'revision',p_revision,
      'first',first_batch,'rows',packet,'token',receipt,
      'known',jsonb_array_length(p_packet->'rows')-jsonb_array_length(packet));
    insert into pluggy.statement_checks(owner,token,proof)
      values(p_owner,receipt,sha256(convert_to(packet::text,'UTF8')))
      on conflict(owner) do update set token=excluded.token, proof=excluded.proof,created_at=now();
    return jsonb_build_object('code','statement','packet',packet);
  end if;

  if p_mode is distinct from 'commit' or p_packet->>'account' is distinct from p_account
    or (p_packet->>'revision')::bigint is distinct from p_revision
    or not exists(select from pluggy.statement_checks where owner=p_owner
        and token=(p_packet->>'token')::uuid and created_at>now()-interval '10 minutes'
        and proof=sha256(convert_to(p_packet::text,'UTF8')))
    then return '{"code":"expired"}'; end if;
  if jsonb_array_length(p_packet->'rows')=0 then return '{"code":"empty"}'; end if;

  -- Same cash basis as balance(): split card payments, posted transfers and pending entries.
  select coalesce(sum((case when destination=p_account or kind='Receita' then 1 else -1 end) *
    case when jsonb_array_length(payments)>0 then
      coalesce((select sum((p->>'cash')::bigint) from jsonb_array_elements(payments) p),0)
    when pending then 0 else cents end),0) into delta
    from financas.entries where owner=p_owner and (account=p_account or destination=p_account);
  select coalesce(sum((t->>'cents')::bigint),0) into incoming from jsonb_array_elements(p_packet->'rows') t
    where (p_choices->(t->>'key')->>'skip') is distinct from 'true';
  new_opening:=current_opening;
  if (p_packet->>'first')::boolean then
    new_opening:=(p_packet->>'balance')::bigint-delta-incoming;
  end if;
  if abs(new_opening)>9999999999 or new_opening is distinct from (p_choices->>'opening')::bigint
    then return '{"code":"conflict"}'; end if;

  for r in select value from jsonb_array_elements(p_packet->'rows') loop
    token_hash:=r->>'key';
    choice:=p_choices->token_hash;
    row_id:=null;
    if choice->>'skip' is distinct from 'true' then
      kind_name:=case when (r->>'cents')::bigint>0 then 'Receita' else 'Despesa' end;
      category_name:=choice->>'category';
      -- Create only approved suggestions used by a non-skipped row in this transaction.
      if (kind_name='Receita' and category_name in (
            'Salário', 'Rendimentos', 'Cashback', 'Estornos', 'Vendas', 'Benefícios', 'Resgates', 'Pix recebidos', 'Transferências recebidas', 'Depósitos'))
        or (kind_name='Despesa' and category_name in (
            'Saúde', 'Educação', 'Assinaturas', 'Telefonia e internet', 'Tarifas e juros', 'Impostos', 'Investimentos', 'Fatura de cartão', 'Viagens', 'Pets', 'Serviços', 'Doações', 'Pix enviados', 'Transferências enviadas', 'Saques', 'Seguros')) then
        insert into financas.categories(owner,name,kind)
          values(p_owner,category_name,kind_name) on conflict do nothing;
      end if;
      if not exists(select from financas.categories where owner=p_owner and name=category_name
          and not archived and (kind=kind_name or name='Outros')) then raise exception 'category'; end if;
      row_id:='of:'||gen_random_uuid()::text;
      insert into financas.entries(owner,id,title,cents,kind,category,account,booked)
        values(p_owner,row_id,r->>'title',abs((r->>'cents')::bigint),kind_name,category_name,p_account,(r->>'day')::date);
      n:=n+1;
    end if;
    insert into pluggy.movements(owner,account,external_hash,entry,booked,cents)
      values(p_owner,p_account,token_hash,row_id,(r->>'day')::date,(r->>'cents')::bigint);
  end loop;
  update financas.accounts set opening=new_opening,
    opened=case when opened is null and current_opening<>0 then null else least(opened,(p_packet->>'from')::date) end,
    history=jsonb_build_array(jsonb_build_object('at',now(),'status',n||' via Pluggy')) || history
    where owner=p_owner and id=p_account;
  update financas.profiles set revision=revision+1 where owner=p_owner;
  delete from pluggy.statement_checks where owner=p_owner;
  return jsonb_build_object('code','imported','count',n);
end $$;
