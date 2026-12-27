const DB = 'kharj', STORE = 'kv', ITER = 600000;
const open = () => new Promise((ok, no) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(STORE);
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
async function run(mode, fn) {
  const db = await open();
  return new Promise((ok, no) => {
    const tx = db.transaction(STORE, mode); const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => { db.close(); ok(req.result); };
    tx.onerror = tx.onabort = () => { db.close(); no(tx.error); };
  });
}
export const readVault = () => run('readonly', s => s.get('vault'));
export const writeVault = v => run('readwrite', s => s.put(v, 'vault'));
export const wipeVault = () => run('readwrite', s => s.delete('vault'));

const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export const importKey = raw => crypto.subtle.importKey('raw', raw, { name:'AES-GCM' }, false, ['encrypt','decrypt']);
async function derive(pin, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const raw = new Uint8Array(await crypto.subtle.deriveBits({ name:'PBKDF2', salt, iterations: ITER, hash:'SHA-256' }, base, 256));
  return { salt, raw, key: await importKey(raw) };
}
export const newKey = pin => derive(pin, crypto.getRandomValues(new Uint8Array(16)));
export async function seal(k, data) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name:'AES-GCM', iv }, k.key, new TextEncoder().encode(JSON.stringify(data)));
  return { app:'kharj', v:1, salt: b64(k.salt), iv: b64(iv), ct: b64(new Uint8Array(ct)) };
}
export async function openWith(k, vault) {
  const pt = await crypto.subtle.decrypt({ name:'AES-GCM', iv: unb64(vault.iv) }, k.key, unb64(vault.ct));
  return { k, data: JSON.parse(new TextDecoder().decode(pt)) };
}
export const unseal = async (pin, vault) => openWith(await derive(pin, unb64(vault.salt)), vault);
export const readBio = () => run('readonly', s => s.get('bio'));
export const writeBio = v => run('readwrite', s => s.put(v, 'bio'));
export const wipeBio = () => run('readwrite', s => s.delete('bio'));
export const readPhoto = () => run('readonly', s => s.get('photo'));
export const writePhoto = v => run('readwrite', s => s.put(v, 'photo'));
export const wipePhoto = () => run('readwrite', s => s.delete('photo'));
