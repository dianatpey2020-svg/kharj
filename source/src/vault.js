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
async function derive(pin, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name:'PBKDF2', salt, iterations: ITER, hash:'SHA-256' }, base,
    { name:'AES-GCM', length:256 }, false, ['encrypt','decrypt']);
}
export async function newKey(pin) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { salt, key: await derive(pin, salt) };
}
export async function seal(k, data) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name:'AES-GCM', iv }, k.key, new TextEncoder().encode(JSON.stringify(data)));
  return { app:'kharj', v:1, salt: b64(k.salt), iv: b64(iv), ct: b64(new Uint8Array(ct)) };
}
export async function unseal(pin, vault) {
  const salt = unb64(vault.salt), key = await derive(pin, salt);
  const pt = await crypto.subtle.decrypt({ name:'AES-GCM', iv: unb64(vault.iv) }, key, unb64(vault.ct));
  return { k: { salt, key }, data: JSON.parse(new TextDecoder().decode(pt)) };
}
