import test from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../supabase/functions/pluggy-check/index.ts';
import { sync } from '../supabase/functions/pluggy-sync/index.ts';
import { createHmac } from 'node:crypto';
import { combineTransfers, importedFor, transferGroups } from '../src/domain/bank-transfers.ts';
import { balance, totals } from '../src/domain/ledger.ts';
import { validRule, ruleMatches } from '../src/domain/bank-rules.ts';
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

async function probe({ id = owner, result = connected, claim = true, auth = true, config = vars, input = {}, rows = [], pages = [] } = {}) {
  const calls = [];
  const request = new Request('https://db.invalid', {
    method: 'POST', headers: auth ? { authorization: 'Bearer personal' } : {},
    body: JSON.stringify({ owner: item, itemId: owner, ...input }),
  });
  const response = await check(request, key => config[key], async (url, opts) => {
    calls.push(url);
    assert.equal(opts.redirect, 'error');
    if (url.endsWith('/auth/v1/user')) return Response.json({ id });
    if (url.endsWith('/pluggy_claim')) return Response.json(claim);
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
        hash: Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(bank.id))).toString('hex'),
      });
      if (args.p_mode === 'commit') return Response.json({code:'expired'});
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
    if (url === 'https://api.pluggy.ai/accounts?itemId=' + item + '&type=BANK') {
      return Response.json({ results: rows });
    }
    if (url.endsWith('/pluggy_preview')) {
      const args = JSON.parse(opts.body);
      assert.equal(args.p_owner, owner);
      return Response.json(args.p_rows.map(({ hash }) => ({ hash, token: 'preview', account: null })));
    }
    if (url === 'https://api.pluggy.ai/auth') {
      assert.deepEqual(JSON.parse(opts.body), { clientId: 'client', clientSecret: 'private' });
      return Response.json({ apiKey: 'sensitive' });
    }
    if (url === 'https://api.pluggy.ai/items/' + item) {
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
  const env=key=>key==='PLUGGY_WEBHOOK_SECRET'?secret:vars[key];
  const body=JSON.stringify({itemId:item,eventId:'event',event:'item/updated',url:'https://other.invalid'});
  const now=Math.floor(Date.now()/1000);
  const calls=[];
  async function deliver(payload,stamp=now,raw=payload) {
    const sig=createHmac('sha256',secret).update(stamp+'.'+raw).digest('hex');
    const req=new Request('https://db.invalid',{method:'POST',body:payload,
      headers:{'X-Pluggy-Signature':'t='+stamp+',v1='+sig}});
    return (await sync(req,env,async(url,options)=>{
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
