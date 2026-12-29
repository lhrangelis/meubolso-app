import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import Constants from 'expo-constants';
import { authHeaders, authUrl, client, mobile } from './client';

if (!mobile && typeof window !== 'undefined' && window.opener) {
  WebBrowser.maybeCompleteAuthSession();
}

// O SDK pode usar PKCE plain em aparelhos sem Web Crypto.
export async function createProof() {
  const verifier = Array.from(await Crypto.getRandomBytesAsync(32), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  const digest = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    verifier,
    { encoding: Crypto.CryptoEncoding.BASE64 },
  );
  return {
    verifier,
    challenge: digest.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
  };
}
// Devolve a nova sessão sem trocar a que está em uso.
export async function googleTokens(): Promise<Record<string, unknown> | string | null> {
  if (!client) throw Error();
  if (mobile && Constants.executionEnvironment === 'storeClient')
    return 'Para entrar com o Google, use a versão instalada do MeuBolso fora do Expo Go.';

  const settings = await fetch(authUrl + '/settings', { headers: authHeaders });
  if (!settings.ok) throw Error();
  if (!(await settings.json()).external?.google)
    return 'O login com Google ainda não está disponível. Entre com e-mail e senha.';

  const redirectTo = mobile ? 'financasdemo:///' : window.location.origin + '/';
  const { verifier, challenge } = await createProof();
  const { data, error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      skipBrowserRedirect: true,
      queryParams: {
        prompt: 'select_account',
        code_challenge: challenge,
        code_challenge_method: 's256',
      },
    },
  });
  if (error) throw error;
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return null;
  if (!result.url.startsWith(redirectTo + '?')) throw Error();
  const params = new URL(result.url).searchParams;
  if (params.get('error') === 'access_denied') return null;
  const code = params.get('code');
  if (!code || params.has('error')) throw Error();

  const response = await fetch(authUrl + '/token?grant_type=pkce', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ auth_code: code, code_verifier: verifier }),
  });
  if (!response.ok) throw Error();
  return response.json();
}
export async function signInWithGoogle() {
  const tokens = await googleTokens();
  if (!client || !tokens || typeof tokens === 'string') return tokens as string | null;
  const session = await client.auth.setSession({
    access_token: String(tokens.access_token),
    refresh_token: String(tokens.refresh_token),
  });
  if (session.error || !session.data.session) throw Error();
  return session.data.session;
}
