import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { deleteWith, passwordProof } from '../src/domain/account-deletion.ts';

const a = '00000000-0000-4000-8000-000000000001',
  b = '00000000-0000-4000-8000-000000000002';

async function database() {
  const db = new PGlite();
  await db.exec(`create role service_role bypassrls; create role anon; create role authenticated;
    create schema auth; grant usage on schema auth to authenticated;
    create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz default now());
    insert into auth.users values('${a}','A@test.dev'),('${b}','b@test.dev');
    create function auth.jwt() returns jsonb language sql stable as
      $$select nullif(current_setting('request.jwt.claims',true),'')::jsonb$$;
    create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
    create schema cron; create table cron.job(jobid serial,jobname text,schedule text);
    create function cron.schedule(text,text,text) returns bigint language sql as
      $$insert into cron.job(jobname,schedule) values($1,$2) returning jobid::bigint$$;
    create function cron.alter_job(bigint,schedule text) returns void language sql as
      $$update cron.job set schedule=$2 where jobid=$1$$;
    create schema net; create function net.http_post(url text,headers jsonb,body jsonb,timeout_milliseconds int)
      returns bigint language sql as $$select 1::bigint$$;
    create schema vault; create table vault.secrets(id uuid default gen_random_uuid(),secret text);
    create view vault.decrypted_secrets as select id,secret as decrypted_secret from vault.secrets;
    create function vault.create_secret(text) returns uuid language sql as
      $$insert into vault.secrets(secret) values($1) returning id$$;`);
  for (const file of (await readdir('supabase/migrations')).sort()) {
    const sql = await readFile('supabase/migrations/' + file, 'utf8');
    await db.exec(sql.replace(/^create extension .*$/gm, ''));
  }
  return db;
}

test('Exclusão: exige entrada recente e apaga tudo do titular sem tocar nos dados de outra pessoa', async () => {
  const db = await database();
  try {
    const login = async (sub, amr = [{ method: 'password', timestamp: Date.now() / 1000 }]) => {
      await db.exec('reset role');
      await db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({ sub, amr })]);
      await db.exec('set role authenticated');
    };
    const space = async (op, p = {}) =>
      (await db.query('select public.financas_space($1,$2) d', [op, JSON.stringify(p)])).rows[0].d;
    const write = (rev, resource, row) =>
      db.query('select public.financas_write($1,$2,$3)', [rev, resource, JSON.stringify(row)]);
    for (const owner of [a, b]) {
      await login(owner);
      await write(0, 'accounts', { id: '1', name: 'Conta', opening: 100000 });
      await write(1, 'accounts', { id: '2', name: 'Reserva', opening: 0 });
      await write(2, 'cards', { id: 'k', name: 'Cartão', brand: 'Visa', ceiling: 1000, closing: 5, due: 10, account: '1' });
      await write(3, 'goals', { id: 'g', name: 'Viagem', target: 1000, saved: 0, account: '1' });
      await write(4, 'budgets', { month: 24300, category: 'Outros', ceiling: 5000 });
      await write(5, 'labels', { id: 'casa', name: 'Casa' });
      await db.exec('reset role');
      await db.query(`insert into financas.entries(owner,id,title,cents,kind,category,account,destination,booked)
        values($1,'e1','Gasto',100,'Despesa','Outros','1',null,current_date),
          ($1,'e2','Entrada',100,'Receita','Outros','2',null,current_date),
          ($1,'e3','Reserva',100,'Transferência','Outros','1','2',current_date)`, [owner]);
      const hash = (owner === a ? 'a' : 'b').repeat(64);
      const q = (sql, ...rest) => db.query(sql, [owner, ...rest]);
      await q('insert into financas.transaction_tags(owner,entry,tag) select owner,\'e1\',id from financas.tags where owner=$1');
      await q("insert into financas.transfer_pairs(owner,outgoing,incoming) values($1,'e1','e2')");
      await q('insert into pluggy.connections(owner,item_hash) values($1,$2)', hash);
      await q("insert into pluggy.account_links(owner,account,external_hash,source_hash) values($1,'1',$2,$2)", hash);
      await q("insert into pluggy.movements(owner,account,external_hash,entry,booked,cents) values($1,'1',$2,'e1',current_date,-100)", hash);
      await q("insert into pluggy.automation(owner,account,destination,enabled) values($1,'1','https://teste.supabase.co',true)");
      await q("insert into pluggy.category_rules(owner,account,kind,term,category) values($1,'1','Despesa','loja','Outros')");
      await q("insert into pluggy.passport_items(owner,source_hash,institution,secret_id) values($1,$2,'Banco',vault.create_secret($3))", hash, 'item-' + owner);
      await q('insert into pluggy.checks(owner) values($1)');
      await q("insert into pluggy.events(owner,event_hash) values($1,'evento')");
      await q("insert into pluggy.previews(owner,external_hash,source_hash,proof) values($1,$2,$2,'x')", hash);
      await q("insert into pluggy.statement_checks(owner,token,proof) values($1,gen_random_uuid(),'x')");
      await q('insert into financas.receipts(owner,token,revision) values($1,gen_random_uuid(),1)');
      await q("insert into financas.bank_notices(owner,account,kind) values($1,'1','imported')");
      await q("insert into financas.bank_devices(owner,device,token) values($1,'cel','ExpoPushToken[x]')");
      await q("insert into financas.alerts(owner,device,token,at_time,kind,entry) values($1,'cel','ExpoPushToken[x]',now(),'week','')");
    }
    // Um espaço de cada pessoa, com a outra participando ou convidada.
    await login(a);
    const mine = (await space('create', { name: 'Casa A' })).spaces[0].id;
    await space('link', { workspace: mine, account: '1' });
    await space('invite', { workspace: mine, email: 'b@test.dev' });
    await login(b);
    await space('accept', { workspace: mine });
    await space('link', { workspace: mine, account: '1' });
    const theirs = (await space('create', { name: 'Casa B' })).spaces.find((s) => s.name === 'Casa B').id;
    await space('link', { workspace: theirs, card: 'k' });
    await space('invite', { workspace: theirs, email: 'a@test.dev' });
    await login(a);
    await space('accept', { workspace: theirs });
    await space('link', { workspace: theirs, card: 'k' });
    await login(b);
    const pending = (await space('create', { name: 'Pendente' })).spaces.find((s) => s.name === 'Pendente').id;
    await space('invite', { workspace: pending, email: 'a@test.dev' });
    await db.exec('reset role');

    const tables = (await db.query(`select c.table_schema||'.'||c.table_name as name from information_schema.columns c
      join information_schema.tables t using(table_schema,table_name)
      where c.column_name='owner' and t.table_type='BASE TABLE' and c.table_schema in ('financas','pluggy')`)).rows.map((r) => r.name);
    const rows = async (owner) => {
      const found = {};
      for (const name of tables)
        found[name] = (await db.query(`select to_jsonb(t) r from ${name} t where owner=$1 order by to_jsonb(t)::text`, [owner])).rows;
      return found;
    };
    const before = await rows(a);
    const other = await rows(b);
    // Uma tabela nova com titular precisa entrar neste cenário.
    assert.deepEqual(tables.filter((name) => !before[name].length), []);

    const erase = () => db.query('select public.financas_delete_account()');
    const old = Date.now() / 1000 - 600;
    for (const amr of [null, 'password', [], [{ method: 'password', timestamp: old }],
      [{ method: 'otp', timestamp: old + 600 }, { method: 'recovery', timestamp: old + 600 }],
      [{ method: 'password', timestamp: old }, { method: 'token_refresh', timestamp: old + 600 }]]) {
      await login(a, amr);
      await assert.rejects(erase(), /reauth/);
    }
    await db.exec('reset role; set role anon');
    await assert.rejects(erase(), { code: '42501' });
    await db.exec('reset role');
    assert.deepEqual(await rows(a), before);

    await login(a, [{ method: 'oauth', timestamp: Date.now() / 1000 }]);
    await erase();
    await db.exec('reset role');
    assert.ok(Object.values(await rows(a)).every((r) => !r.length));
    assert.deepEqual((await db.query('select id from auth.users')).rows, [{ id: b }]);
    assert.deepEqual((await db.query('select secret from vault.secrets')).rows, [{ secret: 'item-' + b }]);
    assert.equal((await db.query('select * from financas.invites')).rows.length, 0);
    assert.deepEqual((await db.query('select name from financas.workspaces order by name')).rows.map((r) => r.name), ['Casa B', 'Pendente']);
    // A outra pessoa só perde a participação no espaço que deixou de existir.
    const kept = (r) => Object.fromEntries(Object.entries(r).map(([name, list]) =>
      [name, list.filter((x) => x.r.workspace_id !== mine)]));
    assert.deepEqual(await rows(b), kept(other));

    // Um token ainda válido em outro aparelho não recria a conta.
    await login(a);
    await assert.rejects(erase(), /login/);
    await assert.rejects(write(0, 'accounts', { id: '1', name: 'Volta', opening: 0 }));
    await db.exec('reset role; select pluggy.dispatch()');
    assert.ok(Object.values(await rows(a)).every((r) => !r.length));
  } finally {
    await db.close();
  }
});

const proof = { access_token: 'novo', user: { id: a } };
function server(replies) {
  const calls = [];
  return { calls, send: async (path, token, body) => {
    calls.push([path.split('?')[0], token, body]);
    const reply = replies[path.split('?')[0]];
    if (!reply) throw Error('rede');
    return { body: {}, ...reply };
  } };
}
const rpc = '/rest/v1/rpc/financas_delete_account', user = '/auth/v1/user', logout = '/auth/v1/logout';

test('Exclusão: senha errada, excesso de tentativas e falha de rede não chegam ao pedido', async () => {
  const path = '/auth/v1/token';
  const attempt = (reply) => passwordProof('a@test.dev', 'senha', server(reply ? { [path]: reply } : {}).send);
  assert.equal(await attempt({ status: 400, body: { error_code: 'invalid_credentials' } }), 'password');
  assert.equal(await attempt({ status: 429 }), 'limit');
  assert.equal(await attempt({ status: 503 }), 'offline');
  await assert.rejects(attempt(null));
  assert.deepEqual(await attempt({ status: 200, body: proof }), proof);
});

test('Exclusão: outra conta Google é recusada e tem a sessão encerrada', async () => {
  const s = server({ [logout]: { status: 204 } });
  assert.equal(await deleteWith({ access_token: 'alheio', user: { id: b } }, a, s.send), 'other');
  assert.deepEqual(s.calls, [[logout, 'alheio', {}]]);
  assert.equal(await deleteWith({}, a, s.send), 'offline');
});

test('Exclusão: só confirma o resultado quando o servidor permite saber', async () => {
  const run = (replies) => deleteWith(proof, a, server(replies).send);
  const gone = { status: 403, body: { error_code: 'user_not_found' } };
  assert.equal(await run({ [rpc]: { status: 204 } }), 'deleted');
  assert.equal(await run({ [rpc]: { status: 404, body: { code: 'PGRST202' } } }), 'unavailable');
  assert.equal(await run({ [rpc]: { status: 400, body: { code: 'P0001' } } }), 'failed');
  assert.equal(await run({ [rpc]: { status: 500 }, [user]: { status: 200 } }), 'failed');
  assert.equal(await run({ [rpc]: { status: 504 }, [user]: { status: 200 } }), 'unknown');
  assert.equal(await run({ [user]: gone }), 'deleted');
  assert.equal(await run({ [user]: { status: 200 } }), 'unknown');
  assert.equal(await run({}), 'unknown');
});
