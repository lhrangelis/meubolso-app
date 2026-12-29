import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('PostgreSQL: isolamento por titular, referências, atomicidade e conflitos', async () => {
  const db = new PGlite();
  try {
    const a = '00000000-0000-4000-8000-000000000001',
      b = '00000000-0000-4000-8000-000000000002';
    await db.exec(`create role service_role bypassrls;create role anon; create role authenticated; create schema auth; grant usage on schema auth to authenticated;
 create table auth.users(id uuid primary key); insert into auth.users values ('${a}'),('${b}');
 create function auth.uid() returns uuid language sql stable as $$select current_setting('request.jwt.claim.sub',true)::uuid$$;`);
    await db.exec(
      (
        await readFile(
          'supabase/migrations/20261221144210_financas_initial.sql',
          'utf8',
        )
      ).trim(),
    );
    const migrate = async () =>
      db.exec(
        (
          await readFile(
            'supabase/migrations/20261221165404_categorias_pessoais.sql',
            'utf8',
          )
        ).trim(),
      );
    const read = async () =>
      (await db.query('select public.financas_read() as data')).rows[0].data;
    const write = (revision, resource, row, remove = false) =>
      db.query('select public.financas_write($1,$2,$3,$4)', [
        revision,
        resource,
        JSON.stringify(row),
        remove,
      ]);
    await db.exec('set role anon');
    await assert.rejects(read(), { code: '42501' });
    await db.exec(
      `reset role;set role authenticated;set request.jwt.claim.sub='${a}'`,
    );
    await write(0, 'accounts', { id: '1', name: 'Conta A', opening: 100000 });
    await write(1, 'accounts', { id: '2', name: 'Reserva', opening: 0 });
    const transfer = {
      id: 'abc',
      kind: 'Transferência',
      title: 'Reserva',
      account: '1',
      destination: '2',
      category: 'Outros',
      cents: 4500,
      booked: '2026-01-01',
    };
    await write(2, 'entries', transfer);
    await write(3, 'goals', {
      id: '1',
      name: 'Viagem',
      target: 1000,
      saved: 0,
    });
    await write(4, 'budgets', {
      month: 24300,
      category: 'Outros',
      ceiling: 5000,
    });
    await assert.rejects(write(4, 'entries', transfer), /revision_conflict/);
    await db.exec('reset role');
    await migrate();
    await db.exec('set role authenticated');
    const snapshot = async () =>
      (await db.query('select public.financas_snapshot() as data')).rows[0]
        .data;
    const category = (rev, from, to) =>
      db.query('select public.financas_category($1,$2,$3)', [rev, from, to]);
    assert.equal((await snapshot()).entries.length, 1);
    await category(5, null, 'Saúde');
    await assert.rejects(category(6, null, 'saúde'), { code: '23505' });
    await assert.rejects(
      category(6, 'Outros', 'Outro nome'),
      /invalid_category/,
    );
    await write(6, 'entries', {
      ...transfer,
      id: 'ex',
      kind: 'Despesa',
      category: 'Saúde',
      destination: null,
    });
    await write(7, 'budgets', {
      month: 24300,
      category: 'Saúde',
      ceiling: 10000,
    });
    await category(8, 'Saúde', 'Farmácia');
    const after = await snapshot();
    assert.deepEqual(after.custom, ['Farmácia']);
    assert.equal(after.entries.find((e) => e.id === 'ex').category, 'Farmácia');
    assert.equal(
      after.budgets.find((b) => b.ceiling === 10000).category,
      'Farmácia',
    );
    await assert.rejects(write(6, 'entries', transfer), /revision_conflict/);
    await db.exec(`set request.jwt.claim.sub='${b}'`);
    assert.deepEqual(await read(), {
      revision: 0,
      accounts: [],
      goals: [],
      budgets: [],
      entries: [],
    });
    await assert.rejects(
      db.exec(`insert into financas.accounts values ('${a}','9','Outro',0)`),
      { code: '42501' },
    );
    await write(0, 'accounts', { id: '1', name: 'Conta B', opening: 0 });
    assert.deepEqual((await snapshot()).custom, []);
    await assert.rejects(
      write(1, 'entries', {
        ...transfer,
        category: 'Farmácia',
        destination: null,
        kind: 'Despesa',
      }),
      { code: '23503' },
    );
    await assert.rejects(write(1, 'entries', transfer), { code: '23503' });
    assert.equal((await read()).revision, 1);
    await db.exec('delete from financas.entries');
    await db.exec(`set request.jwt.claim.sub='${a}'`);
    assert.equal((await read()).entries.length, 2);
    await write(9, 'entries', { id: 'ex' }, true);
    await write(10, 'entries', { id: 'abc' }, true);
    assert.equal((await read()).entries.length, 0);
    await db.exec('reset role');
    await db.exec(
      (
        await readFile(
          'supabase/migrations/20261221200814_referencia_e_planejamento.sql',
          'utf8',
        )
      ).trim(),
    );
    await db.exec('set role authenticated');
    const dated = {
      id: '2',
      name: 'Reserva',
      opening: -50,
      opened: '2026-01-02',
    };
    await write(11, 'accounts', dated);
    await assert.rejects(write(12, 'entries', transfer), /before_opening/);
    await write(12, 'entries', { ...transfer, booked: dated.opened });
    await assert.rejects(
      write(13, 'accounts', { ...dated, opened: '2026-01-03' }),
      /before_opening/,
    );
    await assert.rejects(
      write(13, 'accounts', { id: '2' }, true),
      /missing_record/,
    );
    await write(13, 'budgets', { month: 24300, category: 'Farmácia' }, true);
    await write(14, 'goals', {
      id: '1',
      name: 'Viagem',
      target: 1000,
      saved: 0,
      archived: true,
    });
    await write(15, 'accounts', { id: '3', name: 'Vazia', opening: 0 });
    await write(16, 'accounts', { id: '3' }, true);
    await db.exec('reset role');
    await db.exec(
      await readFile('supabase/migrations/20261223181656_evolucao.sql', 'utf8'),
    );
    await db.exec('set role authenticated');
    const result = await snapshot();
    assert.equal(result.accounts.length, 2);
    assert.equal(result.accounts[1].opened, dated.opened);
    assert.equal(result.accounts[1].opening, -50);
    assert.equal(result.goals[0].archived, true);
    assert.equal(result.budgets.length, 1);
    assert.equal(result.revision, 17);
    await write(17, 'accounts', {
      ...result.accounts[0],
      archived: true,
      institution: 'Inter',
    });
    assert.equal((await snapshot()).accounts[0].institution, 'Inter');
    await write(18, 'tags', {
      name: 'Freela',
      kind: 'Receita',
      keyword: 'pix',
    });
    await write(19, 'tags', {
      name: 'Projeto',
      parent: 'Freela',
      kind: 'Receita',
    });
    await assert.rejects(write(20, 'tags', { name: 'Freela' }, true));
    await assert.rejects(
      write(20, 'accounts', { ...result.accounts[1], archived: true }),
      /last_account/,
    );
    const account = result.accounts[1].id;
    await write(20, 'cards', {
      id: 'k',
      name: 'Azul',
      account,
      brand: 'Visa',
      ceiling: 500,
      closing: 20,
      due: 5,
    });
    const purchase = {
      id: 'p',
      title: 'Teste',
      kind: 'Despesa',
      category: 'Outros',
      cents: 300,
      account,
      booked: '2030-02-01',
      pending: true,
      card: 'k',
      bill: '2030-03-05',
    };
    await assert.rejects(
      write(
        21,
        'batch',
        [purchase, { ...purchase, id: 'q' }].map((row) => ({
          resource: 'entries',
          row,
        })),
      ),
      /invalid_card/,
    );
    await write(21, 'entries', purchase);
    const invoice = { card: 'k', bill: purchase.bill };
    await write(22, 'invoice', { ...invoice, action: 'close' });
    await assert.rejects(write(23, 'entries', purchase), /closed_invoice/);
    await write(23, 'invoice', { ...invoice, action: 'open' });
    await write(24, 'invoice', { ...invoice, action: 'close' });
    await write(25, 'invoice', {
      ...invoice,
      action: 'pay',
      date: '2030-03-05',
    });
    assert.equal(
      (await snapshot()).entries.find((e) => e.id === 'p').pending,
      false,
    );
    const goal = {
      id: '1',
      name: 'Reserva',
      account,
      target: 500,
      deadline: '2031-01-01',
    };
    await write(26, 'goals', { ...goal, saved: 150 });
    await write(27, 'goals', { ...goal, saved: 90 });
    assert.deepEqual(
      (await snapshot()).goals[0].history.map((h) => h.delta),
      [150, -60],
    );
    const income = {
      account,
      title: 'Pix',
      cents: 150,
      kind: 'Receita',
      category: 'Projeto',
      booked: '2030-02-12',
      pending: true,
    };
    await write(
      28,
      'batch',
      ['r1', 'r2'].map((id) => ({
        resource: 'entries',
        row: { ...income, id },
      })),
    );
    assert.equal((await snapshot()).revision, 30);
    await write(30, 'tags', {
      previous: 'Freela',
      name: 'Serviços',
      kind: 'Receita',
    });
    assert.equal(
      (await snapshot()).tags.find((t) => t.name === 'Projeto').parent,
      'Serviços',
    );
    await assert.rejects(write(31, 'tags', { name: 'Projeto' }, true));
    await assert.rejects(
      write(31, 'entries', {
        ...income,
        id: 'r3',
        account: result.accounts[0].id,
      }),
      /archived_account/,
    );
    await write(
      31,
      'batch',
      ['r1', 'r2'].map((id) => ({
        resource: 'entries',
        row: { ...income, id, category: 'Serviços' },
      })),
    );
    await write(33, 'tags', { name: 'Projeto' }, true);
    await write(34, 'tags', {
      previous: 'Serviços',
      name: 'Serviços',
      kind: 'Receita',
      archived: true,
    });
    await assert.rejects(
      write(35, 'entries', { ...income, id: 'r3', category: 'Serviços' }),
      /archived_category/,
    );
    await db.exec('reset role');
    await db.exec(
      await readFile(
        'supabase/migrations/20261223181659_fluxo_local.sql',
        'utf8',
      ),
    );
    await db.exec('set role authenticated');
    await write(35, 'labels', { id: 'tag', name: 'Viagem' });
    const replay = async () =>
      db.query(
        "select public.financas_sync(36,'00000000-0000-4000-8000-000000000003',$1,auth.uid()) as revision",
        [
          JSON.stringify([
            {
              row: {
                ...purchase,
                bill: '2030-04-05',
                id: 'new',
                labels: ['tag'],
              },
            },
          ]),
        ],
      );
    await replay();
    await replay();
    await assert.rejects(
      db.query(
        'select public.financas_sync(36,gen_random_uuid(),$1,auth.uid())',
        [JSON.stringify([{ row: purchase }])],
      ),
      /revision_conflict/,
    );
    await assert.rejects(
      db.query('select public.financas_sync(37,gen_random_uuid(),$1,$2)', [
        JSON.stringify([{ row: purchase }]),
        b,
      ]),
      /wrong_owner/,
    );
    assert.equal((await snapshot()).revision, 37);
    assert.deepEqual((await snapshot()).links.new, ['tag']);
    await write(37, 'settle', {
      card: 'k',
      items: [{ id: 'new', day: '2030-02-12', cash: 80, credit: 20 }],
    });
    await assert.rejects(
      write(38, 'settle', {
        card: 'k',
        items: [{ id: 'new', day: '2030-02-12', cash: 201, credit: 0 }],
      }),
    );
    assert.equal(
      (await snapshot()).entries.find((e) => e.id === 'new').applied,
      80,
    );
    await write(38, 'labels', { id: 'tag' }, true);
    assert.deepEqual((await snapshot()).links, {});
    await db.exec(
      `reset role; alter table auth.users add column email text,add column email_confirmed_at timestamptz;update auth.users set email=case when id='${a}' then 'a@test.dev' else 'b@test.dev' end,email_confirmed_at=now();`,
    );
    await db.exec(
      await readFile(
        'supabase/migrations/20261223181702_espacos_alertas.sql',
        'utf8',
      ),
    );
    await db.exec(
      await readFile(
        'supabase/migrations/20261223181838_indices_e_vinculos.sql',
        'utf8',
      ),
    );
    await db.exec(await readFile('supabase/migrations/20261224220931_pluggy_infra.sql', 'utf8'));
    const claim = () => db.query('select public.pluggy_claim($1) as ok', [a]);
    const verify = (owner, hash) =>
      db.query('select public.pluggy_verified($1,$2) as ok', [owner, hash]);
    for (const role of ['anon', 'authenticated']) {
      await db.exec('set role ' + role);
      await assert.rejects(claim(), { code: '42501' });
      await assert.rejects(verify(a, 'a'.repeat(64)), { code: '42501' });
      await assert.rejects(db.query('select * from pluggy.connections'), { code: '42501' });
    }
    await db.exec('set role service_role');
    assert.equal((await claim()).rows[0].ok, true);
    assert.equal((await claim()).rows[0].ok, false);
    assert.equal((await verify(a, 'a'.repeat(64))).rows[0].ok, true);
    assert.equal((await verify(a, 'b'.repeat(64))).rows[0].ok, false);
    await assert.rejects(verify(b, 'a'.repeat(64)), { code: '23505' });
    await db.exec('reset role');
    await db.exec(await readFile('supabase/migrations/20261224222404_pluggy_contas.sql', 'utf8'));
    await db.exec(await readFile('supabase/migrations/20261224224516_pluggy_extrato.sql', 'utf8'));
    await db.exec(await readFile('supabase/migrations/20261224230851_pluggy_categorias.sql', 'utf8'));
    await db.exec(await readFile('supabase/migrations/20261224235201_pluggy_automatico.sql', 'utf8'));
    await db.exec(await readFile('supabase/migrations/20261225050147_pluggy_gestao.sql', 'utf8'));
    await db.exec(await readFile('supabase/migrations/20261225051414_pluggy_transferencias.sql', 'utf8'));
    await db.exec(await readFile('supabase/migrations/20261225052223_pluggy_regras.sql', 'utf8'));
    await db.exec(await readFile('supabase/migrations/20261225054345_pluggy_conciliacao.sql', 'utf8'));
    const preview = async (owner, hash) => (await db.query(
      'select public.pluggy_preview($1,$2) as rows',
      [owner, JSON.stringify([{ hash: hash.repeat(64), cents: -255 }])],
    )).rows[0].rows[0];
    const link = async (token, account, revision, cents = -255) => (await db.query(
      'select public.pluggy_link($1,$2,$3,$4,$5,$6,$7) as result',
      [a, 'a'.repeat(64), token, cents, revision, account, 'Mercado Pago'],
    )).rows[0].result;
    for (const role of ['anon', 'authenticated']) {
      await db.exec('set role ' + role);
      await assert.rejects(preview(a, 'c'), { code: '42501' });
      await assert.rejects(link(b, '1', 0), { code: '42501' });
    }
    await db.exec('reset role; begin');
    const before = (await db.query('select revision,opening from financas.profiles join financas.accounts using(owner) where owner=$1 and id=$2',[a,'2'])).rows[0];
    await db.exec('set role service_role');
    const first = await preview(a, 'c');
    assert.equal(await link(first.token, '2', before.revision, 100), 'expired');
    assert.equal(await link(first.token, '2', -1), 'conflict');
    assert.equal(await link(first.token, '2', before.revision), 'linked_ok');
    assert.equal(await link(first.token, '2', before.revision), 'expired');
    assert.equal((await preview(a, 'c')).account, '2');
    const second = await preview(a, 'd');
    assert.equal(await link(second.token, '2', Number(before.revision)+1), 'linked');
    assert.equal(await link(second.token, null, Number(before.revision)+1), 'linked_ok');
    await db.exec('reset role');
    const linked = (await db.query('select id,opening from financas.accounts where owner=$1 and synced',[a])).rows;
    assert.equal(linked.find(r => r.id === '2').opening, before.opening);
    assert.equal(Number(linked.find(r => r.id !== '2').opening), -255);
    const fresh = linked.find(r => r.id !== '2').id;
    const rev = Number(before.revision) + 2;
    const run = async (mode, packet, choices = {}, v = rev, user = a) =>
      (await db.query('select public.pluggy_statement($1,$2,$3,$4,$5,$6,$7) as result',
        [user, 'a'.repeat(64), fresh, v, mode, packet, choices])).rows[0].result;
    const key = '3'.repeat(64);
    const input = {hash:'d'.repeat(64),from:'2026-09-26',to:'2026-12-24',balance:-255,rows:[
      {key,day:'2026-12-01',title:'Café',cents:-1000},
      {key:'4'.repeat(64),day:'2026-12-02',title:'Pix',cents:1500},
    ]};
    const choices = {opening:-755,[key]:{category:'Saúde'},['4'.repeat(64)]:{category:'Pix recebidos'}};
    const rules = async (op='rules',args={},user=a) => (await db.query(
      'select public.pluggy_rules($1,$2,$3,$4) as data',[user,'a'.repeat(64),op,args])).rows[0].data;
    await db.exec('set role authenticated');
    await db.exec('savepoint denied');
    await assert.rejects(rules(), {code:'42501'});
    await db.exec('rollback to denied');
    await assert.rejects(run('preview',input), {code:'42501'});
    await db.exec('rollback to denied');
    await db.exec('set role service_role');
    assert.equal((await run('lookup',{}, {},rev,b)).code,'binding');
    assert.equal((await run('lookup',{})).hash,input.hash);
    const {packet} = await run('preview',input);
    assert.equal(packet.rows.length,2);
    const newCategories = async () => (await db.query(
      "select name,kind from financas.categories where owner=$1 and name in ('Saúde','Pix recebidos','Assinaturas') order by name",[a],
    )).rows;
    await db.exec('reset role');
    assert.deepEqual(await newCategories(),[]);
    await db.exec('set role service_role; savepoint kinds');
    await assert.rejects(run('commit',packet,{...choices,[key]:{category:'Salário'}}),/category/);
    await db.exec('rollback to kinds');
    assert.equal((await run('commit',{...packet,balance:10},choices)).code,'expired');
    assert.equal((await run('commit',packet,{...choices,opening:20})).code,'conflict');
    assert.equal((await rules('rules',{},b)).code,'binding');
    assert.equal((await run('commit',packet,{...choices,[key]:{category:'Saúde',remember:'Pix'}})).code,'invalid_rule');
    assert.deepEqual((await rules()).rules,[]);
    await db.exec('savepoint remember');
    assert.equal((await run('commit',packet,{...choices,[key]:{category:'Saúde',remember:'Café'}})).count,2);
    assert.equal((await rules()).rules[0].term,'cafe');
    await db.exec('rollback to remember');
    assert.equal((await run('commit',packet,choices)).count,2);
    assert.equal((await run('commit',packet,choices)).code,'conflict');
    const next = (await run('preview',input,{},rev+1)).packet;
    assert.equal(next.known,2);
    assert.equal(next.rows.length,0);
    const changed = {...input,rows:[{...input.rows[0],cents:-999}]};
    assert.equal((await run('preview',changed,{},rev+1)).code,'changed');
    const reconcile=async (report,v=rev+1)=>run('reconcile',report,{},v);
    assert.equal((await reconcile(input,rev)).code,'conflict');
    assert.equal((await reconcile({...input,hash:'f'.repeat(64)})).code,'binding');
    assert.equal((await reconcile({...input,from:'2025-01-01'})).code,'transactions');
    const clean=await reconcile(input);
    assert.deepEqual([clean.matched,clean.skipped,clean.packet,clean.issues],[2,0,null,[]]);
    assert.equal((await reconcile({...input,from:'2026-12-03',rows:[]})).issues.length,0);
    const problems=await reconcile(changed);
    assert.deepEqual(problems.issues.map(i=>i.type),['missing','changed']);
    assert.equal(problems.issues[1].bankCents,-999);
    assert.equal(problems.issues[1].cents,-1000);
    assert.equal(problems.packet,null);
    assert.equal(JSON.stringify(problems).includes(key),false);
    assert.equal((await reconcile({...input,rows:[{...input.rows[0],day:'2026-12-02'},input.rows[1]]})).issues[0].bankDay,'2026-12-02');
    const more = Array.from({length:196},(_,i)=>({
      key:(i+100).toString(16).padStart(64,'0'), day:'2026-12-03',
      title:'Compra de teste', cents:i%2 ? 120 : -120,
    }));
    const mixed=await reconcile({...input,rows:more});
    assert.equal(mixed.unreviewable,196);
    assert.equal(mixed.packet,null);
    const batch = (await reconcile({...input,rows:[...input.rows,...more]})).packet;
    assert.equal(batch.known,2);
    assert.equal(batch.rows.length,196);
    await reconcile(input);
    assert.equal(batch.first,false);
    const decisions=Object.fromEntries(more.map((t,i)=>[t.key,i<2 ? {skip:true} : {category:'Outros'}]));
    decisions.opening=-755;
    const broken={...decisions,[more[2].key]:{category:'Assinaturas'},[more[4].key]:{category:'inexistente'}};
    await db.exec('savepoint batch');
    await assert.rejects(run('commit',batch,broken,rev+1),/category/);
    await db.exec('rollback to batch');
    assert.equal((await run('commit',batch,decisions,rev+1)).count,194);
    const reconciled=await reconcile({...input,rows:[...input.rows,...more]},rev+2);
    assert.deepEqual([reconciled.matched,reconciled.skipped,reconciled.issues],[196,2,[]]);
    const again=(await run('preview',{...input,rows:more},{},rev+2)).packet;
    assert.equal(again.known,196);
    assert.equal(again.rows.length,0);
    await db.exec('reset role');
    assert.deepEqual(await newCategories(), [
      {name:'Pix recebidos',kind:'Receita'}, {name:'Saúde',kind:'Despesa'},
    ]);
    const totals = (await db.query(`select opening, opened::text,
      opening+sum(case when kind='Receita' then cents else -cents end) as total
      from financas.accounts a join financas.entries e on a.owner=e.owner and a.id=e.account
      where a.owner=$1 and a.id=$2 group by opening,opened`, [a,fresh])).rows[0];
    assert.equal(Number(totals.total),-255);
    assert.equal(totals.opened,'2026-09-26');
    await db.query("update financas.entries set category='Outros' where owner=$1 and account=$2",[a,fresh]);
    await db.exec('savepoint protected');
    await assert.rejects(db.query('update financas.entries set cents=99 where owner=$1 and account=$2',[a,fresh]),/bank_entry/);
    await db.exec('rollback to protected');
    const auto = async (op,args={}) => (await db.query(
      'select public.pluggy_auto($1,$2,$3,$4) as result',
      [a,'a'.repeat(64),op,args])).rows[0].result;
    await db.exec('savepoint automation; set role authenticated');
    await assert.rejects(auto('enable'),{code:'42501'});
    await db.exec('rollback to automation; set role service_role');
    const config = {account:fresh,url:'https://example.supabase.co'};
    assert.equal((await auto('status')).enabled,false);
    assert.equal((await auto('enable',config)).enabled,true);
    await db.exec('reset role');
    await db.exec(await readFile('supabase/migrations/20261225063430_pluggy_instituicoes.sql', 'utf8'));
    await db.exec(await readFile('supabase/migrations/20261225102839_pluggy_avisos.sql', 'utf8'));
    await db.exec(await readFile('supabase/migrations/20261225103307_pluggy_revisao_avisos.sql', 'utf8'));
    await db.exec(`create schema cron;
      create table cron.job(jobid bigint,jobname text,schedule text);
      insert into cron.job values(1,'meubolso-pluggy','*/5 * * * *');
      create function cron.alter_job(bigint,schedule text) returns void language sql as
        $$update cron.job set schedule=$2 where jobid=$1$$;`);
    await db.exec(await readFile('supabase/migrations/20261227191232_pluggy_importacao_automatica.sql', 'utf8'));
    await db.exec(await readFile('supabase/migrations/20261227192929_pluggy_primeira_importacao.sql', 'utf8'));
    await db.exec(`create schema vault;
      create table vault.secrets(id uuid default gen_random_uuid(),secret text);
      create view vault.decrypted_secrets as select id,secret as decrypted_secret from vault.secrets;
      create function vault.create_secret(text) returns uuid language sql as
        $$insert into vault.secrets(secret) values($1) returning id$$;`);
    await db.exec(await readFile('supabase/migrations/20261227202814_pluggy_passport.sql', 'utf8'));
    await db.exec(await readFile('supabase/migrations/20261227224026_pluggy_conectar_importar.sql', 'utf8'));
    await db.exec(await readFile('supabase/migrations/20261227225343_pluggy_reconectar_importar.sql', 'utf8'));
    assert.equal((await db.query('select schedule from cron.job')).rows[0].schedule,'* * * * *');
    const notices=async(ids=[])=> (await db.query('select public.financas_bank_notices($1) as data',[ids])).rows[0].data;
    const asUser=async id=>db.exec(`set role authenticated;set request.jwt.claim.sub='${id}'`);
    const subscribe=async enabled=>db.query("select public.financas_alert_settings('android','ExpoPushToken[test]','[]',$1)",[enabled]);
    await asUser(a);
    assert.deepEqual(await notices(),[]);
    await subscribe(true);
    await db.exec('reset role');
    await db.exec('savepoint multi; set role service_role');
    const sources=async()=> (await db.query('select public.pluggy_sources($1,$2) as data',[a,'a'.repeat(64)])).rows[0].data;
    assert.equal((await sources()).find(s=>s.account===fresh).source,'a'.repeat(64));
    assert.equal((await auto('status',config)).enabled,true);
    const secondHash='f'.repeat(64);
    const acctHash='8'.repeat(64);
    await db.exec('savepoint passport');
    const passport='00000000-0000-4000-8000-000000000019';
    const institution='Santander';
    const offer=(await db.query(`select public.pluggy_preview($1,jsonb_build_array(jsonb_build_object(
      'source',encode(sha256(convert_to($2,'UTF8')),'hex'),'institution',$3::text,'hash',$4::text,'cents',30000))) as rows`,
      [a,passport,institution,acctHash])).rows[0].rows[0];
    const linkPassport=async id=>(await db.query('select public.pluggy_link_passport($1,$2,$3,$4,$5,$6,$7,$8,$9) as result',
      [a,'a'.repeat(64),offer.token,30000,rev+2,null,institution,config.url,id])).rows[0].result;
    const registered=async()=> (await db.query('select public.pluggy_passport_items($1,$2) as items',[a,'a'.repeat(64)])).rows[0].items;
    const connect=async()=> (await db.query('select public.pluggy_connect($1,$2,$3,$4,$5,$6,$7,$8,$9) as job',
      [a,'a'.repeat(64),offer.token,30000,rev+2,null,institution,config.url,passport])).rows[0].job;
    await db.exec('savepoint instant; set role authenticated');
    await assert.rejects(connect(),{code:'42501'});
    await db.exec('rollback to instant');
    const firstJob=await connect();
    assert.equal(firstJob.code,'sync_queued');
    assert.equal((await connect()).code,'expired');
    const syncResult=async()=> (await sources()).find(s=>s.account===firstJob.account).sync;
    assert.equal(await syncResult(),'waiting');
    const claimed=await auto('claim',{ticket:firstJob.ticket});
    assert.equal(claimed.account,firstJob.account);
    await db.exec('reset role; delete from pluggy.statement_checks; set role service_role');
    const immediate={ticket:firstJob.ticket,revision:claimed.revision,report:{...input,hash:acctHash,balance:30000}};
    assert.equal((await auto('finish',immediate)).count,2);
    assert.equal((await auto('finish',immediate)).code,'denied');
    assert.equal(await syncResult(),'imported');
    await asUser(a);
    assert.equal((await notices())[0].kind,'imported');
    await db.exec('rollback to instant');
    assert.equal(await linkPassport(a),'expired');
    assert.deepEqual(await registered(),[]);
    assert.equal(await linkPassport(passport),'sync_queued');
    assert.deepEqual(await registered(),[{institution,item:passport}]);
    const accountId=(await sources()).find(s=>s.institution===institution).account;
    assert.equal((await auto('disconnect',{account:accountId,revision:rev+3,mode:'keep',count:0})).code,'disconnected');
    assert.deepEqual(await registered(),[]);
    await db.exec('reset role');
    assert.equal((await db.query('select * from vault.secrets')).rows.length,0);
    await db.exec('rollback to passport');
    const offered=(await db.query('select public.pluggy_preview($1,$2) as rows',
      [a,JSON.stringify([{institution:'Nubank',source:secondHash,hash:acctHash,cents:30000}])])).rows[0].rows[0];
    const autoLink=async(cents=30000)=> (await db.query('select public.pluggy_link_auto($1,$2,$3,$4,$5,$6,$7,$8) as result',
      [a,'a'.repeat(64),offered.token,cents,rev+2,null,'Conta Nu',config.url])).rows[0].result;
    await db.exec('savepoint auto_link; set role authenticated');
    await assert.rejects(autoLink(),{code:'42501'});
    await db.exec('rollback to auto_link');
    assert.equal(await autoLink(29999),'expired');
    assert.equal(await autoLink(),'sync_queued');
    assert.equal(await autoLink(),'expired');
    const initialSync={...config,account:(await sources()).find(s=>s.institution==='Nubank').account};
    assert.equal((await auto('status',initialSync)).enabled,true);
    assert.equal((await auto('pause',initialSync)).enabled,false);
    assert.equal((await auto('enable',initialSync)).enabled,true);
    await db.exec('reset role; delete from pluggy.statement_checks; set role service_role');
    const initialJob=async report=>{
      await db.exec('reset role');
      const {ticket}=(await db.query('update pluggy.automation set ticket=gen_random_uuid(),dispatched=now(),claimed=false where account=$1 returning ticket',[initialSync.account])).rows[0];
      await db.exec('set role service_role');
      const {revision}=await auto('claim',{ticket});
      return auto('finish',{ticket,revision,report});
    };
    const firstStatement={...input,hash:acctHash,balance:30000};
    await db.exec('savepoint manual_before_import; reset role');
    await db.query(`insert into financas.entries(owner,id,title,cents,kind,category,account,booked)
      values($1,'manual-before-import','Manual',10,'Receita','Outros',$2,'2026-12-05')`,[a,initialSync.account]);
    assert.equal((await initialJob(firstStatement)).code,'review');
    await db.exec('reset role');
    assert.equal(Number((await db.query('select opening from financas.accounts where owner=$1 and id=$2',
      [a,initialSync.account])).rows[0].opening),30000);
    await db.exec('rollback to manual_before_import');
    await db.exec('savepoint no_movements');
    assert.equal((await initialJob({...firstStatement,rows:[]})).code,'current');
    assert.equal((await initialJob({...firstStatement,balance:30500})).count,2);
    await db.exec('rollback to no_movements');
    assert.equal((await initialJob(firstStatement)).count,2);
    assert.equal((await initialJob(firstStatement)).code,'current');
    await db.exec('reset role');
    const initialAccount=(await db.query('select opening,seed_balance from financas.accounts f join pluggy.automation j on f.id=j.account and f.owner=j.owner where f.owner=$1 and f.id=$2',[a,initialSync.account])).rows[0];
    assert.equal(Number(initialAccount.opening),29500);
    assert.equal(initialAccount.seed_balance,null);
    await db.exec('rollback to auto_link');
    const created=(await db.query('select public.pluggy_link($1,$2,$3,$4,$5,$6,$7) as result',
      [a,'a'.repeat(64),offered.token,30000,rev+2,null,'Conta Nu'])).rows[0].result;
    assert.equal(created,'linked_ok');
    const nu=(await sources()).find(s=>s.institution==='Nubank');
    assert.equal(nu.source,secondHash);
    const nuConfig={...config,account:nu.account};
    assert.equal((await auto('enable',nuConfig)).code,'ineligible');
    assert.equal((await auto('status',nuConfig)).enabled,false);
    const nuStatement=async(mode,report,decisions)=> (await db.query(
      'select public.pluggy_statement($1,$2,$3,$4,$5,$6,$7) as result',
      [a,'a'.repeat(64),nu.account,rev+3,mode,report,decisions])).rows[0].result;
    assert.equal((await nuStatement('lookup',null,null)).source,secondHash);
    assert.equal((await nuStatement('preview',input,null)).code,'binding');
    const nuPacket=(await nuStatement('preview',{...input,hash:acctHash,balance:30000},null)).packet;
    assert.equal((await nuStatement('commit',nuPacket,{...choices,opening:29500})).count,2);
    await asUser(a);
    const [manual]=await notices();
    assert.deepEqual([manual.kind,manual.quantity,manual.account],['manual',2,nu.account]);
    assert.equal((await db.query("select * from financas.alerts where kind='bank'")).rows.length,0);
    await db.exec('set role service_role');
    assert.equal((await auto('enable',nuConfig)).enabled,true);
    assert.equal((await auto('pause')).code,'ineligible');
    await auto('event',{id:'1'.repeat(64),source:secondHash});
    assert.ok((await auto('status',nuConfig)).event);
    assert.equal((await auto('status',config)).event,null);
    assert.equal((await auto('pause',nuConfig)).enabled,false);
    assert.equal((await auto('status',config)).enabled,true);
    await auto('enable',nuConfig);
    await db.exec(`reset role; create schema net;
      create function net.http_post(url text,headers jsonb,body jsonb,timeout_milliseconds int)
      returns bigint language sql as $$select 1::bigint$$;
      update pluggy.checks set attempted_at=now();
      select pluggy.dispatch();`);
    assert.equal((await db.query('select count(*)::int n from pluggy.automation where ticket is not null')).rows[0].n,0);
    await db.exec(`update pluggy.checks set attempted_at=now()-interval '2 minutes';
      select pluggy.dispatch();
      select pluggy.dispatch();`);
    const dispatched=(await db.query('select account,ticket from pluggy.automation where ticket is not null')).rows;
    assert.equal(dispatched.length,1);
    const sentJob=dispatched[0];
    await db.exec('set role service_role');
    assert.equal((await auto('claim',{ticket:sentJob.ticket})).account,sentJob.account);
    await auto('finish',{ticket:sentJob.ticket,error:'retry'});
    assert.equal((await auto('status',sentJob)).runs.length,1);
    assert.equal((await auto('status',{account:sentJob.account===fresh?nu.account:fresh})).runs.length,0);
    assert.equal((await auto('disconnect',{account:nu.account,revision:rev+4,mode:'keep',count:2})).code,'disconnected');
    assert.equal((await auto('status',config)).enabled,true);
    await db.exec('rollback to multi; set role service_role');
    await auto('event',{id:'a'.repeat(64)});
    await auto('event',{id:'a'.repeat(64)});
    await db.exec('reset role');
    assert.equal((await db.query('select count(*)::int n from pluggy.events')).rows[0].n,1);
    const startJob = async () => {
      await db.exec('reset role');
      const {ticket}=(await db.query('update pluggy.automation set ticket=gen_random_uuid(),dispatched=now(),claimed=false returning ticket')).rows[0];
      await db.exec('set role service_role');
      const {revision,code}=await auto('claim',{ticket});
      assert.equal(code,'claimed');
      assert.equal((await auto('claim',{ticket})).code,'denied');
      return {ticket,revision};
    };
    const all={...input,rows:[...input.rows,...more]};
    const checkJob=async report=>auto('finish',{...await startJob(),report});
    assert.equal((await checkJob(all)).code,'retry');
    await db.exec('reset role; delete from pluggy.statement_checks');
    assert.equal((await checkJob(all)).code,'current');
    await asUser(a);
    assert.equal((await notices()).length,0);
    assert.equal((await checkJob({...all,balance:0})).code,'review');
    assert.equal((await checkJob(input)).code,'review');
    await asUser(a);
    const [attention]=await notices();
    assert.deepEqual([attention.kind,attention.seen],['review',false]);
    assert.equal((await notices()).length,1);
    await subscribe(true);
    const queuedBank=async()=> (await db.query("select count(*)::int n from financas.alerts where kind='bank'")).rows[0].n;
    assert.equal(await queuedBank(),1);
    await asUser(b);
    assert.deepEqual(await notices([attention.id]),[]);
    await asUser(a);
    assert.equal((await notices())[0].seen,false);
    assert.equal((await notices([attention.id]))[0].seen,true);
    assert.equal(await queuedBank(),0);
    await db.exec('savepoint repeat_review; reset role');
    await db.exec("update pluggy.automation set last_event=clock_timestamp()");
    assert.equal((await checkJob(input)).code,'review');
    assert.equal((await checkJob(input)).code,'review');
    await asUser(a);
    assert.equal((await notices()).filter(n=>!n.seen && n.kind==='review').length,1);
    await db.exec('reset role; delete from financas.bank_notices');
    assert.equal((await checkJob(input)).code,'review');
    await asUser(a);
    assert.equal((await notices())[0].kind,'review');
    await db.exec("reset role; update financas.bank_notices set created_at=now()-interval '25 hours'; update pluggy.automation set last_event=null");
    assert.equal((await checkJob(input)).code,'review');
    await asUser(a);
    assert.equal((await notices()).length,2);
    await db.exec('rollback to repeat_review');
    await db.exec('set role service_role;savepoint consent_alert');
    for(let i=0;i<2;i++) await db.query('select public.pluggy_consent_notice($1,$2)',[a,'a'.repeat(64)]);
    await asUser(a);
    assert.equal((await notices()).filter(n=>n.account===fresh && n.kind==='consent').length,1);
    await subscribe(false);
    assert.equal(await queuedBank(),0);
    await db.exec('reset role');
    await db.query("select pluggy.add_notice($1,$2,'manual',1) from generate_series(1,35)",[a,fresh]);
    await asUser(a);
    assert.equal((await notices()).length,30);
    await db.exec('rollback to consent_alert');
    const extra={key:'f'.repeat(64),title:'Café novo',day:'2026-12-04',cents:-1000,suggested:'Alimentação'};
    const freshBatch={...input,balance:-1255,rows:[...all.rows,extra]};
    await db.exec('savepoint personalize');
    const rule={account:fresh,kind:'Despesa',term:'Uber',category:'Alimentação',revision:rev+2};
    assert.equal((await rules('save_rule',{...rule,revision:rev})).code,'conflict');
    assert.equal((await rules('save_rule',{...rule,kind:'Receita'})).code,'invalid_rule');
    assert.equal((await rules('save_rule',rule)).code,'saved');
    const specific={...rule,term:'Úber Eats',category:'Saúde',revision:rev+3};
    assert.equal((await rules('save_rule',specific)).code,'saved');
    const testPreview=async change=>(await run('preview',{...input,rows:[{...extra,...change}]},{},rev+4)).packet;
    assert.equal((await testPreview({title:'Uberlândia'})).rows[0].rule,undefined);
    assert.equal((await testPreview({title:'Uber Eats',cents:1000})).rows[0].rule,undefined);
    assert.equal((await testPreview({title:'Uber * viagens'})).rows[0].rule.category,'Alimentação');
    const merchant={merchant:'UBER*EATS Brasil'};
    const check=await testPreview(merchant);
    assert.deepEqual(check.rows[0].rule,{category:'Saúde',term:'uber eats'});
    assert.equal((await run('commit',check,{opening:-755,[extra.key]:{category:'Alimentação',remember:'Uber Eats'}},rev+4)).code,'rule_exists');
    await db.exec('reset role; delete from pluggy.statement_checks');
    assert.equal((await checkJob({...freshBatch,rows:[...all.rows,{...extra,...merchant}]})).count,1);
    await db.exec('reset role');
    const ruleEntry=async()=> (await db.query("select id,title,category from financas.entries where owner=$1 and account=$2 and booked='2026-12-04'",[a,fresh])).rows[0];
    const saved=await ruleEntry();
    assert.equal(saved.category,'Saúde');
    await db.exec('set role service_role');
    assert.equal((await rules('correct',{...rule,entry:saved.id,term:'Café novo',title:'Café editado',labels:[],revision:rev+5})).code,'saved');
    assert.equal((await rules('delete_rule',{...rule,revision:rev+6})).code,'saved');
    assert.equal((await rules()).rules.length,2);
    await db.exec('reset role');
    assert.equal((await ruleEntry()).title,'Café editado');
    assert.equal((await ruleEntry()).category,'Alimentação');
    await db.exec('rollback to personalize');
    await db.exec('savepoint own_transfers');
    const own={key:'9'.repeat(64),title:'Pix mesma titularidade',day:'2026-12-05',cents:55,own:true};
    const posted={...freshBatch,balance:-1200,rows:[...all.rows,{...extra,day:'2026-12-01'},own]};
    assert.equal((await checkJob({...posted,balance:-1201})).code,'review');
    await db.exec('savepoint manual_overlap; reset role');
    await db.query(`insert into financas.entries(owner,id,title,cents,kind,category,account,booked)
      values($1,'manual-pix','Pix',55,'Receita','Outros',$2,'2026-12-05')`,[a,fresh]);
    assert.equal((await checkJob({...posted,balance:-1145})).code,'review');
    await db.exec('reset role');
    assert.equal((await db.query('select review_reason from pluggy.automation')).rows[0].review_reason,'duplicate');
    await db.exec('rollback to manual_overlap');
    assert.equal((await checkJob(posted)).count,2);
    assert.equal((await checkJob(posted)).code,'current');
    await db.exec('reset role');
    const credit=await db.query("select category from financas.entries where owner=$1 and account=$2 and cents=55",[a,fresh]);
    assert.deepEqual(credit.rows,[{category:'Transferências recebidas'}]);
    await db.exec('rollback to own_transfers');
    const interrupted=await startJob();
    assert.equal((await auto('pause')).enabled,false);
    assert.equal((await auto('finish',{...interrupted,report:freshBatch})).code,'denied');
    await auto('enable',config);
    assert.equal((await checkJob(freshBatch)).count,1);
    assert.equal((await auto('status')).result,'imported');
    await asUser(a);
    const [synced]=await notices();
    assert.deepEqual([synced.kind,synced.quantity,synced.seen],['imported',1,false]);
    assert.equal(await queuedBank(),1);
    await db.exec('set role service_role');
    assert.equal((await checkJob(freshBatch)).code,'current');
    const runs=(await auto('status')).runs;
    assert.deepEqual(runs.slice(0,2).map(r=>[r.result,r.count]),[['current',0],['imported',1]]);
    for(let i=0;i<5;i++) await auto('finish',{...await startJob(),error:'failed'});
    assert.equal((await auto('status')).runs.length,10);
    await asUser(a);
    assert.equal((await notices()).filter(n=>n.kind==='failed').length,1);
    await db.exec('set role service_role');
    const job=await startJob();
    await db.exec('reset role; savepoint pairs');
    const debit=(await db.query("select id from financas.entries where owner=$1 and account=$2 and booked='2026-12-04'",[a,fresh])).rows[0].id;
    await db.query(`insert into financas.entries(owner,id,title,cents,kind,category,account,booked)
      values($1,'deposit','Pix',1000,'Receita','Outros','2','2026-12-04'),
            ($1,'wrong-day','Pix',1000,'Receita','Outros','2','2026-12-05'),
            ($1,'same','Pix',1000,'Receita','Outros',$2,'2026-12-04'),
            ($1,'wrong-amount','Pix',999,'Receita','Outros','2','2026-12-04')`,[a,fresh]);
    const pair=async (op='pair',dst='deposit',v=rev+3)=> (await db.query(
      'select public.pluggy_transfer($1,$2,$3,$4,$5,$6) as code',[a,'a'.repeat(64),op,v,debit,dst])).rows[0].code;
    await db.exec('set role authenticated; savepoint private_pairs');
    await assert.rejects(pair(),{code:'42501'});
    await db.exec('rollback to private_pairs; set role service_role');
    for(const id of ['wrong-day','wrong-amount','same']) assert.equal(await pair('pair',id),'invalid');
    assert.equal(await pair('pair','deposit',rev),'conflict');
    assert.equal(await pair(),'ok');
    assert.equal(await pair('pair','deposit',rev+4),'conflict');
    await db.exec(`set role authenticated; set request.jwt.claim.sub='${a}'`);
    const pairMap=async()=> (await db.query("select public.financas_snapshot()->'pairs' as pairs")).rows[0].pairs;
    assert.deepEqual(await pairMap(),{[debit]:'deposit'});
    const months=async()=> (await db.query("select public.financas_months('2026-12-04','2026-12-04',$1)->'months' as months",[fresh])).rows[0].months;
    assert.deepEqual(await months(),[{month:24323,income:1000,spent:0}]);
    await db.exec(`set request.jwt.claim.sub='${b}'`);
    assert.deepEqual(await pairMap(),{});
    await db.exec('reset role; savepoint immutable_pair');
    await assert.rejects(db.query("update financas.entries set cents=1 where id='deposit'"),/paired_transfer/);
    await db.exec('rollback to immutable_pair; set role service_role');
    assert.equal(await pair('unpair','deposit',rev+4),'ok');
    await db.exec(`set role authenticated; set request.jwt.claim.sub='${a}'`);
    assert.deepEqual(await pairMap(),{});
    assert.equal((await months())[0].spent,1000);
    await db.exec('set role service_role');
    assert.equal(await pair('pair','deposit',rev+5),'ok');
    assert.equal((await auto('disconnect',{account:fresh,revision:rev+6,mode:'erase',count:197,opening:-1255})).code,'disconnected');
    await db.exec('reset role; set constraints all immediate');
    assert.equal((await db.query('select count(*)::int as n from financas.transfer_pairs')).rows[0].n,0);
    assert.equal((await db.query("select count(*)::int as n from financas.entries where id='deposit'")).rows[0].n,1);
    await db.exec('rollback to pairs; set role service_role');
    const keep={account:fresh,revision:rev+3,mode:'keep',count:197};
    assert.equal((await auto('disconnect',{...keep,revision:rev})).code,'conflict');
    assert.equal((await auto('disconnect',{...keep,count:196})).code,'conflict');
    assert.equal((await auto('disconnect',keep)).code,'disconnected');
    assert.equal((await auto('finish',{...job,report:freshBatch})).code,'denied');
    assert.equal((await auto('enable',config)).code,'ineligible');
    assert.equal((await run('lookup',{}, {},rev+4)).code,'binding');
    const restore={account:fresh,revision:rev+4,cents:-255};
    await db.exec('savepoint restore_now');
    const reconnectNow=async token=>(await db.query('select public.pluggy_connect($1,$2,$3,$4,$5,$6,$7,$8,$9) as data',
      [a,'a'.repeat(64),token,-255,rev+4,fresh,null,config.url,null])).rows[0].data;
    assert.equal((await reconnectNow((await preview(a,'c')).token)).code,'linked');
    const restored=await reconnectNow((await preview(a,'d')).token);
    assert.equal(restored.code,'sync_queued');
    const resumed=await auto('claim',{ticket:restored.ticket});
    assert.equal((await auto('finish',{ticket:restored.ticket,revision:resumed.revision,report:freshBatch})).code,'current');
    assert.equal((await auto('status',config)).enabled,true);
    await db.exec('reset role');
    assert.equal((await db.query("select count(*)::int n from financas.entries where account=$1 and id like 'of:%'",[fresh])).rows[0].n,197);
    await db.exec('rollback to restore_now');
    assert.equal((await auto('reconnect',{...restore,token:(await preview(a,'c')).token})).code,'expired');
    assert.equal((await auto('reconnect',{...restore,token:(await preview(a,'d')).token})).code,'linked_ok');
    assert.equal((await auto('status')).enabled,false);
    assert.equal((await run('preview',freshBatch,{},rev+5)).packet.rows.length,0);
    const erase={...keep,mode:'erase',revision:rev+5};
    assert.equal((await auto('disconnect',{...erase,opening:0})).code,'conflict');
    await db.exec('reset role');
    await db.query("insert into financas.entries(owner,id,title,cents,kind,category,account,booked) values($1,'manual-test','Manual',100,'Despesa','Outros',$2,current_date)",[a,fresh]);
    await db.exec('set role service_role');
    assert.equal((await auto('disconnect',{...erase,opening:-1255})).code,'disconnected');
    await db.exec('reset role; set constraints all immediate');
    assert.deepEqual((await db.query('select id from financas.entries where owner=$1 and account=$2',[a,fresh])).rows,[{id:'manual-test'}]);
    const detached=(await db.query('select synced,opening from financas.accounts where owner=$1 and id=$2',[a,fresh])).rows[0];
    assert.equal(detached.synced,false);
    assert.equal(Number(detached.opening),-1255);
    await db.exec(`reset role; create schema if not exists net;
      create table net.sent(url text,headers jsonb);
      create or replace function net.http_post(url text,headers jsonb,body jsonb,timeout_milliseconds int)
      returns bigint language sql as $$insert into net.sent values($1,$2) returning 1::bigint$$;
      create function cron.schedule(text,text,text) returns bigint language sql as $$select 1::bigint$$;`);
    await db.exec(await readFile('supabase/migrations/20261228001255_push_android.sql', 'utf8'));
    await db.exec(await readFile('supabase/migrations/20261228002532_push_recibos.sql', 'utf8'));
    await db.exec(await readFile('supabase/migrations/20261229120000_push_destino.sql', 'utf8'));
    await db.exec(`savepoint push_test; set role authenticated; set request.jwt.claim.sub='${a}';
      select public.financas_alert_settings('phone','ExpoPushToken[test]','[]',true);
      select public.financas_push_test('phone');
      select public.financas_alert_settings('phone','ExpoPushToken[test]','[]',true);`);
    assert.equal((await db.query("select count(*)::int n from financas.alerts where kind='test'")).rows[0].n,1);
    await db.exec('reset role; select financas.wake_push(); update financas.alerts set at_time=now(); savepoint target');
    await assert.rejects(db.exec('select financas.wake_push()'), /push_target_missing/);
    await db.exec('rollback to target');
    assert.equal((await db.query('select * from net.sent')).rows.length,0);
    assert.equal((await db.query("select count(*)::int n from financas.alerts where kind='test'")).rows[0].n,1);
    for (const url of ['http://homolog.supabase.co','https://homolog.supabase.co/','https://homolog.supabase.co.evil.test']) {
      await assert.rejects(db.query('insert into financas.push_target(url) values($1)',[url]), { code: '23514' });
      await db.exec('rollback to target');
    }
    for (const role of ['anon','authenticated']) {
      await db.exec('set role '+role);
      await assert.rejects(db.query('select * from financas.push_target'), { code: '42501' });
      await db.exec('rollback to target');
    }
    const retarget=url=>db.query(`insert into financas.push_target(url) values($1)
      on conflict(id) do update set url=excluded.url`,[url]);
    await retarget('https://producao.supabase.co');
    await retarget('https://homolog.supabase.co');
    await db.exec('select financas.wake_push()');
    const wake=(await db.query("select ticket from financas.push_wake")).rows[0];
    const outgoing=(await db.query('select url,headers from net.sent')).rows;
    assert.deepEqual(outgoing.map(x=>x.url),['https://homolog.supabase.co/functions/v1/meubolso-push']);
    assert.equal(outgoing[0].headers['x-push-ticket'],wake.ticket);
    await db.exec('set role service_role');
    const claimPush=async()=> (await db.query('select public.financas_push_claim($1) ok',[wake.ticket])).rows[0].ok;
    assert.equal(await claimPush(),true);
    assert.equal(await claimPush(),false);
    const receipts=async(op,items=[])=> (await db.query('select public.financas_push_receipts($1,$2) as data',
      [op,JSON.stringify(items)])).rows[0].data;
    await receipts('store',[{id:'ticket',token:'ExpoPushToken[test]'}]);
    assert.deepEqual(await receipts('pending'),[]);
    await db.exec("reset role; update financas.push_receipts set next_check=now(); set role service_role");
    assert.deepEqual(await receipts('pending'),['ticket']);
    await receipts('finish',[{id:'ticket',status:'DeviceNotRegistered'}]);
    await db.exec('reset role');
    assert.equal((await db.query("select count(*)::int n from financas.bank_devices where device='phone'")).rows[0].n,0);
    await db.exec('rollback to push_test; set role service_role');
    await db.exec('rollback to automation');
    await db.exec('rollback');
    await db.exec('set role authenticated');
    await assert.rejects(db.query('select * from financas.invites'), {
      code: '42501',
    });
    const space = async (op, p = {}) =>
      (
        await db.query('select public.financas_space($1,$2) as data', [
          op,
          JSON.stringify(p),
        ])
      ).rows[0].data;
    const workspace = (await space('create', { name: 'Casa' })).spaces[0].id;
    await space('link', { workspace, account });
    await space('link', { workspace, card: 'k' });
    await space('link', { workspace, month: 24300, category: 'Outros' });
    await space('invite', { workspace, email: 'B@test.dev' });
    await assert.rejects(space('accept', { workspace }), /invalid_invite/);
    await db.exec(
      "select public.financas_alerts('phone','ExpoPushToken[test]',jsonb_build_array(jsonb_build_object('kind','week','at',now()+interval '2 days')))",
    );
    await db.exec(`set request.jwt.claim.sub='${b}'`);
    assert.equal(
      (await db.query('select * from financas.alerts')).rows.length,
      0,
    );
    await assert.rejects(
      db.query('select public.financas_dispatch(gen_random_uuid(),false)'),
      { code: '42501' },
    );
    await db.exec(
      "reset role; update financas.alerts set at_time=now()-interval '1 minute'; set role service_role",
    );
    const { dispatch } = await import('../supabase/dispatch.mjs');
    const worker = {
      rpc: async (_, args) =>
        (
          await db.query('select public.financas_dispatch($1,$2) as data', [
            args.batch_id,
            args.done,
          ])
        ).rows[0],
    };
    let sent = 0;
    const mock = async (_, options) => {
      const messages = JSON.parse(options.body);
      assert.equal(messages[0].data.owner, a);
      assert.equal(messages[0].data.kind, 'week');
      sent += messages.length;
      return { ok: true, json: async () => ({ data: [{ status: 'ok' }] }) };
    };
    await dispatch(worker, mock, 'test');
    await dispatch(worker, mock, 'test');
    assert.equal(sent, 1);
    await db.exec('reset role; set role authenticated');
    assert.equal((await space('list')).pending.length, 1);
    assert.equal(
      (await db.query('select * from financas.links')).rows.length,
      0,
    );
    await assert.rejects(space('link', { workspace, account }), /membership/);
    const shared = (await space('accept', { workspace })).spaces[0];
    assert.equal(shared.resources.length, 3);
    assert.equal(shared.resources.find((r) => r.category).value, 5000);
    assert.equal(shared.resources.find((r) => r.card).value, 300);
    assert.equal(shared.admin, false);
    await assert.rejects(
      space('invite', { workspace, email: 'c@test.dev' }),
      /admin_only/,
    );
    await db.exec(`set request.jwt.claim.sub='${a}'`);
    await space('remove', { workspace, member: b });
    await db.exec(`set request.jwt.claim.sub='${b}'`);
    assert.equal((await space('list')).spaces.length, 0);
    await db.exec(`set request.jwt.claim.sub='${a}'`);
    const annual = async () =>
      (
        await db.query(
          "select public.financas_months('2030-01-01','2030-12-31') as data",
        )
      ).rows[0].data.months;
    assert.equal((await annual())[0].spent, 580);
    await db.exec(`set request.jwt.claim.sub='${b}'`);
    await assert.rejects(
      write(1, 'accounts', { id: '1' }, true),
      /last_account/,
    );
    assert.equal((await snapshot()).accounts.length, 1);
    assert.deepEqual(await annual(), []);
    assert.deepEqual((await snapshot()).cards, []);
    assert.ok(!(await snapshot()).tags.some((t) => t.name === 'Serviços'));
  } finally {
    await db.close();
  }
});
