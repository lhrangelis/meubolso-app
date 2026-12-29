// IndexedDB mantém a chave não exportável, separada do snapshot no armazenamento web.
export async function forgetKey(id: string) {
  const db = await openKeys();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('keys', 'readwrite');
      tx.objectStore('keys').delete(id);
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
const openKeys = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('meubolso-keys', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('keys');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
async function browserKey(id: string) {
  const candidate = await crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  const db = await openKeys();
  try {
    return await new Promise<CryptoKey>((resolve, reject) => {
      const tx = db.transaction('keys', 'readwrite'),
        keys = tx.objectStore('keys');
      const request = keys.get(id);
      request.onsuccess = () => {
        if (!request.result) keys.put(candidate, id);
      };
      tx.oncomplete = () => resolve(request.result ?? candidate);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export async function protect(id: string, text: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    await browserKey(id),
    new TextEncoder().encode(text),
  );
  const bytes = new Uint8Array(12 + encrypted.byteLength);
  bytes.set(iv);
  bytes.set(new Uint8Array(encrypted), 12);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
}
export async function reveal(id: string, raw: string) {
  const bytes = Uint8Array.from(atob(raw), (c) => c.charCodeAt(0));
  return new TextDecoder().decode(
    await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytes.slice(0, 12) },
      await browserKey(id),
      bytes.slice(12),
    ),
  );
}
