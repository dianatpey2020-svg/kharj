// ورود با Face ID: پاس‌کی با افزونه‌ی PRF یک راز می‌دهد که کلید داده را قفل/باز می‌کند
import * as V from './vault.js';
const rand = n => crypto.getRandomValues(new Uint8Array(n));
export const supported = async () => !!window.PublicKeyCredential &&
  await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().catch(() => false);

async function wrapKey(secret) {
  const base = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name:'HKDF', hash:'SHA-256', salt: new Uint8Array(32), info: new TextEncoder().encode('kharj-bio-v1') },
    base, { name:'AES-GCM', length:256 }, false, ['encrypt','decrypt']);
}
// فقط یک درخواست هم‌زمان؛ درخواست گیرکرده‌ی قبلی لغو می‌شود
let pending = null;
export const cancel = () => { pending?.abort(); pending = null; };
async function ask({ id, prfSalt }) {
  cancel(); pending = new AbortController();
  const a = await navigator.credentials.get({ signal: pending.signal, publicKey: { challenge: rand(32), userVerification:'required', timeout: 60000,
    allowCredentials: [{ type:'public-key', id, transports:['internal'] }], extensions: { prf: { eval: { first: prfSalt } } } } });
  const out = a.getClientExtensionResults().prf?.results?.first;
  if (!out) throw new Error('unsupported');
  return out;
}
async function store(k, ref, secret) {
  const iv = rand(12), both = new Uint8Array(48); both.set(k.salt); both.set(k.raw, 16);
  const ct = await crypto.subtle.encrypt({ name:'AES-GCM', iv }, await wrapKey(secret), both);
  const rec = { ...ref, iv, ct }; await V.writeBio(rec); return rec;
}
// خروجی: { bio } یا { pending } وقتی تأیید دوم لازم است
export async function enable(k) {
  const prfSalt = rand(32);
  const c = await navigator.credentials.create({ publicKey: { challenge: rand(32), rp: { name:'دخل و خرج من' },
    user: { id: rand(16), name:'kharj', displayName:'دخل و خرج من' }, timeout: 60000,
    pubKeyCredParams: [{ type:'public-key', alg:-7 }, { type:'public-key', alg:-257 }],
    authenticatorSelection: { authenticatorAttachment:'platform', residentKey:'required', userVerification:'required' },
    extensions: { prf: { eval: { first: prfSalt } } } } });
  const prf = c.getClientExtensionResults().prf, ref = { id: new Uint8Array(c.rawId), prfSalt };
  if (prf?.results?.first) return { bio: await store(k, ref, prf.results.first) };
  if (!prf?.enabled) throw new Error('unsupported');
  return { pending: ref };
}
export const confirmEnable = async (k, ref) => store(k, ref, await ask(ref));
export async function unlock(bio, vault, step = () => {}) {
  const secret = await ask(bio);
  step('پاسخ Face ID رسید؛ در حال بازکردن اطلاعات…');
  const both = new Uint8Array(await crypto.subtle.decrypt({ name:'AES-GCM', iv: bio.iv }, await wrapKey(secret), bio.ct));
  const raw = both.slice(16);
  return V.openWith({ salt: both.slice(0,16), raw, key: await V.importKey(raw) }, vault);
}
