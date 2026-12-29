import { createContext, useContext } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { deleteWith, passwordProof, type Outcome, type Send } from '../domain/account-deletion';
import { authHeaders, authUrl, client } from './client';
import { googleTokens } from './google';
import { forgetCache } from './offline';

// O acesso controla a sessão. As telas pedem o encerramento após a exclusão.
export const AccountContext = createContext({
  // No navegador do Google, o app vai para segundo plano sem que a pessoa tenha saído.
  hold: (_active: boolean) => {},
  deleted: async () => {},
});
export const useAccount = () => useContext(AccountContext);

const send: Send = async (path, token, body) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(authUrl.replace(/\/auth\/v1$/, '') + path, {
      method: body ? 'POST' : 'GET',
      headers: { ...authHeaders, ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body && JSON.stringify(body),
      signal: controller.signal,
    });
    return { status: response.status, body: (await response.json().catch(() => null)) ?? {} };
  } finally {
    clearTimeout(timer);
  }
};
export async function signInMethods() {
  const user = (await client?.auth.getSession())?.data.session?.user;
  if (!user) return null;
  const providers: string[] = user.app_metadata.providers ?? [user.app_metadata.provider ?? 'email'];
  return {
    email: user.email ?? '',
    password: providers.includes('email'),
    google: providers.includes('google'),
  };
}
export async function deleteByPassword(owner: string, email: string, password: string): Promise<Outcome> {
  const proof = await passwordProof(email, password, send).catch(() => 'offline' as const);
  return typeof proof === 'string' ? proof : deleteWith(proof, owner, send);
}
// Texto é um aviso do login. Nulo indica que a pessoa cancelou.
export async function deleteByGoogle(owner: string): Promise<Outcome | { notice: string } | null> {
  const proof = await googleTokens().catch(() => 'offline' as const);
  if (proof === 'offline') return proof;
  if (typeof proof === 'string') return { notice: proof };
  return proof && deleteWith(proof, owner, send);
}
export async function forgetDevice(owner: string) {
  const results = await Promise.allSettled([
    forgetCache(owner),
    AsyncStorage.removeItem('notice-center.v1.' + owner),
  ]);
  if (results.some((r) => r.status === 'rejected')) throw Error('storage');
}
