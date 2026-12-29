import { forgetKey, protect, reveal } from './browserCache';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AESEncryptionKey,
  AESSealedData,
  aesEncryptAsync,
  aesDecryptAsync,
  randomUUID,
} from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { client, mobile } from './client';
import type { Snapshot } from './storage';
import { flushQueue, queueEntries, type Data } from '../domain/ledger';

export type { Mutation } from '../domain/ledger';
function cacheKey(owner: string) {
  if (!owner) throw Error('session');
  return (
    'ledger.v2.' +
    process.env.EXPO_PUBLIC_SUPABASE_URL?.split('/')[2] +
    '.' +
    owner
  );
}
async function encryptionKey(id: string) {
  const saved = await SecureStore.getItemAsync(id);
  if (saved) return AESEncryptionKey.import(saved, 'base64');
  const key = await AESEncryptionKey.generate();
  await SecureStore.setItemAsync(id, await key.encoded('base64'), {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  return key;
}
export async function restoreCache(owner: string) {
  const id = cacheKey(owner);
  const raw = await AsyncStorage.getItem(id);
  if (!raw) return null;
  const text = mobile
    ? new TextDecoder().decode(
        await aesDecryptAsync(
          AESSealedData.fromCombined(raw),
          await encryptionKey(id),
        ),
      )
    : await reveal(id, raw);
  const value = JSON.parse(text);
  if (value.owner !== owner) throw Error('session');
  return value.snapshot as Snapshot;
}
export async function cache(owner: string, snapshot: Snapshot) {
  const id = cacheKey(owner);
  const raw = JSON.stringify({ owner, snapshot });
  const data = mobile
    ? await (
        await aesEncryptAsync(
          new TextEncoder().encode(raw),
          await encryptionKey(id),
        )
      ).combined('base64')
    : await protect(id, raw);
  await AsyncStorage.setItem(id, data);
}
export async function forgetCache(owner: string) {
  const id = cacheKey(owner);
  await AsyncStorage.removeItem(id);
  if (mobile) await SecureStore.deleteItemAsync(id);
  else await forgetKey(id);
}

export function enqueue(snapshot: Snapshot, next: Data) {
  return queueEntries(snapshot, next, randomUUID);
}
export async function flush(owner: string, snapshot: Snapshot) {
  return flushQueue(snapshot, async (batch, revision) => {
    if (!client || !(await client.auth.getSession()).data.session)
      throw Error('offline');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const { data, error } = await client
        .rpc('financas_sync', {
          expected: revision,
          token_id: batch.token,
          ops: batch.ops,
          owner_id: owner,
        })
        .abortSignal(controller.signal);
      if (error) throw Error(error.code ? 'blocked' : 'offline');
      return data;
    } finally {
      clearTimeout(timer);
    }
  });
}
