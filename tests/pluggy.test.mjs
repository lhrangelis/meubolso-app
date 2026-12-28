import test from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../supabase/functions/pluggy-check/index.ts';
import { sync } from '../supabase/functions/pluggy-sync/index.ts';
import { createHmac } from 'node:crypto';
import { combineTransfers, importedFor, transferGroups } from '../src/domain/bank-transfers.ts';
import { balance, totals } from '../src/domain/ledger.ts';
import { validRule, ruleMatches } from '../src/domain/bank-rules.ts';
import { reconciliationSummary, scopedTransfers, needsReview } from '../src/domain/reconciliation.ts';
import { bankOptions, bankSummary, reviewBankRows } from '../src/domain/ledger.ts';

const owner = '00000000-0000-4000-8000-000000000001';
const item = '00000000-0000-4000-8000-000000000002';
const vars = {
  SUPABASE_URL: 'https://db.invalid',
  SUPABASE_ANON_KEY: 'public',
  SUPABASE_SERVICE_ROLE_KEY: 'internal',
  PLUGGY_OWNER_ID: owner, PLUGGY_ITEM_ID: item,
  PLUGGY_CLIENT_ID: 'client', PLUGGY_CLIENT_SECRET: 'private',
};
const connected = { id: item, connector: { id: 200, name: 'MeuPluggy' }, status: 'UPDATED' };

async function probe({ id = owner, result = connected, claim = true, auth = true, config = vars, input = {}, rows = [], pages = [], provider = item, source, registered = [], syncState } = {}) {
  const calls = [];
  let outcome;
  const request = new Request('https://db.invalid', {
    method: 'POST', headers: auth ? { authorization: 'Bearer personal' } : {},
    body: JSON.stringify({ owner: item, itemId: owner, ...input }),
  });
  const response = await check(request, key => config[key], async (url, opts) => {
    calls.push(url);
    assert.equal(opts.redirect, 'error');
    if (url.endsWith('/auth/v1/user')) return Response.json({ id });
    if (url.endsWith('/pluggy_claim')) return Response.json(claim);
    if (url.endsWith('/pluggy_consent_notice')) {
      const args = JSON.parse(opts.body);
      assert.equal(args.p_owner,owner);
      assert.match(args.p_source,/^[0-9a-f]{64}$/);
      return Response.json(true);
    }
    if (url.endsWith('/pluggy_passport_items')) return Response.json(registered);
    if (url.endsWith('/pluggy_connect')) {
      const args=JSON.parse(opts.body);
      assert.equal(args.p_passport,input.passport ?? null);
      assert.equal(args.p_url,vars.SUPABASE_URL);
      assert.equal(args.p_owner,owner);
      assert.equal(args.p_token,owner);
      return Response.json({code:'sync_queued',ticket:owner,account:'local'});
    }
    if (url.endsWith('/pluggy_sources')) return Response.json([{account:'local',institution:'Nubank',source,sync:syncState}]);
    if (url.endsWith('/pluggy_rules')) {
      const args = JSON.parse(opts.body);
      assert.equal(args.p_owner,owner);
      assert.match(args.p_item,/^[0-9a-f]{64}$/);
      assert.equal(args.p_args.owner,undefined);
      assert.equal(args.p_args.ticket,undefined);
      return Response.json(args.p_op === 'rules' ? {code:'rules',rules:[]} : {code:'saved'});
    }
    if (url.endsWith('/pluggy_transfer')) {
      const args = JSON.parse(opts.body);
      assert.equal(args.p_owner,owner);
      assert.equal(args.p_src,'of:pix');
      assert.equal(args.p_dst,'deposit');
      assert.match(args.p_item,/^[a-f0-9]{64}$/);
      return Response.json('ok');
    }
    if (url.endsWith('/pluggy_auto')) {
      const args = JSON.parse(opts.body);
      assert.equal(args.p_owner, owner);
      if (input.action==='link_auto') {
        if (args.p_op==='status') return Response.json({code:'automation',account:'local',...outcome});
        assert.equal(args.p_args.ticket,owner);
        if (args.p_op==='claim') return Response.json({code:'claimed',account:'local',revision:4});
        outcome=args.p_args.error ? {result:args.p_args.error,count:0} :
          {result:'imported',count:args.p_args.report.rows.length};
        return Response.json({code:outcome.result});
      }
      if (['disconnect','reconnect'].includes(args.p_op)) {
        assert.equal(args.p_args.account,'local');
        assert.equal(args.p_args.ticket,undefined);
        return Response.json({code:args.p_op === 'disconnect' ? 'disconnected' : 'linked_ok'});
      }
      assert.equal(args.p_args.url, vars.SUPABASE_URL);
      return Response.json({code:'automation', enabled:args.p_op === 'enable'});
    }
    if (url === 'https://api.pluggy.ai/categories') {
      assert.equal(opts.headers['X-API-KEY'], 'sensitive');
      return Response.json({results:[{id:'05080000',description:'Transfer - TED'}]});
    }
    if (url.endsWith('/pluggy_statement')) {
      const args = JSON.parse(opts.body);
      assert.equal(args.p_owner, owner);
      assert.equal(args.p_account, 'local');
      if (args.p_mode === 'lookup') return Response.json({
        source,
        hash: Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(bank.id))).toString('hex'),
      });
      if (args.p_mode === 'commit') return Response.json({code:'expired'});
      if (args.p_mode === 'reconcile') {
        assert.equal(args.p_packet.balance, -1029);
        assert.equal(args.p_packet.rows[0].title, 'Café');
        return Response.json({code:'reconciled',matched:1,packet:null});
      }
      return Response.json({code:'statement',packet:args.p_packet});
    }
    if (url.startsWith('https://api.pluggy.ai/v2/transactions?')) {
      const params = new URL(url).searchParams;
      assert.equal(params.get('accountId'), bank.id);
      if (!params.has('after')) assert.ok(params.get('dateFrom') && params.get('dateTo'));
      return Response.json(pages.shift());
    }
    if (url.endsWith('/pluggy_link')) {
      const args = JSON.parse(opts.body);
      assert.equal(args.p_owner, owner);
      assert.match(args.p_item, /^[0-9a-f]{64}$/);
      return Response.json('linked_ok');
    }
    if (url === 'https://api.pluggy.ai/accounts?itemId=' + provider + '&type=BANK') {
      return Response.json({ results: rows });
    }
    if (url.endsWith('/pluggy_preview')) {
      const args = JSON.parse(opts.body);
      assert.equal(args.p_owner, owner);
      if (source) assert.equal(args.p_rows[0].source,source);
      return Response.json(args.p_rows.map(({ hash }) => ({ hash, token: 'preview', account: null })));
    }
    if (url === 'https://api.pluggy.ai/auth') {
      assert.deepEqual(JSON.parse(opts.body), { clientId: 'client', clientSecret: 'private' });
      return Response.json({ apiKey: 'sensitive' });
    }
    if (url === 'https://api.pluggy.ai/items/' + provider) {
      assert.equal(opts.headers['X-API-KEY'], 'sensitive');
      return Response.json(result);
    }
    assert.equal(url, 'https://db.invalid/rest/v1/rpc/pluggy_verified');
    const args = JSON.parse(opts.body);
    assert.equal(args.p_owner, owner);
    assert.match(args.p_hash, /^[0-9a-f]{64}$/);
    return Response.json(true);
  });
  return [response.status, await response.json(), calls.length];
}

test('Pluggy: não chama o provedor sem sessão, titular, configuração ou intervalo', async () => {
  assert.deepEqual(await probe({ auth: false }), [401, { code: 'session' }, 0]);
  assert.deepEqual(await probe({ id: item }), [403, { code: 'forbidden' }, 1]);
  assert.deepEqual(await probe({ config: { ...vars, PLUGGY_ITEM_ID: '' } }), [503, { code: 'configuration' }, 1]);
  assert.deepEqual(await probe({ claim: false }), [429, { code: 'wait' }, 2]);
});

test('Pluggy: rejeita item trocado, sandbox e conexão desatualizada', async () => {
  for (const change of [{ id: owner }, { connector: { ...connected.connector, isSandbox: true } }]) {
    assert.deepEqual(await probe({ result: { ...connected, ...change } }), [409, { code: 'item' }, 4]);
  }
  assert.deepEqual(await probe({ result: { ...connected, status: 'UPDATING' } }), [409, { code: 'pending' }, 4]);
});

test('Pluggy: ignora IDs enviados pelo cliente e devolve somente o resultado', async () => {
  assert.deepEqual(await probe(), [200, { code: 'verified' }, 5]);
});

const bank = {
  id: '00000000-0000-4000-8000-000000000003', itemId: item,
  type: 'BANK', currencyCode: 'BRL', balance: -10.29, number: 'sensitive',
};

test('Transferências: autenticação e revisão obrigatórias sem chamar a Pluggy',async()=>{
  for(const action of ['pair','unpair']){
    const input={action,outgoing:'of:pix',incoming:'deposit',revision:1};
    assert.deepEqual(await probe({input,id:item}),[403,{code:'forbidden'},1]);
    assert.deepEqual(await probe({input:{...input,revision:-1}}),[400,{code:'invalid'},1]);
    assert.deepEqual(await probe({input:{...input,incoming:'of:pix'}}),[400,{code:'invalid'},1]);
    assert.deepEqual(await probe({input}),[200,{code:'ok'},2]);
  }
});

test('Transferências: Pix de um centavo mantém os dois saldos e não infla receitas e despesas',()=>{
  const debit={id:'of:pix',account:'mp',title:'Pix enviado',kind:'Despesa',at:new Date(2026,11,24).getTime(),cents:1,labels:['a']};
  const credit={...debit,id:'of:deposit',account:'nu',title:'Pix recebido',kind:'Receita',labels:['a','b']};
  const active=new Set(['mp','nu']);
  const original=[debit,credit];
  const merged=combineTransfers(original,{[debit.id]:credit.id});
  assert.deepEqual(totals(merged),{spent:0,income:0,count:0,result:0});
  assert.equal(merged.length,1);
  assert.deepEqual(merged[0].labels,['a','b']);
  assert.equal(merged[0].pair.receivedTitle,credit.title);
  for (const id of active) {
    const a={id,opening:44001};
    assert.equal(balance(a,merged),balance(a,original));
    assert.equal(balance(a,importedFor(merged,id)),id==='mp'?44000:44002);
  }
  assert.equal(transferGroups(merged,active).length,0);
  assert.equal(transferGroups([debit],active).length,0);
  assert.equal(transferGroups(original,new Set(['mp'])).length,0);
  assert.equal(transferGroups([{...debit,id:'a'},{...credit,id:'b'}],active).length,0);
  const manual={...credit,id:'manual'};
  assert.equal(transferGroups([...original,manual],active)[0].credits.length,2);
  assert.equal(importedFor(combineTransfers([debit,manual],{[debit.id]:manual.id}),'nu').length,0);
  for (const change of [{account:'mp'},{cents:2},{at:credit.at+86400000},{pending:true},{card:'1'},{series:'1'},{payments:[{}]}])
    assert.equal(transferGroups([debit,{...credit,...change}],active).length,0);
});
test('Avisos: sinaliza validade próxima após verificar a conexão e não expõe dados na mensagem remota', async () => {
  const consentExpiresAt=new Date(Date.now()+2*86400000).toISOString();
  assert.deepEqual(await probe({result:{...connected,consentExpiresAt}}),[200,{code:'verified',consentExpiresAt},6]);
  const {dispatch}=await import('../supabase/dispatch.mjs');
  let payload;
  await dispatch({rpc:async(_,args)=>({data:args.done?[]:[{owner,kind:'bank',entry:'sensitive',token:'token'}]})},
    async(_,options)=>{
      payload=JSON.parse(options.body)[0];
      return Response.json({data:[{status:'ok'}]});
    },'test');
  assert.deepEqual(payload.data,{owner,kind:'bank'});
  assert.equal(payload.body,'Há uma atualização no MeuBolso. Abra o aplicativo para conferir.');
  assert.equal(payload.channelId,'finance');
});

test('Push: teste sem dados da conta bancária, sem cabeçalho inválido e com nova tentativa em falhas', async () => {
  const {dispatch}=await import('../supabase/dispatch.mjs');
  const calls=[];
  const worker={rpc:async (_,args)=>{
    calls.push(args.done);
    return {data:args.done?[]:[{owner,kind:'test',entry:'private',token:'token'}]};
  }};
  for (const response of [
    new Response(null,{status:503}),
    Response.json({data:[]}),
    Response.json({data:[{status:'error',details:{error:'InvalidCredentials'}}]}),
  ]) await assert.rejects(dispatch(worker,async()=>response));
  assert.deepEqual(calls,[false,false,false]);
  await dispatch(worker,async (_,opts)=>{
    assert.equal(opts.headers.Authorization,undefined);
    const [item]=JSON.parse(opts.body);
    assert.deepEqual(item.data,{owner,kind:'test'});
    assert.match(item.body,/Teste de notificações/);
    return Response.json({data:[{status:'ok'}]});
  });
  assert.deepEqual(calls,[false,false,false,false,true]);
});

test('Push: associa o recibo ao envio correto e deixa respostas ausentes para a próxima consulta', async () => {
  const {checkReceipts,dispatch}=await import('../supabase/functions/_shared/push.mjs');
  const saved=[];
  const rpc=async (name,args)=>{
    if(name==='financas_dispatch')return {data:args.done?[]:[{owner,kind:'test',token:'sample'}]};
    if(args.op==='pending')return {data:['id1','id2']};
    saved.push(args);
  };
  await dispatch({rpc},async()=>Response.json({data:[{status:'ok',id:'id1'}]}),undefined,true);
  await checkReceipts(rpc,async (url,options)=>{
    assert.ok(url.endsWith('/getReceipts'));
    assert.deepEqual(JSON.parse(options.body),{ids:['id1','id2']});
    return Response.json({data:{id1:{status:'ok'}}});
  });
  assert.deepEqual(saved,[{op:'store',payload:[{id:'id1',token:'sample',status:null}]},
    {op:'finish',payload:[{id:'id1',status:'ok'}]}]);
});

test('Pluggy: distingue autorização expirada, login e data de validade sem expor erros do banco', async () => {
  for (const [change,code] of [
    [{consentExpiresAt:'2025-01-01T00:00:00Z'},'consent_expired'],
    [{status:'LOGIN_ERROR',error:{code:'USER_AUTHORIZATION_EXPIRED',message:'private'}},'consent_expired'],
    [{status:'LOGIN_ERROR'},'login_required'], [{status:'OUTDATED'},'outdated'],
  ]) assert.deepEqual(await probe({result:{...connected,...change}}),[409,{code},4]);
  const consentExpiresAt='2099-01-01T00:00:00.000Z';
  assert.deepEqual(await probe({result:{...connected,consentExpiresAt}}),[200,{code:'verified',consentExpiresAt},5]);
});

test('Pluggy: desvinculação exige titular, revisão e escolha explícita antes de acessar o banco', async () => {
  const input={action:'disconnect',account:'local',revision:3,count:2,ticket:'fake'};
  assert.deepEqual(await probe({input,id:item}),[403,{code:'forbidden'},1]);
  for (const change of [{},{mode:'erase'},{mode:'keep',revision:-1},{mode:'keep',count:null}])
    assert.deepEqual(await probe({input:{...input,...change}}),[400,{code:'invalid'},1]);
  for (const mode of ['keep','erase'])
    assert.deepEqual(await probe({input:{...input,mode,opening:10}}),[200,{code:'disconnected'},2]);
  assert.deepEqual(await probe({input:{...input,action:'reconnect',token:owner,cents:10}}),[200,{code:'linked_ok'},2]);
});
test('Pluggy: a prévia expõe apenas centavos e referências locais', async () => {
  const [status, data] = await probe({ input: { action: 'accounts' }, rows: [bank] });
  assert.equal(status, 200);
  assert.equal(data.balances[0].cents, -1029);
  assert.deepEqual(Object.keys(data.balances[0]).sort(), ['account','cents','suffix','token']);
  for (const secret of [bank.id, bank.number, item, owner, vars.PLUGGY_CLIENT_SECRET]) {
    assert.ok(!JSON.stringify(data).includes(secret));
  }
});

test('Pluggy: recusa duplicação, conta de outro item e saldos inválidos', async () => {
  for (const rows of [[bank,bank], [{...bank,itemId:owner}], [{...bank,balance:null}], [{...bank,balance:1.234}]]) {
    assert.deepEqual(await probe({input:{action:'accounts'},rows}), [502, {code:'accounts'}, 6]);
  }
});

test('Pluggy: vínculo usa titular da sessão e exige dados da prévia', async () => {
  const input = {action:'link', token:owner, cents:42, revision:3, account:'2'};
  const automatic = {...input,action:'link_auto',url:'https://other.invalid',account:null,name:'Banco'};
  const [status,data]=await probe({input:automatic,rows:[bank],pages:[{results:[movement],next:null}]});
  assert.deepEqual([status,data],[200,{code:'sync_queued',initial:'imported',count:1}]);
  assert.equal((await probe({input:automatic,result:{...connected,status:'UPDATING'}}))[1].initial,'retry');
  assert.deepEqual(await probe({input:automatic,id:item}),[403,{code:'forbidden'},1]);
  assert.deepEqual(await probe({input:{...automatic,token:''}}),[400,{code:'invalid'},1]);
  assert.deepEqual(await probe({input}), [200,{code:'linked_ok'},2]);
  assert.deepEqual(await probe({input,id:item}), [403,{code:'forbidden'},1]);
  assert.deepEqual(await probe({input:{...input,cents:1.5}}), [400,{code:'invalid'},1]);
});

const query = { action:'statement', account:'local', revision:1 };
const movement = {
  id:'tx-1', accountId:bank.id, amount:-10.29, status:'POSTED', type:'DEBIT',
  date:new Date(Date.now()-86400000).toISOString(), currencyCode:'BRL', description:'Café', category:'Food',
};
const cursor = '?accountId=' + bank.id + '&after=a%2Fb';
test('Instituições: credenciais extras ficam no servidor e a conta define o item usado pelo extrato',async()=>{
  const provider='00000000-0000-4000-8000-000000000011';
  const source=Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(provider))).toString('hex');
  const config={...vars,PLUGGY_EXTRA_ITEMS:JSON.stringify({Nubank:provider})};
  const nu={config,provider,source,result:{...connected,id:provider},rows:[{...bank,itemId:provider}]};
  const input={action:'institutions'};
  assert.deepEqual(await probe({...nu,input,id:item}),[403,{code:'forbidden'},1]);
  const [,directory]=await probe({...nu,input});
  assert.deepEqual(directory.names,['Mercado Pago','Nubank']);
  assert.deepEqual(directory.links,[{account:'local',institution:'Nubank',available:true}]);
  const [,preview]=await probe({...nu,input:{action:'accounts',institution:'Nubank',itemId:item}});
  assert.equal(preview.institution,'Nubank');
  assert.equal(preview.balances[0].cents,-1029);
  for (const secret of [provider,source,bank.id,item]) assert.ok(!JSON.stringify([preview,directory]).includes(secret));
  const [,statement]=await probe({...nu,input:{...query,institution:'Mercado Pago'},pages:[{results:[movement],next:null}]});
  assert.equal(statement.code,'statement');
  assert.deepEqual(await probe({...nu,input:query,config:vars}),[409,{code:'source_missing'},4]);
  assert.deepEqual(await probe({...nu,input:{action:'accounts',institution:'Outro'}}),[409,{code:'source_missing'},2]);
  assert.equal((await probe({...nu,input:{action:'accounts',institution:'Nubank'},rows:[bank]}))[1].code,'accounts');
  for(const extra of ['not-json',JSON.stringify({Nubank:item}),JSON.stringify({Nubank:'inválido'})]){
    const bad={...vars,PLUGGY_EXTRA_ITEMS:extra};
    assert.equal((await probe({config:bad,input}))[1].invalidExtras,true);
    assert.equal((await probe({config:bad}))[1].code,'verified');
  }
});
test('Passport: valida o Santander, restringe a consulta ao titular e não expõe o Item ID',async()=>{
  const provider='00000000-0000-4000-8000-000000000016';
  const input={action:'passport',institution:'Santander',passport:provider};
  const setup={input,provider,result:{...connected,id:provider},rows:[{...bank,itemId:provider}]};
  assert.equal((await probe({...setup,id:item}))[0],403);
  assert.equal((await probe({input:{...input,passport:'invalid'}}))[0],400);
  const [,preview]=await probe(setup);
  assert.equal(preview.code,'preview');
  const registered=[{institution:'Santander',item:provider}];
  assert.equal((await probe({...setup,registered}))[0],409);
  const [,directory]=await probe({input:{action:'institutions'},registered});
  assert.ok(directory.names.includes('Santander'));
  assert.ok(!JSON.stringify([preview,directory]).includes(provider));
  assert.equal((await probe({...setup,input:{...input,action:'link_auto',account:null,name:'Santander',token:owner,cents:42,revision:1}}))[1].code,'sync_queued');
});
test('Conciliação: só o titular consulta, sem aceitar saldo ou extrato do cliente', async () => {
  const input={...query,action:'reconcile',packet:{balance:0,rows:[]}};
  assert.deepEqual(await probe({input,id:item}),[403,{code:'forbidden'},1]);
  assert.deepEqual(await probe({input:{...input,revision:-1}}),[400,{code:'invalid'},1]);
  assert.deepEqual(await probe({input,claim:false}),[429,{code:'wait'},4]);
  for (const action of ['statement','reconcile'])
    assert.deepEqual(await probe({input:{...input,action},syncState:'waiting'}),[409,{code:'initial_running'},3]);
  const [status,data]=await probe({input,rows:[bank],pages:[{results:[movement],next:null}]});
  assert.deepEqual([status,data],[200,{code:'reconciled',matched:1,packet:null}]);
});

test('Conciliação: saldo total, Pix, duplicidade, estorno e conta de destino no período',()=>{
  const mp={id:'mp',opening:44001}, nu={id:'nu',opening:0}, other={id:'outra',opening:0};
  const accounts=[mp,nu,other];
  const day='2026-12-24', at=new Date(day+'T00:00:00').getTime();
  const entry={account:mp.id,kind:'Despesa',at,cents:1,id:'of:pix',title:'Pix enviado'};
  const receipt={...entry,id:'recebido',account:nu.id,kind:'Receita',title:'Pix recebido'};
  const entries=[entry,receipt,{...receipt,id:'outro',account:other.id},
    {...receipt,id:'pendente',pending:true},{...entry,id:'antigo',account:nu.id,at:at-86400000}];
  const report={from:day,to:day,balance:0,packet:null};
  const summary=reconciliationSummary(report,nu,accounts,entries,[]);
  assert.deepEqual([summary.current,summary.difference,summary.transfers,summary.local.length],[0,0,1,1]);
  assert.deepEqual(scopedTransfers(entries,accounts,{...report,account:'nu'})[0].credits,[receipt]);
  const rows=[{day,cents:1,title:'Pix',group:'Same person transfer',key:'a'},
    {day,cents:10,title:'Estorno',group:'Refund',key:'b'}];
  const next=reconciliationSummary({...report,balance:10,packet:{rows}},nu,accounts,entries,[]);
  assert.deepEqual([next.duplicates,next.own,next.refunds,next.difference,next.projected],[1,1,1,10,11]);
  assert.equal(reviewBankRows(rows,'nu',entries,[]).filter(needsReview).length,2);
  const paired=combineTransfers([entry,receipt],{[entry.id]:receipt.id});
  const [duplicate]=reviewBankRows(rows,'nu',[...paired,{...receipt,id:'outro',title:'Depósito'}],[]);
  assert.deepEqual(duplicate.matches,['Pix recebido','Depósito']);
});
test('Pluggy: duas páginas, 90 dias, repetição, compra igual, agendamento e centavos', async () => {
  const pages = [
    {results:[{...movement,categoryId:'05080000',operationType:'PIX',merchant:{businessName:'Café',cnpj:'private-tax-id'}}, {...movement,id:'scheduled',status:'PENDING'}],next:cursor},
    {results:[movement,{...movement,id:'tx-2'},{...movement,id:'old',date:'2020-01-01'}],next:null},
  ];
  const [status, {packet}] = await probe({input:query,rows:[bank],pages});
  assert.equal(status,200);
  assert.equal(Date.parse(packet.to)-Date.parse(packet.from),89*86400000);
  assert.equal(packet.rows.length,2);
  assert.equal(packet.repeated,1);
  assert.equal(packet.pending,1);
  assert.equal(packet.rows[0].cents,-1029);
  assert.equal(packet.rows[0].merchant,'Café');
  assert.equal(packet.rows[0].operation,'PIX');
  assert.equal(packet.rows[0].categoryId,'05080000');
  assert.ok(!JSON.stringify(packet).includes('private-tax-id'));
  assert.ok(!JSON.stringify(packet).includes(bank.id));
});

test('Pluggy: não entrega lote parcial, cursor externo ou movimento inconsistente', async () => {
  for (const page of [
    {results:[movement],next:'https://other.invalid/'},
    {results:[movement]},
    {results:[{...movement,accountId:item}],next:null},
    {results:[{...movement,amount:20}],next:null},
    {results:[movement,{...movement,amount:-42}],next:null},
  ]) {
    const [status, data] = await probe({input:query,rows:[bank],pages:[page]});
    assert.deepEqual([status,data],[502,{code:'transactions'}]);
  }
  const [status,data] = await probe({input:query,rows:[bank],pages:[{results:[],next:cursor},{results:[],next:cursor}]});
  assert.deepEqual([status,data],[502,{code:'transactions'}]);
});

test('Estabilidade: rejeita versões incompatíveis do mesmo movimento nas duas ordens de paginação', async () => {
  for (const different of [{amount:0}, {status:'PENDING'}, {date:'2000-01-01'}]) {
    const other = {...movement,...different};
    for (const [first,second] of [[movement,other],[other,movement]]) {
      const pages = [{results:[first],next:cursor},{results:[second],next:null}];
      const [status,data] = await probe({input:query,rows:[bank],pages});
      assert.deepEqual([status,data],[502,{code:'transactions'}]);
    }
  }
});

test('Estabilidade: rejeita data inexistente e cursor ambíguo, preserva zeros independentes', async () => {
  for (const page of [
    {results:[{...movement,date:'2026-02-30T12:00:00Z'}],next:null},
    {results:[movement],next:cursor+'&after=b'},
  ]) {
    const [status,data] = await probe({input:query,rows:[bank],pages:[page,{results:[],next:null}]});
    assert.deepEqual([status,data],[502,{code:'transactions'}]);
  }
  const pages = [{results:[movement,{...movement,id:'zero',amount:0}],next:null}];
  const [, {packet}] = await probe({input:query,rows:[bank],pages});
  assert.deepEqual([packet.zero,packet.rows.length],[1,1]);
});

test('Pluggy: confirmação exige titular e validação no banco sem nova leitura da API', async () => {
  const input={...query,action:'import',packet:{},choices:{}};
  assert.deepEqual(await probe({input,id:item}),[403,{code:'forbidden'},1]);
  assert.deepEqual(await probe({input}),[200,{code:'expired'},2]);
});

test('Regras pessoais: sessão, titular, campos de edição e revisão obrigatórios',async()=>{
  const rule={account:'1',kind:'Despesa',term:'Farmácia',category:'Saúde',revision:4,ticket:'fake'};
  assert.deepEqual(await probe({input:{action:'rules'}}),[200,{code:'rules',rules:[]},2]);
  for(const action of ['save_rule','delete_rule','correct']) {
    const input={...rule,action,entry:'of:1',title:'Compra',labels:[]};
    assert.deepEqual(await probe({input,auth:false}),[401,{code:'session'},0]);
    assert.deepEqual(await probe({input,id:item}),[403,{code:'forbidden'},1]);
    assert.deepEqual(await probe({input:{...input,revision:-1}}),[400,{code:'invalid_rule'},1]);
    assert.deepEqual(await probe({input}),[200,{code:'saved'},2]);
  }
  assert.deepEqual(await probe({input:{...rule,action:'correct'}}),[400,{code:'invalid_rule'},1]);
});

test('Regras pessoais: palavras inteiras e regra explícita antes de palavra-chave e histórico',()=>{
  for (const term of ['PIX','  ', '42','12345','Pagamento via PIX','Compra','TED']) assert.equal(validRule(term),false);
  assert.equal(ruleMatches('uber','Uberlândia'),false);
  assert.equal(ruleMatches('Uber eats','Pagamento','ÚBER * EATS SP'),true);
  assert.equal(ruleMatches('uber eats','Uber','Eats'),false);
  const row={key:'k',title:'Uber Eats',cents:-1,day:'2026-12-24',group:'Food',
    rule:{term:'uber eats',category:'Compras'}};
  const tags=[{name:'Transporte',kind:'Despesa',keyword:'Uber'},{name:'Compras',kind:'Despesa'}];
  const entries=[{id:'of:1',account:'1',kind:'Despesa',title:'Uber Eats',at:Date.now(),category:'Transporte',cents:150}];
  const [review]=reviewBankRows([row],'1',entries,tags);
  assert.equal(review.category,'Compras');
  assert.equal(review.source,'Regra pessoal · uber eats');
  tags[1].archived=true;
  assert.equal(reviewBankRows([row],'1',entries,tags)[0].category,'Transporte');
});

test('Pluggy: regra do titular precede categoria bancária e sinaliza candidato manual', () => {
  const rows=[{key:'a',day:'2026-10-01',title:'Café',cents:-200,group:'Food'}];
  const entries=[{id:'1',account:'local',kind:'Despesa',title:'Lanche',cents:200,at:new Date(2026,9,1).getTime()}];
  const tags=[{kind:'Despesa',name:'Alimentação'},{kind:'Despesa',name:'Lazer',keyword:'cafe'}];
  const [row]=reviewBankRows(rows,'local',entries,tags);
  assert.equal(row.match,'Lanche');
  assert.equal(row.category,'Lazer');
  assert.equal(reviewBankRows(rows,'local',[],tags.slice(0,1))[0].category,'Alimentação');
  assert.equal(reviewBankRows(rows,'other',entries,tags)[0].match,undefined);
});

test('Categorias: distingue finalidade, estabelecimento, operação e ausência de sinal', () => {
  const tags = ['Alimentação','Compras','Moradia','Transporte','Lazer'].map(name => ({name,kind:'Despesa'}));
  const samples = [
    ['Salary', 1, {}, 'Salário'],
    ['Transfer - PIX', 1, {title:'Rendimento da conta'}, 'Rendimentos'],
    ['Transfer - PIX', -1, {merchant:'Drogaria Central'}, 'Saúde'],
    ['Same person transfer - PIX', 1, {}, 'Pix recebidos'],
    ['Transfer - PIX', -1, {title:'Pix enviado a João'}, 'Pix enviados'],
    ['Transfer - TED', -1, {}, 'Transferências enviadas'],
    ['Gas Stations', -1, {}, 'Transporte'],
    ['Eating out', -1, {}, 'Alimentação'],
    ['Groceries', -1, {}, 'Alimentação'],
    ['Video streaming', -1, {}, 'Assinaturas'],
    ['Bank fees', -1, {}, 'Tarifas e juros'],
    ['Income taxes', -1, {}, 'Impostos'],
    ['Credit card payment', -1, {}, 'Fatura de cartão'],
    ['', 1, {operation:'RENDIMENTO_APLIC_FINANCEIRA'}, 'Rendimentos'],
    ['', -1, {title:'Mercado Pago'}, 'Outros'],
    ['', -1, {title:'UBER EATS'}, 'Alimentação'],
    ['', -1, {categoryId:'05080000'}, 'Transferências enviadas'],
    ['', 1, {}, 'Outros'],
  ];
  const rows=samples.map(([group,cents,extra],i)=>({group,cents,key:String(i),title:'Movimento',...extra}));
  const result=reviewBankRows(rows,'1',[],tags);
  assert.deepEqual(result.map(r=>r.category),samples.map(s=>s[3]));
  assert.equal(result[3].own,true);
});

test('Pluggy: resolve categoria recebida apenas como ID e preserva códigos desconhecidos', async () => {
  const results=['05080000','99999999'].map(id=>({...movement,id,categoryId:id,category:null}));
  const [status,{packet}]=await probe({input:query,rows:[bank],pages:[{results,next:null}]});
  assert.equal(status,200);
  assert.equal(packet.rows[0].group,'Transfer - TED');
  assert.equal(packet.rows[1].group,'');
  assert.equal(packet.rows[1].categoryId,'99999999');
});

test('Categorias: respeita nomes existentes, histórico, arquivamento e tipo', () => {
  const tags=[{name:'Saude',kind:'Despesa',archived:true},{name:'Salário',kind:'Despesa'}];
  assert.ok(!bankOptions(tags,'Despesa').includes('Saúde'));
  assert.ok(!bankOptions(tags,'Receita').includes('Salário'));
  const row={group:'Pharmacy',cents:-1,title:'Drogaria'};
  assert.equal(reviewBankRows([row],'1',[],tags)[0].category,'Outros');
  const previous={id:'of:1',kind:'Despesa',account:'1',title:row.title,category:'Pessoal',at:Date.now(),cents:10};
  assert.equal(reviewBankRows([row],'1',[previous],[{name:'Pessoal',kind:'Despesa'}])[0].category,'Pessoal');
});

test('Categorias: resumo por grupo acompanha correção e exclusão sem contar ignorados', () => {
  const rows=reviewBankRows([1,2,3].map(key=>({key:String(key),title:'Sem sinal',group:'Unknown',cents:-10})),'1',[],[]);
  const result=bankSummary(rows,{'1':'Saúde','2':''});
  assert.equal(result.percent,'50,0');
  assert.equal(result.count,2);
  assert.deepEqual(result.groups,[['Unknown',{count:2,others:1}]]);
  assert.equal(bankSummary([],{}).percent,'0,0');
});

test('Automação: apenas o titular pode ativar e o destino vem do ambiente', async () => {
  const input={action:'enable',account:'local',url:'https://other.invalid'};
  assert.deepEqual(await probe({input}),[200,{code:'automation',enabled:true,signed:false},2]);
  assert.deepEqual(await probe({input,id:item}),[403,{code:'forbidden'},1]);
  assert.deepEqual(await probe({input:{action:'claim'}}),[400,{code:'invalid'},1]);
});

test('Diagnóstico do proprietário usa destino e evento fixos, sem consultar banco ou gravar avisos', async () => {
  const input = { action: 'test_webhook', url: 'https://other.invalid', event: 'item/updated', itemId: item };
  assert.deepEqual(await probe({input,id:item}), [403,{code:'forbidden'},1]);
  assert.deepEqual(await probe({input}), [200,{code:'signature_missing'},1]);
  const secret = 'whsec_' + 'e'.repeat(64);
  const env = value => key => key === 'PLUGGY_WEBHOOK_SECRET' ? value : vars[key];
  for (const match of [true, false]) {
    const statuses = [];
    const calls = [];
    const req = new Request(vars.SUPABASE_URL, {
      method: 'POST', headers: { authorization: 'Bearer personal' }, body: JSON.stringify(input),
    });
    const result = await check(req, env(secret), async (url, opts) => {
      if (url === vars.SUPABASE_URL + '/auth/v1/user') return Response.json({ id: owner });
      calls.push(url);
      const event = JSON.parse(opts.body);
      assert.equal(event.event, 'meubolso/test');
      assert.equal(event.itemId, undefined);
      const res = await sync(new Request(url, opts), env(match ? secret : 'whsec_' + 'a'.repeat(64)),
        async dest => { calls.push(dest); throw Error(); });
      statuses.push(res.status);
      return res;
    });
    assert.deepEqual(calls, Array(2).fill(vars.SUPABASE_URL + '/functions/v1/pluggy-sync'));
    assert.deepEqual(statuses.sort(), match ? [202,401] : [401,401]);
    assert.equal((await result.json()).code, match ? 'webhook_ok' : 'signature_failed');
  }
});

test('Webhook: exige corpo original assinado, prazo e item correto, sem seguir links', async () => {
  const secret='whsec_'+'1'.repeat(64);
  const extra='00000000-0000-4000-8000-000000000012';
  const env=key=>key==='PLUGGY_WEBHOOK_SECRET'?secret:key==='PLUGGY_EXTRA_ITEMS'?JSON.stringify({Nubank:extra}):vars[key];
  const body=JSON.stringify({itemId:item,eventId:'event',event:'item/updated',url:'https://other.invalid'});
  const now=Math.floor(Date.now()/1000);
  const calls=[];
  async function deliver(payload,stamp=now,raw=payload) {
    const sig=createHmac('sha256',secret).update(stamp+'.'+raw).digest('hex');
    const req=new Request('https://db.invalid',{method:'POST',body:payload,
      headers:{'X-Pluggy-Signature':'t='+stamp+',v1='+sig}});
    return (await sync(req,env,async(url,options)=>{
      if(url.endsWith('/pluggy_passport_items')) return Response.json([]);
      calls.push([url,JSON.parse(options.body)]);
      return Response.json({code:'received'});
    })).status;
  }
  assert.equal(await deliver(body,now-301),401);
  assert.equal(await deliver(body+' ',now,body),401);
  assert.equal(await deliver(body.replace(item,owner)),202);
  assert.equal(calls.length,0);
  assert.equal(await deliver(body),202);
  assert.equal(calls.length,1);
  assert.equal(calls[0][0],'https://db.invalid/rest/v1/rpc/pluggy_auto');
  assert.equal(calls[0][1].p_op,'event');
  assert.deepEqual(Object.keys(calls[0][1].p_args),['id']);
  assert.match(calls[0][1].p_args.id,/^[a-f0-9]{64}$/);
  assert.equal(await deliver(body.replace(item,extra)),202);
  assert.equal(calls.length,2);
  assert.notEqual(calls[1][1].p_args.id,calls[0][1].p_args.id);
  assert.match(calls[1][1].p_args.source,/^[a-f0-9]{64}$/);
  assert.ok(!JSON.stringify(calls).includes(extra));
});

test('Cron: recusa ticket inválido e aceita um único ciclo com conta e revisão do banco', async () => {
  const req=()=>new Request('https://db.invalid',{method:'POST',headers:{'x-job-ticket':owner}});
  const env=key=>vars[key];
  const denied=await sync(req(),env,async()=>Response.json({code:'denied'}));
  assert.equal(denied.status,401);
  const hash=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(bank.id))).toString('hex');
  let finished;
  const res=await sync(req(),env,async(url,opts)=>{
    const args=opts.body && JSON.parse(opts.body);
    if(url.endsWith('/pluggy_auto')){
      if(args.p_op==='claim') return Response.json({code:'claimed',account:'local',revision:12});
      finished=args.p_args;
      return Response.json({code:'imported',count:1});
    }
    if(url.endsWith('/pluggy_statement')) return Response.json({hash});
    if(url.endsWith('/pluggy_claim')||url.endsWith('/pluggy_verified')) return Response.json(true);
    if(url.endsWith('/auth')) return Response.json({apiKey:'private'});
    if(url.endsWith('/items/'+item)) return Response.json(connected);
    if(url.includes('/accounts?')) return Response.json({results:[bank]});
    if(url.includes('/v2/transactions?')) return Response.json({results:[movement],next:null});
    throw Error('unexpected request');
  });
  assert.equal(res.status,200);
  assert.equal(finished.revision,12);
  assert.equal(finished.report.rows[0].suggested,'Alimentação');
  assert.deepEqual(await res.json(),{code:'processed'});
});

test('Cron: distingue atualização, consentimento, erro parcial e encerramento concorrente', async () => {
  const hash = Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(bank.id))).toString('hex');
  for (const [state,outcome,error,status,code] of [
    ['UPDATING',null,'retry',202,'deferred'],
    ['LOGIN_ERROR',null,'connection',202,'deferred'],
    ['UPDATED','partial','failed',202,'deferred'],
    ['UPDATED','retry',undefined,202,'deferred'],
    ['UPDATED','denied',undefined,401,'denied'],
  ]) {
    const finishes = [];
    const req = new Request(vars.SUPABASE_URL,{method:'POST',headers:{'x-job-ticket':owner}});
    const res = await sync(req,key=>vars[key],async(url,opts)=>{
      if (url.endsWith('/pluggy_auto')) {
        const args = JSON.parse(opts.body);
        if (args.p_op==='claim') return Response.json({code:'claimed',account:'local',revision:12});
        finishes.push(args.p_args);
        return Response.json({code:args.p_args.error ?? outcome});
      }
      if (url.endsWith('/pluggy_statement')) return Response.json({hash});
      if (url.endsWith('/pluggy_claim') || url.endsWith('/pluggy_verified')) return Response.json(true);
      if (url.endsWith('/auth')) return Response.json({apiKey:'private'});
      if (url.endsWith('/items/'+item)) return Response.json({...connected,status:state});
      if (url.includes('/accounts?')) return Response.json({results:[bank]});
      if (url.includes('&after=')) return new Response(null,{status:503});
      if (url.includes('/v2/transactions?')) return Response.json({results:[movement],next:outcome==='partial'?cursor:null});
      throw Error('unexpected');
    });
    assert.deepEqual([res.status,await res.json()],[status,{code}]);
    assert.equal(finishes.length,1);
    assert.equal(finishes[0].error,error);
    assert.equal(!!finishes[0].report,!error);
  }
});

test('Cron: item adicional usa somente sua conexão e nunca recorre ao Mercado Pago se faltar configuração',async()=>{
  const extra='00000000-0000-4000-8000-000000000022';
  const digest=async id=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id))).toString('hex');
  const source=await digest(extra), hash=await digest(bank.id);
  for(const configured of [true,false,'passport']){
    const called=[];
    let finish;
    const env=key=>key==='PLUGGY_EXTRA_ITEMS' && configured===true?JSON.stringify({Nubank:extra}):vars[key];
    const req=new Request(vars.SUPABASE_URL,{method:'POST',headers:{'x-job-ticket':owner}});
    const res=await sync(req,env,async(url,opts)=>{
      called.push(url);
      if(url.endsWith('/pluggy_auto')){
        const args=JSON.parse(opts.body);
        if(args.p_op==='claim') return Response.json({code:'claimed',account:'nu',revision:7});
        finish=args.p_args;
        return Response.json({code:'current'});
      }
      if(url.endsWith('/pluggy_passport_items')) return Response.json(configured==='passport'?[{institution:'Santander',item:extra}]:[]);
      if(url.endsWith('/pluggy_statement')) return Response.json({source,hash});
      if(url.endsWith('/pluggy_claim')||url.endsWith('/pluggy_verified')) return Response.json(true);
      if(url.endsWith('/auth')) return Response.json({apiKey:'private'});
      if(url.endsWith('/items/'+extra)) return Response.json({...connected,id:extra});
      if(url.includes('/accounts?itemId='+extra)) return Response.json({results:[{...bank,itemId:extra}]});
      if(url.includes('/v2/transactions?')) return Response.json({results:[],next:null});
      throw Error('unexpected');
    });
    assert.ok(!called.some(url=>url.includes(item)));
    assert.equal(res.status,configured?200:202);
    if(configured) assert.equal(finish.report.hash,hash);
    else {
      assert.equal(finish.error,'connection');
      assert.equal(called.some(url=>url.includes('api.pluggy.ai')),false);
    }
  }
});
