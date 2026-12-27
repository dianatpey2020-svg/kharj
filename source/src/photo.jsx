// عکس دلخواه بالای صفحه؛ رمزنگاری‌شده و فقط روی همین گوشی
import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import * as V from './vault.js';
import * as C from './core.js';

const DAYS = ['یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه','شنبه'];
// تاریخ امروز؛ با گذشتن از نیمه‌شب یا بازگشت به اپ خودکار تازه می‌شود
function TodayDate() {
  const [d, setD] = useState(C.today());
  useEffect(() => {
    const tick = () => setD(C.today()), t = setInterval(tick, 30000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick); };
  }, []);
  return <time dateTime={d}>{DAYS[new Date(d + 'T12:00').getDay()]}، {C.jText(d)}</time>;
}

const MAX = 2048;
async function shrink(file) {
  const img = await createImageBitmap(file);
  const r = Math.min(1, MAX / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.92);
}

export function Photo({ k, say }) {
  const [url, setUrl] = useState(null); const [open, setOpen] = useState(false);
  const input = useRef(null);
  useEffect(() => { V.readPhoto().then(r => r && V.openWith(k, r)).then(o => o && setUrl(o.data.url)).catch(() => {}); }, [k]);
  const choose = async e => {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return;
    try {
      const next = await shrink(file);
      await V.writePhoto(await V.seal(k, { url: next }));
      setUrl(next); setOpen(false); say('عکس ذخیره شد');
    } catch { say('این عکس ذخیره نشد. عکس دیگری انتخاب کنید.'); }
  };
  return <div className="topbar">
    <button type="button" className="avatar" aria-label={url ? 'دیدن یا تغییر عکس' : 'انتخاب عکس'} onClick={() => url ? setOpen(true) : input.current.click()}>
      {url ? <img src={url} alt="" /> : <ImagePlus size={26} aria-hidden="true" />}</button>
    <div><strong>دخل و خرج من</strong><TodayDate /></div>
    <input ref={input} type="file" accept="image/*" hidden onChange={choose} />
    {open && <div className="overlay"><div className="sheet" role="dialog" aria-label="عکس من">
      <header><h2>عکس من</h2><button onClick={() => setOpen(false)}>بستن</button></header>
      <img className="full" src={url} alt="عکس انتخاب‌شده" />
      <button className="primary" onClick={() => input.current.click()}>تغییر عکس</button>
      <button className="secondary" onClick={() => V.wipePhoto().then(() => { setUrl(null); setOpen(false); say('عکس حذف شد'); })}>حذف عکس</button>
    </div></div>}
  </div>;
}
