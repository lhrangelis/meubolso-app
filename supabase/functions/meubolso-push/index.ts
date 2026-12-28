import { checkReceipts, dispatch } from '../_shared/push.mjs';

declare const Deno: {
  env: { get: (name: string) => string | undefined };
  serve: (handler: (request: Request) => Promise<Response>) => void;
};

Deno.serve(async (req: Request) => {
  const ticket = req.headers.get('x-push-ticket');
  if (req.method !== 'POST' || !ticket || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(ticket))
    return new Response(null, { status: 401 });
  const base = Deno.env.get('SUPABASE_URL')!;
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  async function rpc(name: string, args: Record<string, unknown>) {
    const result = await fetch(base + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    });
    if (!result.ok) throw Error('rpc');
    return { data: await result.json() };
  }
  try {
    const claim = await rpc('financas_push_claim', { p_ticket: ticket });
    if (claim.data !== true) return new Response(null, { status: 401 });
    const access = Deno.env.get('EXPO_ACCESS_TOKEN');
    await Promise.all([dispatch({ rpc }, fetch, access, true), checkReceipts(rpc, fetch, access)]);
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 502 });
  }
});
