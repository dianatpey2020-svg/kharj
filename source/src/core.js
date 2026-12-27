import { toJalaali, toGregorian, jalaaliMonthLength } from 'jalaali-js';

export const MONTHS = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
export const SEASONS = ['بهار','تابستان','پاییز','زمستان'];
export const fa = n => Math.round(n).toLocaleString('fa-IR');
export const faY = n => n.toLocaleString('fa-IR', { useGrouping: false });
export const toEn = s => String(s).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
export const parseAmt = s => Number(toEn(s).replace(/\D/g, '')) || 0;
export const norm = s => toEn(s).replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/\u200c/g,' ').toLowerCase().trim();
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const p2 = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`;
export const today = () => iso(new Date());
export const jal = s => { const [y,m,d] = s.split('-').map(Number); return toJalaali(y,m,d); };
export const fromJal = (jy,jm,jd) => { const g = toGregorian(jy,jm,Math.min(jd, jalaaliMonthLength(jy,jm))); return `${g.gy}-${p2(g.gm)}-${p2(g.gd)}`; };
export const monthLen = jalaaliMonthLength;
export const jText = s => { const j = jal(s); return `${fa(j.jd)} ${MONTHS[j.jm-1]} ${faY(j.jy)}`; };
export const addMonths = (jy, jm, n) => { const t = jy*12 + (jm-1) + n; return { jy: Math.floor(t/12), jm: (t%12)+1 }; };
export const nextMonthly = (s, day) => { const j = jal(s); const n = addMonths(j.jy, j.jm, 1); return fromJal(n.jy, n.jm, day); };
export function yearsOf(tx, now = today()) {
  const cur = jal(now).jy, ys = tx.map(t => jal(t.d).jy);
  const a = Math.min(cur - 1, ...ys), b = Math.max(cur, ...ys);
  return Array.from({ length: b - a + 1 }, (_, i) => a + i);
}
export const range = (jy, jm, count = 1) => {
  const e = addMonths(jy, jm, count - 1);
  return [fromJal(jy, jm, 1), fromJal(e.jy, e.jm, jalaaliMonthLength(e.jy, e.jm))];
};

export const EXP = [
  ['food','خوراک و خرید روزانه','سوپر مارکت نان نانوایی میوه گوشت مرغ لبنیات خرید سوپرمارکت هایپر تره بار برنج روغن'],
  ['out','رستوران و کافه','رستوران کافه فستفود پیتزا ناهار شام قهوه'],
  ['car','حمل‌ونقل و خودرو','اسنپ تپسی تاکسی مترو اتوبوس بنزین سوخت تعمیرگاه روغن موتور پارکینگ عوارضی لاستیک کارواش'],
  ['home','مسکن و اجاره','اجاره رهن شارژ ساختمان تعمیرات منزل'],
  ['bill','قبض و ارتباطات','قبض برق آب گاز تلفن موبایل اینترنت شارژ سیم'],
  ['health','درمان و سلامت','دکتر پزشک دارو داروخانه آزمایش دندان بیمارستان درمان ورزش باشگاه'],
  ['edu','آموزش و فرزندان','مدرسه شهریه کلاس کتاب دانشگاه آموزشگاه لوازم تحریر اسباب بازی'],
  ['wear','پوشاک','لباس کفش کیف پوشاک مانتو شلوار'],
  ['fun','تفریح و سفر','سینما سفر هتل بلیط بلیت تفریح پارک کنسرت'],
  ['gift','هدیه و مناسبت','هدیه کادو تولد عیدی عروسی'],
  ['loan','قسط و وام','قسط وام اقساط'],
  ['ins','بیمه و مالیات','بیمه مالیات'],
  ['work','کاری و حرفه‌ای','دفتر پرینت نقشه نظام مهندسی نرم افزار'],
  ['other','سایر','']];
export const INC = [
  ['salary','حقوق','حقوق دستمزد پاداش'],
  ['project','درآمد پروژه و مشاوره','پروژه مشاوره نظارت طراحی حق الزحمه صورت وضعیت کارشناسی'],
  ['invest','سود و سرمایه','سود سپرده سهام'],
  ['rent','اجاره‌بها','اجاره'],
  ['oinc','سایر درآمدها','']];
export const catName = id => ([...EXP, ...INC].find(c => c[0] === id) || [0,'سایر'])[1];

export function suggest(note, type, learned) {
  const text = norm(note); if (!text) return null;
  const list = type === 'inc' ? INC : EXP;
  const words = ` ${text} `;
  const score = {};
  for (const w of text.split(/\s+/)) {
    const l = learned[type + ':' + w];
    if (l) score[l] = (score[l] || 0) + 10;
  }
  for (const [id, , keys] of list)
    for (const k of keys.split(' ').filter(Boolean))
      if (words.includes(` ${k} `)) score[id] = (score[id] || 0) + 1;
  if (words.includes(' اسنپ فود ')) score.out = (score.out || 0) + 20;
  const exact = learned[type + ':=' + text];
  if (exact) return exact;
  const best = Object.entries(score).sort((a,b) => b[1]-a[1])[0];
  return best ? best[0] : null;
}
export function learn(learned, t) {
  const out = { ...learned };
  for (const w of norm(t.note).split(/\s+/)) if (w.length > 2 && !/^\d+$/.test(w)) out[t.type + ':' + w] = t.cat;
  return out;
}

export const emptyState = () => ({ v:1, tx:[], learned:{}, budgets:{}, dues:[], goals:[], inflation:0,
  accounts:[{ id:'main', name:'حساب اصلی', open:0 }, { id:'cash', name:'نقدی', open:0 }] });

export const sum = a => a.reduce((s,t) => s + t.amt, 0);
export const between = (tx, [a,b]) => tx.filter(t => t.d >= a && t.d <= b);
export function byCat(tx) {
  const m = {}; for (const t of tx) m[t.cat] = (m[t.cat] || 0) + t.amt;
  return Object.entries(m).sort((a,b) => b[1]-a[1]);
}
export const balance = (st, acc, upto = '9999') => st.tx.reduce((s,t) => {
  if (t.d > upto) return s;
  if (t.type === 'inc' && (!acc || t.acc === acc)) return s + t.amt;
  if (t.type === 'exp' && (!acc || t.acc === acc)) return s - t.amt;
  if (t.type === 'trf' && acc) { if (t.acc === acc) s -= t.amt; if (t.toAcc === acc) s += t.amt; }
  return s;
}, st.accounts.filter(a => !acc || a.id === acc).reduce((s,a) => s + a.open, 0));

// پیش‌بینی پایان ماه: هزینه‌های متغیر با میانگین روزانه، سررسیدهای پرداخت‌نشده جداگانه
export function forecast(st, catId, now = today()) {
  const j = jal(now), r = range(j.jy, j.jm), days = monthLen(j.jy, j.jm);
  const list = between(st.tx, r).filter(t => t.type === 'exp' && (!catId || t.cat === catId) && t.d <= now);
  const all = between(st.tx, r).filter(t => t.type === 'exp' && (!catId || t.cat === catId));
  const spent = sum(all);
  const rate = sum(list.filter(t => !t.due)) / j.jd;
  const pending = sum(st.dues.filter(d => d.type === 'exp' && d.next <= r[1] && (!catId || d.cat === catId)));
  return { spent, rate, pending, days, day: j.jd, projected: spent + rate * (days - j.jd) + pending };
}
export const WARN = 85;
// نوارهای هشدار خانه برای ماه شمسی جاری
export function alerts(st, now = today()) {
  const out = [], j = jal(now);
  const list = between(st.tx, range(j.jy, j.jm));
  const inc = sum(list.filter(t => t.type === 'inc')), exp = sum(list.filter(t => t.type === 'exp'));
  if (inc > 0 && exp * 100 >= inc * WARN) {
    const left = inc - exp;
    out.push({ id:'income', over: left <= 0, text:
      left > 0 ? `هزینه‌ها دارد بالا می‌رود: فقط ${fa(Math.ceil(left / inc * 100))}٪ (${fa(left)} تومان) از درآمد این ماه مانده است.`
      : left === 0 ? 'همه‌ی درآمد این ماه خرج شده است.'
      : `هزینه‌های این ماه ${fa(-left)} تومان از درآمد بیشتر شده است.` });
  }
  for (const key of Object.keys(st.budgets)) {
    const s = budgetStatus(st, key); if (!s?.level) continue;
    const name = key === '_all' ? 'بودجه‌ی کل ماه' : `بودجه‌ی «${catName(key)}»`;
    out.push({ id:key, over: s.spent > s.limit, text:
      s.spent > s.limit ? `${name} رد شده است: ${fa(s.spent - s.limit)} تومان بیشتر از سقف.`
      : s.level === 3 ? `${name} کاملاً مصرف شده است.`
      : `${name} دارد پر می‌شود: ${fa(Math.floor(s.pct))}٪ مصرف شده است.` });
  }
  return out.sort((a,b) => b.over - a.over);
}
export function budgetStatus(st, key) {
  const limit = st.budgets[key]; if (!limit) return null;
  const f = forecast(st, key === '_all' ? null : key);
  const pct = f.spent / limit * 100;
  const level = pct >= 100 ? 3 : pct >= WARN ? 2 : 0;
  let runOut = null;
  if (level < 3 && f.projected > limit && f.rate > 0) {
    const d = f.day + Math.ceil((limit - f.spent - f.pending) / f.rate);
    runOut = Math.max(f.day, Math.min(f.days, d));
  }
  return { ...f, limit, pct, level, runOut };
}
