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
