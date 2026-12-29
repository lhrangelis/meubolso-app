export type EmailFlow = 'recovery' | 'signup';
type Post = (path: string, body: object) => Promise<Record<string, unknown>>;
type Store = {
  get: () => Promise<string | null>;
  set: (value: string) => Promise<void>;
  clear: () => Promise<void>;
};
export type Proof = { verifier: string; challenge: string };

export const emailRedirect = (flow: EmailFlow) => 'financasdemo:///?flow=' + flow;
export const emailPath = (path: string, flow: EmailFlow) =>
  path + '?redirect_to=' + encodeURIComponent(emailRedirect(flow));

// Sem code, o link expirou ou já foi usado.
export function readEmailReturn(url: string | null) {
  if (!url || !/^financasdemo:\/*\?/.test(url)) return null;
  const params = new URLSearchParams(url.slice(url.indexOf('?') + 1).split('#')[0]);
  const flow = params.get('flow');
  if (flow !== 'recovery' && flow !== 'signup') return null;
  return { flow, code: params.has('error') ? null : params.get('code') };
}
export function readWebReturn(hash: string): { flow: EmailFlow | null; failed: boolean } {
  const params = new URLSearchParams(hash.slice(1));
  const type = params.get('type');
  return {
    flow: type === 'recovery' || type === 'signup' ? type : null,
    failed: params.has('error'),
  };
}
// O link só troca a senha no aparelho que guardou o verificador.
export async function requestRecovery(email: string, proof: Proof, post: Post, store: Store) {
  await store.set(proof.verifier);
  await post(emailPath('/recover', 'recovery'), {
    email,
    code_challenge: proof.challenge,
    code_challenge_method: 's256',
  });
}
export async function redeemRecovery(code: string, post: Post, store: Store) {
  const verifier = await store.get();
  if (!verifier) return null;
  // Um código inválido preserva o pedido em andamento.
  const { access_token, refresh_token } = await post('/token?grant_type=pkce', {
    auth_code: code,
    code_verifier: verifier,
  });
  await store.clear();
  return typeof access_token === 'string' && typeof refresh_token === 'string'
    ? { access_token, refresh_token }
    : null;
}
