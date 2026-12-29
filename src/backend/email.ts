import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import type { Session } from '@supabase/supabase-js';
import { authHeaders, authUrl, client, mobile, tokenKey } from './client';
import { createProof } from './google';
import { emailPath, redeemRecovery, requestRecovery } from '../domain/email-link';

const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const pending = tokenKey + '.recovery',
  handled = tokenKey + '.link';
const store = {
  get: () => SecureStore.getItemAsync(pending),
  set: (value: string) => SecureStore.setItemAsync(pending, value, options),
  clear: () => SecureStore.deleteItemAsync(pending),
};
async function post(path: string, body: object): Promise<Record<string, unknown>> {
  const response = await fetch(authUrl + path, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify(body),
  });
  if (!response.ok) throw Error('auth');
  return response.json();
}
const webRedirect = () => window.location.origin + '/';
// O Expo Go não registra o esquema do aplicativo.
export const emailBlocked = () =>
  mobile && Constants.executionEnvironment === 'storeClient'
    ? 'Para receber o link neste celular, use a versão instalada do MeuBolso fora do Expo Go.'
    : null;

export async function sendRecovery(email: string) {
  if (!client) throw Error();
  if (mobile) return requestRecovery(email, await createProof(), post, store);
  const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: webRedirect() });
  if (error) throw error;
}
export async function signUp(email: string, password: string): Promise<Session | null> {
  if (!client) throw Error();
  if (!mobile) {
    const { data, error } = await client.auth.signUp({
      email, password, options: { emailRedirectTo: webRedirect() },
    });
    if (error) throw error;
    return data.session;
  }
  // A confirmação volta com um código, sem expor a sessão no link. A entrada é feita com a senha.
  const { challenge } = await createProof();
  const result = await post(emailPath('/signup', 'signup'), {
    email, password, data: {}, code_challenge: challenge, code_challenge_method: 's256',
  });
  return typeof result.access_token === 'string' ? open(result) : null;
}
export async function finishRecovery(code: string) {
  const tokens = await redeemRecovery(code, post, store);
  return tokens && open(tokens);
}
async function open(tokens: Record<string, unknown>) {
  const { data, error } = await client!.auth.setSession({
    access_token: String(tokens.access_token),
    refresh_token: String(tokens.refresh_token),
  });
  if (error || !data.session) throw Error('session');
  return data.session;
}
// O Android pode repetir o link inicial ao reabrir o app pelos recentes.
export async function firstUse(url: string) {
  if ((await SecureStore.getItemAsync(handled)) === url) return false;
  await SecureStore.setItemAsync(handled, url, options);
  return true;
}
