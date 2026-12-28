import { bankSignals } from './rules.ts';

type Env = (name: string) => string | undefined;

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
};
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const reply = (code: string, status = 200) => Response.json({ code }, { status, headers });

async function fingerprint(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('');
}

const calendar = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
});
const brDate = (ms: number) => calendar.format(ms);

async function transactions(accountId: string, read: (query: string) => Promise<Response>) {
  const now = Date.now();
  const from = brDate(now - 89 * 86400000);
  const to = brDate(now);
  const seen = new Set<string>();
  const skipped = new Set<string>();
  const records = new Map<string, {key: string; title: string; day: string; cents: number; group: string;
    categoryId: string; operation: string; merchant: string}>();
  let pending = 0, repeated = 0, zero = 0;
  // Include the UTC end of the Brazilian evening, then filter local dates.
  let query = '?accountId=' + accountId + '&dateFrom=' + from + '&dateTo=' + brDate(now + 86400000);
  for (;;) {
    if (seen.has(query) || seen.size >= 100) throw Error('pagination');
    seen.add(query);
    const response = await read(query);
    if (!response.ok) throw Error('provider');
    const page = await response.json();
    if (!Array.isArray(page.results)) throw Error('page');
    for (const tx of page.results) {
      if (tx.accountId !== accountId || typeof tx.id !== 'string' || !tx.id.trim()) throw Error('scope');
      if (tx.status === 'PENDING') {
        if (records.has(tx.id)) throw Error('inconsistent');
        skipped.add(tx.id);
        pending++;
        continue;
      }
      if (tx.status !== 'POSTED' || typeof tx.date !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(tx.date))
        throw Error('date');
      const stamp = Date.parse(tx.date);
      const date = tx.date.slice(0, 10);
      if (!Number.isFinite(stamp) || new Date(date).toISOString().slice(0, 10) !== date) throw Error('date');
      const day = tx.date.length === 10 ? date : brDate(stamp);
      if (day < from || day > to) {
        if (records.has(tx.id)) throw Error('inconsistent');
        skipped.add(tx.id);
        continue;
      }
      const amount = tx.amountInAccountCurrency ?? (tx.currencyCode === 'BRL' ? tx.amount : null);
      if (!Number.isFinite(amount)) throw Error('currency');
      if (amount === 0) {
        if (records.has(tx.id)) throw Error('inconsistent');
        skipped.add(tx.id);
        zero++;
        continue;
      }
      if (skipped.has(tx.id)) throw Error('inconsistent');
      const cents = Math.round(amount * 100);
      if (!cents || Math.abs(cents) > 9999999999 || Math.abs(amount * 100 - cents) > 0.00001 ||
          tx.type !== (cents > 0 ? 'CREDIT' : 'DEBIT')) throw Error('amount');
      const title = Array.from(String(tx.description || tx.descriptionRaw || 'Movimento bancário')
        .replace(/[\u0000-\u001f]/g, ' ').trim() || 'Movimento bancário').slice(0, 60).join('');
      const prior = records.get(tx.id);
      if (prior) {
        if (prior.day !== day || prior.cents !== cents) throw Error('inconsistent');
        repeated++;
        continue;
      }
      const group = typeof tx.category === 'string' ? tx.category.trim().slice(0, 96) : '';
      const categoryId = /^\d{1,12}$/.test(String(tx.categoryId)) ? String(tx.categoryId) : '';
      const operation = typeof tx.operationType === 'string' ? tx.operationType.slice(0, 64) : '';
      const merchantName = tx.merchant?.name || tx.merchant?.businessName;
      const merchant = typeof merchantName === 'string'
        ? merchantName.replace(/[\u0000-\u001f]/g, ' ').slice(0, 80).trim() : '';
      records.set(tx.id, {
        key: await fingerprint(tx.id), title, day, cents, group, categoryId, operation, merchant,
      });
    }
    if (page.next === null) break;
    if (typeof page.next !== 'string' || !page.next.startsWith('?')) throw Error('cursor');
    const params = new URLSearchParams(page.next);
    if (params.getAll('accountId').length !== 1 || params.get('accountId') !== accountId ||
        params.getAll('after').length !== 1 || !params.get('after')) throw Error('cursor');
    query = page.next;
  }
  return { from, to, pending, repeated, zero, rows: Array.from(records.values()) };
}

type Preview = { token: string; account: string | null; hash: string };

type Source = { institution: string; item: string; source: string };

async function passportSources(env: Env, item: string, hash: string) {
  const primary = { institution: 'Mercado Pago', item, source: hash };
  const sources: Source[] = [primary];
  try {
    const extra = JSON.parse(env('PLUGGY_EXTRA_ITEMS')?.trim() || '{}');
    if (!extra || Array.isArray(extra) || typeof extra !== 'object') throw Error();
    for (const [institution, value] of Object.entries(extra)) {
      const id = typeof value === 'string' ? value.trim().toLowerCase() : '';
      if (!uuid.test(id) || institution.trim() !== institution || uuid.test(institution) ||
          !/^[\p{L}\d][\p{L}\d .&-]{0,39}$/u.test(institution) ||
          sources.some(s => s.item === id || s.institution.toLowerCase() === institution.toLowerCase()))
        throw Error();
      sources.push({ institution, item: id, source: await fingerprint(id) });
    }
    return { sources, invalidExtras: false };
  } catch {
    return { sources: [primary], invalidExtras: true };
  }
}

async function context(env: Env, send: typeof fetch) {
  const base = env('SUPABASE_URL');
  const get = (url: string, options: RequestInit) =>
    send(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(8000) });


  const owner = env('PLUGGY_OWNER_ID')?.trim().toLowerCase();
  const item = env('PLUGGY_ITEM_ID')?.trim().toLowerCase();
  if (!base || !owner || !uuid.test(owner) || !item || !uuid.test(item)) throw Error('setup');
  const hash = await fingerprint(item);
  const service = JSON.parse(env('SUPABASE_SECRET_KEYS') || '{}').default || env('SUPABASE_SERVICE_ROLE_KEY');
  if (!service) throw Error('setup');
  const rpc = async (name: string, args: Record<string, unknown>) => {
    const result = await get(base + '/rest/v1/rpc/' + name, {
      method: 'POST', body: JSON.stringify(args),
      headers: {
        apikey: service, 'Content-Type': 'application/json',
        ...(service.startsWith('sb_secret_') ? {} : { Authorization: 'Bearer ' + service }),
      },
    });
    if (!result.ok) throw new Error('database');
    return result.json();
  };

  const auto = (op: string, args: Record<string, unknown>) =>
    rpc('pluggy_auto', { p_owner: owner, p_item: hash, p_op: op, p_args: args });
  return { base, owner, hash, item, get, rpc, auto, env, ...await passportSources(env, item, hash) };
}

type Context = Awaited<ReturnType<typeof context>>;

async function includePassport(ctx: Context) {
  const items: {institution: string; item: string}[] = await ctx.rpc('pluggy_passport_items', {
    p_owner: ctx.owner, p_item: ctx.hash,
  });
  for (const { institution, item } of items) {
    if (!uuid.test(item) || ctx.sources.some(s => s.item === item ||
      s.institution.toLowerCase() === institution.toLowerCase())) continue;
    ctx.sources.push({ institution, item, source: await fingerprint(item) });
  }
}

export async function check(req: Request, env: Env, send = fetch) {
  if (req.method === 'OPTIONS') return new Response(null, { headers });
  if (req.method !== 'POST') return reply('method', 405);
  const authorization = req.headers.get('authorization');
  if (!authorization?.match(/^Bearer \S+$/i)) return reply('session', 401);
  try {
    const base = env('SUPABASE_URL');
    const key = env('SUPABASE_ANON_KEY') || JSON.parse(env('SUPABASE_PUBLISHABLE_KEYS') || '{}').default;
    if (!base || !key) return reply('backend', 503);
    const auth = await send(base + '/auth/v1/user', {
      headers: { authorization, apikey: key }, redirect: 'error', signal: AbortSignal.timeout(8000),
    });
    if (!auth.ok) return reply('session', 401);
    const user = await auth.json();
    const owner = env('PLUGGY_OWNER_ID')?.trim().toLowerCase();
    if (!owner || !uuid.test(owner) || user.id !== owner || user.is_anonymous) return reply('forbidden', 403);
    if (!uuid.test(env('PLUGGY_ITEM_ID')?.trim() || '')) return reply('configuration', 503);
    const ctx = await context(env, send);
    const { rpc, hash } = ctx;
    const input = req.body ? await req.json() : {};
    if (input.action === 'institutions') {
      await includePassport(ctx);
      const links: { account: string; source: string; institution: string; sync?: string }[] =
        await rpc('pluggy_sources', { p_owner: owner, p_item: hash });
      return Response.json({
        code: 'institutions', invalidExtras: ctx.invalidExtras,
        names: ctx.sources.map(s => s.institution),
        links: links.map(l => {
          const known = ctx.sources.find(s => s.source === l.source);
          return { account: l.account, institution: known?.institution ?? l.institution + ' (indisponível)', available: !!known, sync: l.sync };
        }),
      }, { headers });
    }
    if (input.action === 'test_webhook') return await testWebhook(ctx);
    if (['rules', 'save_rule', 'delete_rule', 'correct'].includes(input.action)) {
      const { account, kind, term, category, revision, entry, title, labels, replace } = input;
      if (input.action !== 'rules' && (
        !Number.isSafeInteger(revision) || revision < 0 || !['Despesa', 'Receita'].includes(kind) ||
        typeof account !== 'string' || !account || account.length > 64 ||
        typeof term !== 'string' || term.length > 60 || !term.trim() ||
        (input.action !== 'delete_rule' && (typeof category !== 'string' || !category)) ||
        (input.action === 'correct' && (typeof entry !== 'string' || !entry.startsWith('of:') ||
          typeof title !== 'string' || !title.trim() || title.length > 60 ||
          !Array.isArray(labels) || labels.some(t => typeof t !== 'string' || t.length > 64)))
      )) return reply('invalid_rule', 400);
      const result = await rpc('pluggy_rules', { p_owner: owner, p_item: hash, p_op: input.action,
        p_args: { account, kind, term, category, revision, entry, title, labels, replace: replace === true } });
      return Response.json(result, { headers });
    }
    if (input.action === 'pair' || input.action === 'unpair') {
      const { outgoing, incoming, revision } = input;
      if (!Number.isSafeInteger(revision) || revision < 0 || outgoing === incoming ||
          [outgoing, incoming].some(id => typeof id !== 'string' || !id || id.length > 64))
        return reply('invalid', 400);
      const result = await rpc('pluggy_transfer', {
        p_owner: owner, p_item: hash, p_op: input.action, p_revision: revision,
        p_src: outgoing, p_dst: incoming,
      });
      return reply(result);
    }
    if (input.action === 'disconnect' || input.action === 'reconnect') {
      const { account, revision, mode, count, opening, token, cents } = input;
      if (typeof account !== 'string' || !account || account.length > 64 ||
          !Number.isSafeInteger(revision) || revision < 0) return reply('invalid', 400);
      if (input.action === 'disconnect') {
        if (!['keep', 'erase'].includes(mode) || !Number.isSafeInteger(count) || count < 0 ||
            (mode === 'erase' && (!Number.isSafeInteger(opening) || Math.abs(opening) > 9999999999)))
          return reply('invalid', 400);
        return Response.json(await ctx.auto('disconnect', { account, revision, mode, count, opening }), { headers });
      }
      if (typeof token !== 'string' || !uuid.test(token) || !Number.isSafeInteger(cents))
        return reply('invalid', 400);
      return Response.json(await ctx.auto('reconnect', { account, revision, token, cents }), { headers });
    }
    if (['status', 'enable', 'pause'].includes(input.action)) {
      const result = await ctx.auto(input.action, { account: input.account, url: base });
      return Response.json({ ...result, signed: validSecret(env('PLUGGY_WEBHOOK_SECRET')) }, { headers });
    }
    if (input.action === 'passport') {
      const { passport, institution } = input;
      if (typeof passport !== 'string' || !uuid.test(passport) || typeof institution !== 'string' ||
          !/^[\p{L}\d][\p{L}\d .&-]{0,39}$/u.test(institution) || uuid.test(institution))
        return reply('invalid_passport',400);
      await includePassport(ctx);
      const item = passport.toLowerCase();
      if (ctx.sources.some(s => s.item === item || s.institution.toLowerCase() === institution.toLowerCase()))
        return reply('already_configured',409);
      if ((await rpc('pluggy_claim', { p_owner: owner })) !== true) return reply('wait',429);
      return await readProvider(ctx, { institution, item, source: await fingerprint(item) },
        true, '', async () => null);
    }
    if (input.action === 'link' || input.action === 'link_auto') {
      const { token, cents, revision, account, name } = input;
      if (!uuid.test(token) || !Number.isSafeInteger(cents) || Math.abs(cents) > 9999999999 ||
          !Number.isSafeInteger(revision) || revision < 0 ||
          (account === null ? typeof name !== 'string' || name.length > 60 :
            typeof account !== 'string' || !account || account.length > 64)) return reply('invalid', 400);
      const automatic = input.action === 'link_auto';
      if (input.passport !== undefined && (typeof input.passport !== 'string' || !uuid.test(input.passport)))
        return reply('invalid_passport',400);
      const args = {
        p_owner: owner, p_item: hash, p_token: token, p_cents: cents, p_revision: revision,
        p_account: account, p_name: account === null ? name : null,
      };
      if (automatic) {
        const job = await rpc('pluggy_connect', { ...args, p_url: ctx.base, p_passport: input.passport ?? null });
        if (job.code !== 'sync_queued') return reply(job.code, 409);
        try {
          await runJob(ctx, job.ticket, true);
          const status = await ctx.auto('status', { account: job.account });
          if (status.code === 'automation' && status.account === job.account)
            return Response.json({ code: 'sync_queued', initial: status.result, count: status.count }, { headers });
        } catch {
          // The link is committed. The scheduler can recover without a second confirmation.
        }
        return reply('sync_queued');
      }
      const result = input.passport
        ? await rpc('pluggy_link_passport', { ...args, p_passport: input.passport, p_url: null })
        : await rpc('pluggy_link', args);
      return reply(result, result === 'linked_ok' ? 200 : 409);
    }
    const reconcile = input.action === 'reconcile';
    const statement = input.action === 'statement' || reconcile;
    const runStatement = (mode: string, packet: unknown = null, choices: unknown = null) =>
      rpc('pluggy_statement', {
        p_owner: owner, p_item: hash, p_account: input.account, p_revision: input.revision,
        p_mode: mode, p_packet: packet, p_choices: choices,
      });
    let external = '';
    let source = ctx.sources.find(s => s.institution === (input.institution ?? 'Mercado Pago'));
    if (statement || input.action === 'import') {
      if (typeof input.account !== 'string' || !input.account || input.account.length > 64 ||
          !Number.isSafeInteger(input.revision) || input.revision < 0) return reply('invalid', 400);
      if (input.action === 'import') {
        const result = await runStatement('commit', input.packet, input.choices);
        return Response.json(result, { headers });
      }
      const link = await runStatement('lookup');
      if (!link.hash) return reply(link.code || 'binding', 409);
      const links: {account: string; sync?: string}[] = await rpc('pluggy_sources', { p_owner: owner, p_item: hash });
      if (links.some(l => l.account === input.account && l.sync === 'waiting'))
        return reply('initial_running',409);
      external = link.hash;
      if (link.source && !ctx.sources.some(s => s.source === link.source)) await includePassport(ctx);
      source = ctx.sources.find(s => s.source === (link.source ?? hash));
    }
    if (input.action && input.action !== 'accounts' && !statement) return reply('invalid', 400);
    if (!statement && !source) {
      await includePassport(ctx);
      source = ctx.sources.find(s => s.institution === input.institution);
    }
    if (!source) return reply('source_missing', 409);
    if ((await rpc('pluggy_claim', { p_owner: owner })) !== true) return reply('wait', 429);


    return await readProvider(ctx, source, input.action === 'accounts', external,
      report => runStatement(reconcile ? 'reconcile' : 'preview', report));
  } catch {
    return reply('unavailable', 503);
  }
}

async function readProvider(ctx: Context, source: Source, accountsOnly: boolean, external: string,
  finish: (report: Awaited<ReturnType<typeof transactions>> & {hash: string; balance: number}) => Promise<unknown>) {
  const { env, owner, hash, get, rpc } = ctx;
  const { item, institution } = source;
  const api = 'https://api.pluggy.ai';
  const clientId = env('PLUGGY_CLIENT_ID')?.trim();
  const clientSecret = env('PLUGGY_CLIENT_SECRET')?.trim();
  if (!clientId || !clientSecret) return reply('configuration', 503);
  const login = await get(api + '/auth', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientId, clientSecret }),
  });
  if (!login.ok) return reply('provider_auth', 502);
  const { apiKey } = await login.json();
  if (!apiKey) return reply('provider_auth', 502);
  const response = await get(api + '/items/' + item, { headers: { 'X-API-KEY': apiKey } });
  if (!response.ok) return reply('item', 502);
  const data = await response.json();
  const connector = data.connector;
  if (data.id !== item || connector?.isSandbox || String(connector?.id) !== '200' ||
      !/^(meu\s*pluggy|pluggy\s*passport)$/i.test(connector.name?.trim())) {
    return reply('item', 409);
  }
  const expires = typeof data.consentExpiresAt === 'string' ? Date.parse(data.consentExpiresAt) : NaN;
  if (data.executionStatus === 'USER_AUTHORIZATION_EXPIRED' ||
      data.error?.code === 'USER_AUTHORIZATION_EXPIRED' || expires <= Date.now())
    return reply('consent_expired', 409);
  if (data.status === 'LOGIN_ERROR' || data.status === 'WAITING_USER_INPUT')
    return reply('login_required', 409);
  if (data.status === 'OUTDATED') return reply('outdated', 409);
  if (data.status === 'UPDATING') return reply('pending', 409);
  if (data.status !== 'UPDATED') return reply('item', 409);
  if ((await rpc('pluggy_verified', { p_owner: owner, p_hash: hash })) !== true) return reply('binding', 409);
  if (expires > Date.now() && expires - Date.now() <= 7 * 86400000) {
    await rpc('pluggy_consent_notice', { p_owner: owner, p_source: source.source }).catch(() => undefined);
  }
  if (!accountsOnly && !external) return Response.json({
    code: 'verified', consentExpiresAt: Number.isFinite(expires) ? new Date(expires).toISOString() : undefined,
  }, { headers });

  const accounts = await get(api + '/accounts?itemId=' + item + '&type=BANK', {
    headers: { 'X-API-KEY': apiKey },
  });
  if (!accounts.ok) return reply('accounts', 502);
  const list = await accounts.json();
  if (!Array.isArray(list.results) || list.totalPages > 1 || list.total > list.results.length) {
    return reply('accounts', 502);
  }
  const rows = [];
  for (const row of list.results) {
    if (row.itemId !== item || row.type !== 'BANK' || typeof row.id !== 'string' ||
        !uuid.test(row.id)) return reply('accounts', 502);
    if (row.currencyCode !== 'BRL') continue;
    if (!Number.isFinite(row.balance)) return reply('accounts', 502);
    const cents = Math.round(row.balance * 100);
    if (Math.abs(cents) > 9999999999 || Math.abs(row.balance * 100 - cents) > 0.00001) {
      return reply('accounts', 502);
    }
    rows.push({ hash: await fingerprint(row.id.toLowerCase()), cents, id: row.id });
  }
  if (new Set(rows.map(r => r.hash)).size !== rows.length) return reply('accounts', 502);
  if (external) {
    const linked = rows.find(row => row.hash === external);
    if (!linked) return reply('binding', 409);
    const report = await transactions(linked.id, query => get(api + '/v2/transactions' + query, {
      headers: { 'X-API-KEY': apiKey },
    })).catch(() => null);
    if (!report) return reply('transactions', 502);
    const missing = report.rows.filter(row => !row.group && row.categoryId);
    if (missing.length) {
      // A missing optional catalog must not block review of posted movements.
      const catalog = await get(api + '/categories', { headers: { 'X-API-KEY': apiKey } })
        .then(r => r.ok ? r.json() : null).catch(() => null);
      if (Array.isArray(catalog?.results)) {
        const labels = new Map<string, string>();
        for (const category of catalog.results) {
          if (typeof category?.description === 'string') {
            labels.set(String(category.id), category.description.trim().slice(0, 96));
          }
        }
        for (const row of missing) row.group = labels.get(row.categoryId) || '';
      }
    }
    const result = await finish({ ...report, hash: external, balance: linked.cents });
    return Response.json(result, { headers });
  }
  const previews: Preview[] = await rpc('pluggy_preview', {
    p_owner: owner, p_rows: rows.map(({ hash, cents }) => ({ hash, cents, source: source.source, institution })),
  });
  const balances = rows.map(({ hash, cents }) => {
    const match = previews.find(p => p.hash === hash);
    if (!match) throw new Error('missing');
    return { token: match.token, account: match.account, cents, suffix: hash.slice(-4) };
  });
  return Response.json({ code: 'preview', institution, balances, checked: new Date().toISOString() }, { headers });
}

function validSecret(secret?: string): secret is string {
  return !!secret && /^whsec_[0-9a-f]{64}$/i.test(secret);
}

// This probe signs only a fixed diagnostic event and never accepts a destination from the app.
async function testWebhook({ base, env, get }: Context) {
  const secret = env('PLUGGY_WEBHOOK_SECRET');
  if (!validSecret(secret)) return reply('signature_missing');
  const body = JSON.stringify({ event: 'meubolso/test', eventId: crypto.randomUUID() });
  const timestamp = Math.floor(Date.now() / 1000);
  const utf8 = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', utf8.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, utf8.encode(timestamp + '.' + body));
  const hex = Array.from(new Uint8Array(mac), n => n.toString(16).padStart(2, '0')).join('');
  const probe = async (payload: string, status: number, code: string) => {
    const response = await get(base + '/functions/v1/pluggy-sync', {
      method: 'POST', body: payload,
      headers: { 'Content-Type': 'application/json', 'X-Pluggy-Signature': 't=' + timestamp + ',v1=' + hex },
    });
    return response.status === status && (await response.json()).code === code;
  };
  const [accepted, rejected] = await Promise.all([
    probe(body, 202, 'test_verified'),
    probe(body + ' ', 401, 'denied'),
  ]);
  return reply(!rejected ? 'tamper_failed' : accepted ? 'webhook_ok' : 'signature_failed');
}

async function webhook(req: Request, env: Env, send: typeof fetch) {
  const secret = env('PLUGGY_WEBHOOK_SECRET');
  const parts = /^t=(\d{10}),\s*v1=([0-9a-f]{64})$/.exec(req.headers.get('x-pluggy-signature') ?? '');
  if (!validSecret(secret) || !parts || Math.abs(Date.now() / 1000 - Number(parts[1])) > 300)
    return reply('denied', 401);
  const raw = new Uint8Array(await req.arrayBuffer());
  if (raw.length > 512000) return reply('large', 413);
  const utf8 = new TextEncoder();
  const prefix = utf8.encode(parts[1] + '.');
  const signed = new Uint8Array(prefix.length + raw.length);
  signed.set(prefix);
  signed.set(raw, prefix.length);
  const key = await crypto.subtle.importKey('raw', utf8.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const signature = Uint8Array.from(parts[2].match(/../g)!, pair => parseInt(pair, 16));
  if (!await crypto.subtle.verify('HMAC', key, signature, signed)) return reply('denied', 401);
  const event = JSON.parse(new TextDecoder().decode(raw));
  if (event.event === 'meubolso/test') return reply('test_verified', 202);
  const ctx = await context(env, send);
  if (!ctx.sources.some(s => s.item === event.itemId)) await includePassport(ctx);
  const source = ctx.sources.find(s => s.item === event.itemId);
  if (source && typeof event.eventId === 'string' && event.eventId &&
      ['item/updated', 'item/error', 'item/deleted', 'transactions/created',
       'transactions/updated', 'transactions/deleted'].includes(event.event)) {
    const primary = source.item === ctx.item;
    await ctx.auto('event', {
      id: await fingerprint(primary ? event.eventId : source.source + ':' + event.eventId),
      ...(primary ? {} : { source: source.source }),
    });
  }
  return reply('accepted', 202);
}

async function runJob(ctx: Context, ticket: string, fromPreview = false) {
  const { rpc, auto, owner, hash } = ctx;
  const claim = await auto('claim', { ticket });
  if (claim.code !== 'claimed') return reply('denied', 401);
  const fail = async (error: string) => {
    await auto('finish', { ticket, error });
    return reply('deferred', 202);
  };
  try {
    const link = await rpc('pluggy_statement', {
      p_owner: owner, p_item: hash, p_account: claim.account, p_revision: claim.revision,
      p_mode: 'lookup', p_packet: null, p_choices: null,
    });
    if (link.source && !ctx.sources.some(s => s.source === link.source)) await includePassport(ctx);
    const source = ctx.sources.find(s => s.source === (link.source ?? hash));
    if (!source) return await fail('connection');
    // Only the one-use continuation of a rate-limited preview shares that preview's claim.
    if (!link.hash || (!fromPreview && await rpc('pluggy_claim', { p_owner: owner }) !== true)) return await fail('retry');
    const result = await readProvider(ctx, source, false, link.hash, report => {
      const rows = report.rows.map(row => {
        const { suggestions, own, generic } = bankSignals(row);
        return { ...row, own, generic, suggested: suggestions.find(([name]) => name)?.[0] || 'Outros' };
      });
      return auto('finish', { ticket, revision: claim.revision, report: { ...report, rows } });
    });
    if (!result.ok) {
      const { code } = await result.json();
      if (code === 'pending') return await fail('retry');
      return await fail(['item', 'provider_auth', 'binding', 'consent_expired', 'login_required', 'outdated'].includes(code) ? 'connection' : 'failed');
    }
    const { code } = await result.json();
    if (code === 'denied') return reply('denied', 401);
    return code === 'retry' ? reply('deferred', 202) : reply('processed');
  } catch {
    return fail('failed');
  }
}

export async function sync(req: Request, env: Env, send = fetch) {
  if (req.method !== 'POST') return reply('method', 405);
  try {
    const ticket = req.headers.get('x-job-ticket');
    if (!ticket) return await webhook(req, env, send);
    if (!uuid.test(ticket)) return reply('denied', 401);
    return await runJob(await context(env, send), ticket);
  } catch {
    return reply('unavailable', 503);
  }
}
