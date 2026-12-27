import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as C from './core.js';
import * as V from './vault.js';
import * as B from './bio.js';
import { ScanFace } from 'lucide-react';
const VERSION = '۲٫۲';
import { Photo } from './photo.jsx';
import { Compare } from './compare.jsx';
const CmpGo = ({ go }) => <button className="card cmp-go" onClick={() => { go('cmp'); scrollTo(0, 0); }}>📊 مقایسه‌ی ماه‌ها و سال‌ها</button>;
import { saveFile, shareFiles } from './files.js';
import { xlsx } from './xlsx.js';
import { monthlyPdf } from './report.js';
import { CatIcon } from './icons.jsx';
import { Plus, House, List as ListIcon, PieChart, Ellipsis, ArrowDownLeft, ArrowUpRight } from 'lucide-react';

const { fa, faY } = C;
const Money = ({ v }) => <span className="num">{v < 0 ? '−' : ''}{fa(Math.abs(v))}</span>;

function AmountInput({ value, onChange, ...p }) {
  return <input inputMode="numeric" value={value ? fa(value) : ''} placeholder="۰"
    onChange={e => onChange(Math.min(C.parseAmt(e.target.value), 1e13))} {...p} />;
}
function DateInput({ value, onChange }) {
  const j = C.jal(value), now = C.jal(C.today()).jy;
  const set = (y,m,d) => onChange(C.fromJal(y,m,d));
  const years = [...new Set([j.jy, ...Array.from({ length: 8 }, (_, i) => now - 4 + i)])].sort();
  return <div className="row3">
    <select aria-label="روز" value={j.jd} onChange={e => set(j.jy, j.jm, +e.target.value)}>
      {Array.from({ length: C.monthLen(j.jy, j.jm) }, (_, i) => <option key={i} value={i+1}>{fa(i+1)}</option>)}</select>
    <select aria-label="ماه" value={j.jm} onChange={e => set(j.jy, +e.target.value, j.jd)}>
      {C.MONTHS.map((m,i) => <option key={m} value={i+1}>{m}</option>)}</select>
    <select aria-label="سال" value={j.jy} onChange={e => set(+e.target.value, j.jm, j.jd)}>
      {years.map(y => <option key={y} value={y}>{faY(y)}</option>)}</select>
  </div>;
}
const Field = ({ label, children }) => <label className="field"><span>{label}</span>{children}</label>;
const Seg = ({ value, onChange, options }) => <div className="seg">{options.map(([v,l]) =>
  <button type="button" key={v} className={value === v ? 'on' : ''} aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>)}</div>;

function Sheet({ title, onClose, children }) {
  return <div className="overlay"><div className="sheet" role="dialog" aria-label={title}>
    <header><h2>{title}</h2><button onClick={onClose}>بستن</button></header>{children}</div></div>;
}

/* ---------- ثبت تراکنش ---------- */
function TxForm({ st, initial, onSave, onDelete, onClose }) {
  const [t, set] = useState(initial || { type:'exp', amt:0, cat:'other', note:'', d:C.today(), acc:st.accounts[0].id, toAcc:st.accounts[1]?.id, scope:'h' });
  const touched = useRef(!!initial);
  const up = x => set(o => ({ ...o, ...x }));
  const note = v => { const s = !touched.current && C.suggest(v, t.type, st.learned); up({ note: v, ...(s ? { cat: s } : {}) }); };
  const type = v => { touched.current = false; up({ type: v, cat: v === 'inc' ? 'oinc' : 'other' }); };
  const bad = !t.amt || (t.type === 'trf' && t.acc === t.toAcc);
  const accSel = (k) => <select value={t[k]} onChange={e => up({ [k]: e.target.value })}>{st.accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select>;
  return <Sheet title={initial ? 'ویرایش' : 'ثبت جدید'} onClose={onClose}>
    <Seg value={t.type} onChange={type} options={[['exp','هزینه'],['inc','درآمد'],['trf','انتقال بین حساب‌ها']]} />
    <Field label="مبلغ (تومان)"><AmountInput value={t.amt} onChange={amt => up({ amt })} autoFocus className="big" /></Field>
    <Field label="شرح (مثلاً: اسنپ تا دفتر)"><input value={t.note} maxLength="120" onChange={e => note(e.target.value)} /></Field>
    {t.type !== 'trf' && <div className="chips">{(t.type === 'inc' ? C.INC : C.EXP).map(([id,n]) =>
      <button type="button" key={id} className={t.cat === id ? 'on' : ''} aria-pressed={t.cat === id} onClick={() => { touched.current = true; up({ cat: id }); }}><CatIcon id={id} /><span>{n}</span></button>)}</div>}
    <Field label="تاریخ"><DateInput value={t.d} onChange={d => up({ d })} /></Field>
    <Field label={t.type === 'trf' ? 'از حساب' : 'حساب'}>{accSel('acc')}</Field>
    {t.type === 'trf' ? <Field label="به حساب">{accSel('toAcc')}</Field>
      : <Seg value={t.scope} onChange={scope => up({ scope })} options={[['h','خانوار'],['p','شخصی']]} />}
    <button className="primary" disabled={bad} onClick={() => onSave(t)}>ذخیره</button>
    {initial && <button className="danger" onClick={() => confirm('این تراکنش حذف شود؟') && onDelete(t)}>حذف</button>}
  </Sheet>;
}

/* ---------- نمودارها ---------- */
function Bars({ rows, total }) {
  const max = Math.max(1, ...rows.map(r => r[1]));
  if (!rows.length) return <p className="empty">هنوز داده‌ای ثبت نشده است.</p>;
  return <ul className="hbars">{rows.map(([id,v]) => <li key={id}>
    <div><span>{C.catName(id)}</span><span><Money v={v} /> <small>({fa(v / total * 100)}٪)</small></span></div>
    <div className="track"><i style={{ width: `${v / max * 100}%` }} /></div></li>)}</ul>;
}
// دوازده ماه سال، فروردین تا اسفند
function YearFlow({ data }) {
  const max = Math.max(1, ...data.flatMap(d => [d.inc, d.exp]));
  const bar = (v, c, name) => <div className="cbar" aria-label={`${name} ${fa(v)} تومان`}><div><i className={c} style={{ width: `${v / max * 100}%` }} /></div><span className="num">{fa(v)}</span></div>;
  return <>
    <div className="legend"><span><b className="c1" />درآمد</span><span><b className="c2" />هزینه</span></div>
    <ul className="clist">{data.map(x => <li key={x.label}><span className="chead"><strong>{x.label}</strong>{(x.inc > 0 || x.exp > 0) && <small>خالص <Money v={x.inc - x.exp} /></small>}</span>
      {bar(x.inc, 'c1', 'درآمد')}{bar(x.exp, 'c2', 'هزینه')}</li>)}</ul>
  </>;
}
function Line({ points }) {
  const [sel, setSel] = useState(null);
  const vals = points.map(p => p.v), min = Math.min(0, ...vals), max = Math.max(1, ...vals), n = points.length;
  const x = i => 316 - i / Math.max(1, n - 1) * 312, y = v => 8 + (max - v) / (max - min || 1) * 110;
  const i = sel == null ? n - 1 : Math.min(sel, n - 1);
  const pick = e => { const r = e.currentTarget.getBoundingClientRect(); setSel(Math.max(0, Math.min(n - 1, Math.round(((r.right - e.clientX) / r.width * 320 - 4) / 312 * (n - 1))))); };
  return <>
    <svg viewBox="0 0 320 126" className="line" direction="ltr" onPointerDown={pick} onPointerMove={pick} role="img" aria-label="روند مانده">
      <path className="zero" d={`M4 ${y(0)}H316`} />
      <path className="stroke" d={points.map((p,k) => `${k ? 'L' : 'M'}${x(k)} ${y(p.v)}`).join('')} />
      <path className="cross" d={`M${x(i)} 4V122`} /><circle cx={x(i)} cy={y(points[i].v)} r="5" />
    </svg>
    <p className="readout">{C.jText(points[i].d)}: مانده <Money v={points[i].v} /></p>
  </>;
}

function BudgetRow({ name, s }) {
  const label = ['✓ در محدوده','','⚠ نزدیک سقف','⛔ به سقف رسید'][s.level];
  return <div className={'budget l' + s.level}>
    <div><strong>{name}</strong><span className="tag">{label}</span></div>
    <div className="track"><i style={{ width: `${Math.min(100, s.pct)}%` }} /></div>
    <small><Money v={s.spent} /> از <Money v={s.limit} /> ({fa(s.pct)}٪)
      {s.runOut && <em> · با این روند حدود روز {fa(s.runOut)} ماه تمام می‌شود</em>}</small>
  </div>;
}

/* ---------- کارت خلاصه ---------- */
function Hero({ title, inc, exp, balance, days, forecast }) {
  const i = C.sum(inc), e = C.sum(exp), net = i - e;
  const tone = !i && !e ? 'idle' : net >= 0 ? 'good' : 'bad';
  const label = { idle:'هنوز تراکنشی ثبت نشده', good:'✓ مازاد (درآمد بیشتر از هزینه)', bad:'⚠ کسری (هزینه بیشتر از درآمد)' }[tone];
  const Side = ({ name, Icon, total, list }) => <div className="side">
    <span className="side-title"><Icon size={16} aria-hidden="true" />{name}</span>
    <strong><Money v={total} /></strong>
    <small>{fa(list.length)} تراکنش</small>
    <ul>{C.byCat(list).slice(0, 3).map(([id,v]) => <li key={id}><span>{C.catName(id)}</span><Money v={v} /></li>)}</ul>
  </div>;
  return <section className={'hero ' + tone}>
    <span className="badge">{label}</span>
    <small>تراز {title} (تومان)</small>
    <strong className="net"><span className="num">{net > 0 ? '+' : net < 0 ? '−' : ''}{fa(Math.abs(net))}</span></strong>
    {i > 0 && <><div className="meter"><i style={{ width: `${Math.min(100, e / i * 100)}%` }} /></div><small>{fa(e / i * 100)}٪ از درآمد خرج شده است</small></>}
    <div className="sides"><Side name="کل درآمد" Icon={ArrowDownLeft} total={i} list={inc} /><Side name="کل هزینه" Icon={ArrowUpRight} total={e} list={exp} /></div>
    <dl>
      {e > 0 && days > 0 && <div><dt>میانگین هزینه‌ی روزانه</dt><dd><Money v={e / days} /></dd></div>}
      <div><dt>موجودی همه‌ی حساب‌ها</dt><dd><Money v={balance} /></dd></div>
      {forecast && <div><dt>پیش‌بینی تقریبی آخر {forecast.month}</dt><dd><Money v={forecast.v} /></dd></div>}
    </dl>
  </section>;
}

/* ---------- خانه ---------- */
function Home({ st, go }) {
  const now = C.jal(C.today());
  const [mode, setMode] = useState('m');
  const [off, setOff] = useState(0);
  const step = { m:1, s:3, y:12 }[mode];
  const base = { m: now.jm, s: Math.floor((now.jm - 1) / 3) * 3 + 1, y: 1 }[mode];
  const start = C.addMonths(now.jy, base, off * step);
  const r = C.range(start.jy, start.jm, step);
  const title = mode === 'm' ? `${C.MONTHS[start.jm-1]} ${faY(start.jy)}` : mode === 's' ? `${C.SEASONS[(start.jm-1)/3]} ${faY(start.jy)}` : `سال ${faY(start.jy)}`;
  const [scope, setScope] = useState('all');
  const all = C.between(st.tx, r).filter(t => scope === 'all' || t.scope === scope);
  const exp = all.filter(t => t.type === 'exp'), inc = all.filter(t => t.type === 'inc');
  const history = C.MONTHS.map((_, i) => {
    const m = { jy: start.jy, jm: i + 1 };
    const l = C.between(st.tx, C.range(m.jy, m.jm)).filter(t => scope === 'all' || t.scope === scope);
    return { label: C.MONTHS[m.jm-1], inc: C.sum(l.filter(t => t.type === 'inc')), exp: C.sum(l.filter(t => t.type === 'exp')) };
  });
  const points = [];
  const end = r[1] < C.today() ? r[1] : C.today();
  for (let d = new Date(r[0] + 'T12:00'); C.iso(d) <= end; d.setDate(d.getDate() + 1)) points.push({ d: C.iso(d), v: C.balance(st, null, C.iso(d)) });
  const f = C.forecast(st);
  const futureInc = C.sum(st.dues.filter(d => d.type === 'inc' && d.next <= C.range(now.jy, now.jm)[1]));
  const endBalance = C.balance(st, null, C.today()) - (f.projected - C.sum(C.between(st.tx, C.range(now.jy, now.jm)).filter(t => t.type === 'exp' && t.d <= C.today()))) + futureInc;
  const alerts = Object.keys(st.budgets).map(k => [k, C.budgetStatus(st, k)]).filter(([,s]) => s && !s.level && s.runOut);
  const soon = new Date(); soon.setDate(soon.getDate() + 7);
  const due = st.dues.filter(d => d.next <= C.iso(soon));
  const prevM = C.addMonths(start.jy, start.jm, -1);
  const prev = C.sum(C.between(st.tx, C.range(prevM.jy, prevM.jm)).filter(t => t.type === 'exp' && (scope === 'all' || t.scope === scope)));
  return <>
    <Seg value={mode} onChange={v => { setMode(v); setOff(0); }} options={[['m','ماهانه'],['s','فصلی'],['y','سالانه']]} />
    <div className="pager"><button onClick={() => setOff(off - 1)}>قبلی</button><h2>{title}</h2><button onClick={() => setOff(off + 1)}>بعدی</button></div>
    <Seg value={scope} onChange={setScope} options={[['all','همه'],['h','خانوار'],['p','شخصی']]} />
    <Hero title={title} inc={inc} exp={exp} balance={C.balance(st, null, C.today())} days={points.length}
      forecast={st.tx.length > 0 && now.jd >= 7 ? { month: C.MONTHS[now.jm-1], v: endBalance } : null} />
    {dueReport(st) && <button className="card alert" onClick={() => go('more')}>📊 گزارش {C.MONTHS[dueReport(st).jm-1]} آماده‌ی ارسال به ایمیل است</button>}
    {due.length > 0 && <button className="card alert" onClick={() => go('more')}>⏰ {fa(due.length)} سررسید تا ۷ روز آینده یا عقب‌افتاده: {due.map(d => d.title).join('، ')}</button>}
    {alerts.length > 0 && <div className="card">{alerts.map(([k,s]) => <BudgetRow key={k} name={k === '_all' ? 'بودجه‌ی کل' : C.catName(k)} s={s} />)}</div>}
    {mode === 'm' && prev > 0 && st.inflation > 0 && <p className="card">تغییر واقعی هزینه نسبت به ماه قبل (با تورم ماهانه {st.inflation.toLocaleString('fa-IR')}٪): <span className="num">{fa(Math.abs((C.sum(exp) / (prev * (1 + st.inflation / 100)) - 1) * 100))}٪ {C.sum(exp) > prev * (1 + st.inflation / 100) ? 'افزایش' : 'کاهش'}</span></p>}
    <section className="card"><h3>هزینه به تفکیک دسته</h3><Bars rows={C.byCat(exp)} total={C.sum(exp)} /></section>
    {inc.length > 0 && <section className="card"><h3>درآمد به تفکیک منبع</h3><Bars rows={C.byCat(inc)} total={C.sum(inc)} /></section>}
    {points.length > 1 && <section className="card"><h3>جریان نقدینگی (مانده‌ی روزانه)</h3><Line key={r[0]} points={points} /></section>}
    <section className="card"><h3>جریان نقدینگی: ۱۲ ماه سال {faY(start.jy)}</h3><YearFlow data={history} />
      <details><summary>نمایش جدول</summary><table><thead><tr><th>ماه</th><th>درآمد</th><th>هزینه</th></tr></thead>
        <tbody>{history.map(h => <tr key={h.label}><td>{h.label}</td><td><Money v={h.inc} /></td><td><Money v={h.exp} /></td></tr>)}</tbody></table></details></section>
  </>;
}

/* ---------- تراکنش‌ها ---------- */
function List({ st, edit }) {
  const [q, setQ] = useState(''); const [limit, setLimit] = useState(100);
  const list = [...st.tx].filter(t => !q || C.norm(t.note + ' ' + C.catName(t.cat)).includes(C.norm(q))).sort((a,b) => b.d.localeCompare(a.d));
  const days = {}; for (const t of list.slice(0, limit)) (days[t.d] ||= []).push(t);
  return <>
    <input className="search" placeholder="جست‌وجو در شرح یا دسته" value={q} onChange={e => setQ(e.target.value)} />
    {!list.length && <p className="empty">تراکنشی نیست. با دکمه‌ی ＋ اولین مورد را ثبت کنید.</p>}
    {Object.entries(days).map(([d, l]) => <section className="card" key={d}>
      <h3><span>{C.jText(d)}</span><small>هزینه‌ی روز: <Money v={C.sum(st.tx.filter(t => t.d === d && t.type === 'exp'))} /></small></h3>
      {l.map(t => <button className="item" key={t.id} onClick={() => edit(t)}>
        <CatIcon id={t.type === 'trf' ? 'trf' : t.cat} /><span><strong>{t.type === 'trf' ? 'انتقال بین حساب‌ها' : C.catName(t.cat)}</strong><small>{t.note}</small></span>
        <span className={'amt ' + t.type}>{{ exp:'−', inc:'+', trf:'⇄' }[t.type]} <Money v={t.amt} /></span></button>)}
    </section>)}
    {list.length > limit && <button className="secondary" onClick={() => setLimit(limit + 100)}>نمایش بیشتر</button>}
  </>;
}

/* ---------- بودجه ---------- */
function Budgets({ st, update }) {
  const keys = ['_all', ...C.EXP.map(c => c[0])];
  const set = (k,v) => update(s => { const b = { ...s.budgets }; if (v) b[k] = v; else delete b[k]; return { ...s, budgets: b }; });
  const avg = k => { const n = C.jal(C.today()); const vals = [1,2,3].map(i => { const m = C.addMonths(n.jy, n.jm, -i);
    return C.sum(C.between(st.tx, C.range(m.jy, m.jm)).filter(t => t.type === 'exp' && (k === '_all' || t.cat === k))); }).filter(Boolean);
    return vals.length ? Math.round(vals.reduce((a,b) => a + b) / vals.length / 10000) * 10000 : 0; };
  return <>
    <p className="hint">سقف ماهانه را وارد کنید. برای هر ماه شمسی تکرار می‌شود. هشدار در ۸۵ و ۱۰۰ درصد.</p>
    {keys.map(k => { const s = C.budgetStatus(st, k), a = avg(k), name = k === '_all' ? 'بودجه‌ی کل ماه' : C.catName(k);
      return <section className="card" key={k}>
        <Field label={name}><AmountInput value={st.budgets[k]} onChange={v => set(k, v)} placeholder="بدون سقف" /></Field>
        {a > 0 && a !== st.budgets[k] && <button className="link" onClick={() => set(k, a)}>پیشنهاد از میانگین ماه‌های قبل: <Money v={a} /></button>}
        {s && <BudgetRow name="این ماه" s={s} />}
      </section>; })}
  </>;
}

/* ---------- بیشتر ---------- */
function Dues({ st, update }) {
  const blank = { title:'', amt:0, type:'exp', cat:'loan', next:C.today(), monthly:true, count:0 };
  const [f, setF] = useState(null);
  const up = x => setF(o => ({ ...o, ...x }));
  const pay = d => {
    if (!confirm(`«${d.title}» به مبلغ ${fa(d.amt)} تومان به‌عنوان ${d.type === 'exp' ? 'پرداخت‌شده' : 'دریافت‌شده'} ثبت شود؟`)) return;
    update(s => {
      const tx = [...s.tx, { id:C.uid(), type:d.type, amt:d.amt, cat:d.cat, note:d.title, d:C.today(), acc:s.accounts[0].id, scope:'h', due:true }];
      const done = !d.monthly || d.count === 1;
      return { ...s, tx, dues: done ? s.dues.filter(x => x.id !== d.id)
        : s.dues.map(x => x.id === d.id ? { ...x, next: C.nextMonthly(x.next, x.day), count: x.count ? x.count - 1 : 0 } : x) };
    });
  };
  return <section className="card"><h3>سررسیدها (چک، قسط، اجاره)</h3>
    {[...st.dues].sort((a,b) => a.next.localeCompare(b.next)).map(d => <div className="due" key={d.id}>
      <div><strong>{d.title}</strong><small className={d.next < C.today() ? 'late' : ''}>{d.next < C.today() ? '⚠ عقب‌افتاده · ' : ''}{C.jText(d.next)} · <Money v={d.amt} />{d.monthly ? (d.count ? ` · ${fa(d.count)} نوبت مانده` : ' · ماهانه') : ''}</small></div>
      <button onClick={() => pay(d)}>{d.type === 'exp' ? 'پرداخت شد' : 'دریافت شد'}</button>
      <button className="link" onClick={() => confirm('این سررسید حذف شود؟') && update(s => ({ ...s, dues: s.dues.filter(x => x.id !== d.id) }))}>حذف</button></div>)}
    {!f ? <button className="secondary" onClick={() => setF(blank)}>افزودن سررسید</button> : <div className="form">
      <Seg value={f.type} onChange={type => up({ type, cat: type === 'exp' ? 'loan' : 'project' })} options={[['exp','پرداختنی'],['inc','دریافتنی']]} />
      <Field label="عنوان"><input value={f.title} maxLength="60" onChange={e => up({ title: e.target.value })} /></Field>
      <Field label="مبلغ (تومان)"><AmountInput value={f.amt} onChange={amt => up({ amt })} /></Field>
      <Field label="دسته"><select value={f.cat} onChange={e => up({ cat: e.target.value })}>{(f.type === 'exp' ? C.EXP : C.INC).map(([i,n]) => <option key={i} value={i}>{n}</option>)}</select></Field>
      <Field label="تاریخ اولین سررسید"><DateInput value={f.next} onChange={next => up({ next })} /></Field>
      <Seg value={f.monthly} onChange={monthly => up({ monthly })} options={[[true,'هر ماه'],[false,'یک‌بار']]} />
      {f.monthly && <Field label="تعداد نوبت (خالی = نامحدود)"><AmountInput value={f.count} onChange={count => up({ count: Math.min(count, 600) })} /></Field>}
      <button className="primary" disabled={!f.title || !f.amt} onClick={() => { update(s => ({ ...s, dues: [...s.dues, { ...f, id:C.uid(), day: C.jal(f.next).jd }] })); setF(null); }}>ذخیره</button>
    </div>}
  </section>;
}
function Goals({ st, update }) {
  const [name, setName] = useState(''); const [target, setTarget] = useState(0); const [add, setAdd] = useState({});
  const patch = (id, x) => update(s => ({ ...s, goals: s.goals.map(g => g.id === id ? { ...g, ...x } : g) }));
  return <section className="card"><h3>هدف‌های پس‌انداز</h3>
    {st.goals.map(g => <div className="budget l0" key={g.id}><div><strong>{g.name}</strong><button className="link" onClick={() => confirm('هدف حذف شود؟') && update(s => ({ ...s, goals: s.goals.filter(x => x.id !== g.id) }))}>حذف</button></div>
      <div className="track"><i style={{ width: `${Math.min(100, g.saved / g.target * 100)}%` }} /></div>
      <small><Money v={g.saved} /> از <Money v={g.target} /> ({fa(g.saved / g.target * 100)}٪)</small>
      <div className="row2"><AmountInput value={add[g.id]} onChange={v => setAdd({ ...add, [g.id]: v })} aria-label="مبلغ پس‌انداز" />
        <button disabled={!add[g.id]} onClick={() => { patch(g.id, { saved: g.saved + add[g.id] }); setAdd({ ...add, [g.id]: 0 }); }}>افزودن به هدف</button></div></div>)}
    <Field label="نام هدف"><input value={name} maxLength="50" onChange={e => setName(e.target.value)} /></Field>
    <Field label="مبلغ هدف"><AmountInput value={target} onChange={setTarget} /></Field>
    <button className="secondary" disabled={!name || !target} onClick={() => { update(s => ({ ...s, goals: [...s.goals, { id:C.uid(), name, target, saved:0 }] })); setName(''); setTarget(0); }}>افزودن هدف</button>
  </section>;
}
function Accounts({ st, update }) {
  const [name, setName] = useState('');
  return <section className="card"><h3>حساب‌ها</h3>
    {st.accounts.map(a => <div key={a.id}><Field label={`موجودی اولیه‌ی «${a.name}»`}><AmountInput value={a.open}
      onChange={open => update(s => ({ ...s, accounts: s.accounts.map(x => x.id === a.id ? { ...x, open } : x) }))} /></Field>
      <small>موجودی فعلی: <Money v={C.balance(st, a.id, C.today())} /></small></div>)}
    <Field label="حساب جدید"><input value={name} maxLength="40" onChange={e => setName(e.target.value)} /></Field>
    <button className="secondary" disabled={!name} onClick={() => { update(s => ({ ...s, accounts: [...s.accounts, { id:C.uid(), name, open:0 }] })); setName(''); }}>افزودن حساب</button>
  </section>;
}
function Data({ st, update, k, lock, say, changePin }) {
  const last = localStorage.getItem('lastBackup');
  const backup = async () => {
    const ok = await saveFile(`kharj-backup-${C.today()}.json`, JSON.stringify(await V.seal(k, st)), 'application/json');
    if (ok) { localStorage.setItem('lastBackup', C.today()); say('فایل پشتیبان آماده شد'); }
  };
  const restore = async e => {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return;
    try {
      const v = JSON.parse(await file.text()); if (v.app !== 'kharj') throw 0;
      const pin = prompt('رمز همان زمانی که پشتیبان گرفتید:'); if (!pin) return;
      const { data } = await V.unseal(C.toEn(pin), v);
      if (!confirm(`داده‌های فعلی با ${fa(data.tx.length)} تراکنش پشتیبان جایگزین شود؟`)) return;
      update(() => ({ ...C.emptyState(), ...data })); say('بازیابی انجام شد');
    } catch { alert('بازیابی نشد: فایل یا رمز درست نیست.'); }
  };
  return <section className="card"><h3>داده و امنیت</h3>
    <p className="hint">آخرین پشتیبان: {last ? C.jText(last) : 'هنوز گرفته نشده'}</p>
    <button className="primary" onClick={backup}>پشتیبان رمزنگاری‌شده</button>
    <label className="secondary file">بازیابی از پشتیبان<input type="file" accept=".json,application/json" onChange={restore} /></label>
    <button className="secondary" onClick={() => confirm('فایل Excel رمز ندارد. ادامه می‌دهید؟') && saveFile(`kharj-${C.today()}.xlsx`, xlsx(st), XLSX_TYPE)}>خروجی Excel (همه‌ی اطلاعات)</button>
    <Field label="تورم ماهانه (٪) برای مقایسه"><input inputMode="decimal" defaultValue={st.inflation || ''} onChange={e => update(s => ({ ...s, inflation: Math.min(100, parseFloat(C.toEn(e.target.value).replace(/[٫،,]/g,'.')) || 0) }))} /></Field>
    <button className="secondary" onClick={changePin}>تغییر رمز</button>
    <button className="secondary" onClick={lock}>قفل‌کردن اپ</button>
  </section>;
}

/* ---------- گزارش ماهانه ---------- */
const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const monthKey = m => m.jy * 100 + m.jm;
// آخرین ماه تمام‌شده‌ای که داده دارد و هنوز گزارشش فرستاده نشده
function dueReport(st) {
  const n = C.jal(C.today()), m = C.addMonths(n.jy, n.jm, -1);
  return (st.reported || 0) < monthKey(m) && C.between(st.tx, C.range(m.jy, m.jm)).length ? m : null;
}
function Report({ st, update, say }) {
  const n = C.jal(C.today());
  const years = C.yearsOf(st.tx).reverse();
  const months = years.flatMap(jy => C.MONTHS.map((_, i) => ({ jy, jm: i + 1 })));
  const [pick, setPick] = useState(() => monthKey(dueReport(st) || n));
  const [files, setFiles] = useState(null); const [busy, setBusy] = useState(false);
  const m = months.find(x => monthKey(x) === pick);
  useEffect(() => setFiles(null), [pick, st.tx, st.budgets]);
  const make = async () => {
    setBusy(true);
    try {
      const tag = `${m.jy}-${String(m.jm).padStart(2,'0')}`;
      const pdf = await monthlyPdf(st, m.jy, m.jm);
      const only = { ...st, tx: C.between(st.tx, C.range(m.jy, m.jm)) };
      setFiles([new File([pdf], `kharj-report-${tag}.pdf`, { type:'application/pdf' }), new File([xlsx({ ...st, tx: only.tx })], `kharj-${tag}.xlsx`, { type: XLSX_TYPE })]);
    } catch { alert('ساخت گزارش ناموفق بود.'); }
    setBusy(false);
  };
  const send = async () => {
    if (!await shareFiles(files, `گزارش مالی ${C.MONTHS[m.jm-1]} ${faY(m.jy)}`)) return;
    if (monthKey(m) < monthKey(n)) update(s => ({ ...s, reported: Math.max(s.reported || 0, monthKey(m)) }));
    say('گزارش تحویل شد');
  };
  return <section className="card"><h3>گزارش ماهانه برای ایمیل</h3>
    <Field label="ماه"><select value={pick} onChange={e => setPick(+e.target.value)}>{years.map(y => <optgroup key={y} label={'سال ' + faY(y)}>{months.filter(x => x.jy === y).map(x => <option key={monthKey(x)} value={monthKey(x)}>{C.MONTHS[x.jm-1]} {faY(x.jy)}</option>)}</optgroup>)}</select></Field>
    {!files ? <button className="primary" disabled={busy} onClick={make}>{busy ? 'در حال ساخت…' : 'ساخت گزارش (PDF + Excel)'}</button>
      : <button className="primary" onClick={send}>ارسال با ایمیل</button>}
    <p className="hint">در پنجره‌ی اشتراک‌گذاری، Mail را انتخاب کنید و نشانی خود را بنویسید. این دو فایل رمز ندارند.</p>
  </section>;
}

/* ---------- Face ID ---------- */
function BioCard({ k, bio, setBio, say }) {
  const [can, setCan] = useState(null); const [pending, setPending] = useState(null); const [err, setErr] = useState('');
  useEffect(() => { B.supported().then(setCan); }, []);
  const fail = e => setErr(e.message === 'unsupported' ? 'این نسخه‌ی iOS از این روش پشتیبانی نمی‌کند. iOS را به‌روز کنید.' : 'انجام نشد. دوباره تلاش کنید و مطمئن شوید iCloud Keychain روشن است.');
  const done = rec => { setBio(rec); setPending(null); say('ورود با Face ID فعال شد'); };
  const start = async () => { setErr(''); try { const r = await B.enable(k); r.bio ? done(r.bio) : setPending(r.pending); } catch (e) { fail(e); } };
  const finish = async () => { setErr(''); try { done(await B.confirmEnable(k, pending)); } catch (e) { fail(e); } };
  return <section className="card"><h3>ورود با Face ID</h3>
    {bio ? <><p className="hint">✓ فعال است. رمز همچنان به‌عنوان راه جایگزین کار می‌کند.</p>
      <button className="secondary" onClick={() => V.wipeBio().then(() => { setBio(null); say('Face ID غیرفعال شد'); })}>غیرفعال‌کردن</button></>
    : can === false ? <p className="hint">Face ID در این مرورگر در دسترس نیست.</p>
    : <button className="primary" onClick={pending ? finish : start}>{pending ? 'تأیید نهایی با Face ID' : 'فعال‌کردن Face ID'}</button>}
    {err && <p role="alert" className="late">{err}</p>}
    <p className="hint">نسخه‌ی برنامه: {VERSION}</p>
  </section>;
}
// iOS نمایش Face ID را فقط در پاسخ به لمس کاربر تضمین می‌کند؛ پس خودکار صدا زده نمی‌شود
// iOS نمایش Face ID را فقط در پاسخ به لمس کاربر تضمین می‌کند؛ پس خودکار صدا زده نمی‌شود
function BioUnlock({ bio, vault, onOpen }) {
  const [err, setErr] = useState(''); const [info, setInfo] = useState('');
  const run = useRef(0), timer = useRef(null);
  const stop = () => { run.current++; clearTimeout(timer.current); B.cancel(); };
  useEffect(() => stop, []);
  const go = async () => {
    stop(); const me = run.current;
    setErr(''); setInfo('۱) منتظر پاسخ آیفون…');
    const fail = m => { setInfo(''); setErr(m + ' می‌توانید با رمز وارد شوید.'); };
    timer.current = setTimeout(() => { stop(); fail('آیفون در ۳۰ ثانیه پاسخی نداد (کد: TIMEOUT).'); }, 30000);
    let step = 1;
    try {
      const out = await B.unlock(bio, vault, t => { step = 2; if (me === run.current) setInfo('۲) ' + t); });
      if (me !== run.current) return;
      clearTimeout(timer.current); onOpen(out);
    } catch (e) {
      if (me !== run.current) return;
      clearTimeout(timer.current);
      fail(`ورود با Face ID انجام نشد (کد: ${step}-${e.message === 'unsupported' ? 'NO-PRF' : e.name}).`);
    }
  };
  return <><button type="button" className="faceid" onClick={go}><ScanFace size={44} aria-hidden="true" /><span>ورود با Face ID</span></button>
    {info && <p role="status" className="hint">{info}</p>}{err && <p role="alert" className="late">{err}</p>}<p className="hint">نسخه‌ی {VERSION}</p><p className="hint or">یا با رمز</p></>;
}

/* ---------- قفل ---------- */
function PinForm({ title, confirmIt, action, busyText, children, top }) {
  const [a, setA] = useState(''); const [b, setB] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async e => {
    e.preventDefault(); const pin = C.toEn(a);
    if (confirmIt && pin.length < 6) return setErr('رمز باید دست‌کم ۶ نویسه باشد.');
    if (confirmIt && pin !== C.toEn(b)) return setErr('تکرار رمز یکسان نیست.');
    setBusy(true); setErr('');
    const msg = await action(pin); if (msg) { setErr(msg); setBusy(false); setA(''); }
  };
  return <form className="lock" onSubmit={submit}><h1>{title}</h1>{top}
    <input type="password" placeholder="رمز" aria-label="رمز" value={a} onChange={e => setA(e.target.value)} autoComplete="off" />
    {confirmIt && <input type="password" placeholder="تکرار رمز" aria-label="تکرار رمز" value={b} onChange={e => setB(e.target.value)} autoComplete="off" />}
    <button className="primary" disabled={busy || !a}>{busy ? busyText : 'تأیید'}</button>
    {err && <p role="alert" className="late">{err}</p>}{children}</form>;
}

function App() {
  const standalone = window.navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const [skip, setSkip] = useState(standalone);
  const [vault, setVault] = useState(undefined);
  const [session, setSession] = useState(null); // { k, st }
  const [tab, setTab] = useState('home'); const [form, setForm] = useState(null);
  const [toast, setToast] = useState(''); const [pinChange, setPinChange] = useState(false);
  const [bio, setBio] = useState(null);
  useEffect(() => { V.readBio().then(b => setBio(b || null)).catch(() => {}); }, []);
  const ref = useRef(null), queue = useRef(Promise.resolve()), hiddenAt = useRef(0);
  ref.current = session;
  useEffect(() => { V.readVault().then(v => setVault(v || null)).catch(() => setVault('error')); navigator.storage?.persist?.(); }, []);
  useEffect(() => {
    const h = () => {
      if (document.hidden) { hiddenAt.current = Date.now(); document.body.classList.add('veil'); }
      else { document.body.classList.remove('veil');
        if (ref.current && Date.now() - hiddenAt.current > 60000) { setSession(null); setForm(null); setPinChange(false); queue.current.then(V.readVault).then(setVault); } }
    };
    document.addEventListener('visibilitychange', h); return () => document.removeEventListener('visibilitychange', h);
  }, []);
  const say = setToast;
  useEffect(() => {
    // نسخه‌ی تازه: اگر قفل است خودکار بارگذاری شود، وگرنه اطلاع بده
    const h = () => ref.current ? setToast('نسخه‌ی جدید دریافت شد؛ اپ را ببندید و دوباره باز کنید') : location.reload();
    window.addEventListener('app-updated', h); return () => window.removeEventListener('app-updated', h);
  }, []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 6000); return () => clearTimeout(t); }, [toast]);
  const persist = (k, st) => { queue.current = queue.current.then(async () => V.writeVault(await V.seal(k, st))).catch(() => alert('ذخیره نشد! فضای گوشی را بررسی و پشتیبان بگیرید.')); };
  const update = fn => {
    const cur = ref.current; if (!cur) return;
    const st = fn(cur.st); ref.current = { k: cur.k, st }; setSession(ref.current); persist(cur.k, st);
  };
  const lock = () => { setSession(null); setForm(null); queue.current.then(V.readVault).then(setVault); };

  if (!skip) return <div className="lock"><h1>نصب روی آیفون</h1>
    <ol><li>این صفحه را در Safari باز کنید.</li><li>دکمه‌ی اشتراک‌گذاری (Share) را بزنید.</li><li>گزینه‌ی Add to Home Screen را انتخاب کنید.</li><li>اگر گزینه‌ی Open as Web App دیدید، روشن باشد.</li><li>اپ را از آیکون صفحه‌ی اصلی باز کنید و آنجا رمز بسازید.</li></ol>
    <p className="hint">داده‌ی Safari و داده‌ی اپ صفحه‌ی اصلی از هم جداست.</p>
    <button className="link" onClick={() => setSkip(true)}>فقط آزمایش در مرورگر</button></div>;
  if (vault === undefined) return null;
  if (vault === 'error') return <p className="lock">حافظه‌ی مرورگر در دسترس نیست. حالت مرور خصوصی را خاموش کنید.</p>;
  if (!session && !vault) return <PinForm key="new" title="یک رمز بسازید" confirmIt busyText="در حال ساخت…"
    action={async pin => { const k = await V.newKey(pin), st = C.emptyState(); const v = await V.seal(k, st); await V.writeVault(v); setVault(v); setSession({ k, st }); }}>
    <p className="hint">اگر رمز را فراموش کنید، داده‌ها قابل بازیابی نیست. عبارت ترکیبی حرف و عدد امن‌تر از ۶ رقم است.</p></PinForm>;
  if (!session) return <PinForm key="unlock" title="دخل و خرج من" busyText="در حال بازکردن…"
    top={bio && <BioUnlock bio={bio} vault={vault} onOpen={({ k, data }) => { localStorage.removeItem('fails'); setSession({ k, st: { ...C.emptyState(), ...data } }); }} />}
    action={async pin => {
      const wait = +localStorage.getItem('waitUntil') - Date.now();
      if (wait > 0) return `${fa(Math.ceil(wait / 1000))} ثانیه صبر کنید.`;
      try { const { k, data } = await V.unseal(pin, vault); localStorage.removeItem('fails'); setSession({ k, st: { ...C.emptyState(), ...data } }); }
      catch { const n = +localStorage.getItem('fails') + 1; localStorage.setItem('fails', n);
        if (n >= 5) localStorage.setItem('waitUntil', Date.now() + Math.min(900, 30 * 2 ** (n - 5)) * 1000);
        return 'رمز درست نیست.'; }
    }}>
    <button type="button" className="link" onClick={() => { if (prompt('همه‌ی داده‌ها برای همیشه پاک می‌شود. برای تأیید بنویسید: حذف') === 'حذف') V.wipeVault().then(V.wipeBio).then(V.wipePhoto).then(() => { setBio(null); setVault(null); }); }}>رمز را فراموش کرده‌ام</button></PinForm>;
  if (pinChange) return <PinForm key="chg" title="رمز جدید" confirmIt busyText="در حال تغییر…"
    action={async pin => { const k = await V.newKey(pin); await queue.current; const st = ref.current.st; await V.writeVault(await V.seal(k, st)); const old = await V.readPhoto(); if (old) await V.writePhoto(await V.seal(k, (await V.openWith(ref.current.k, old)).data)); await V.wipeBio(); setBio(null); setSession({ k, st }); setPinChange(false); say('رمز تغییر کرد. Face ID را دوباره فعال و پشتیبان تازه بگیرید.'); }}>
    <button type="button" className="link" onClick={() => setPinChange(false)}>انصراف</button></PinForm>;

  const { st, k } = session;
  const save = t => {
    const old = st.tx.find(x => x.id === t.id);
    const rec = { ...t, id: t.id || C.uid(), note: t.note.trim(), cat: t.type === 'trf' ? 'trf' : t.cat };
    const next = { ...st, tx: old ? st.tx.map(x => x.id === rec.id ? rec : x) : [...st.tx, rec], learned: rec.type === 'trf' || !rec.note ? st.learned : C.learn(st.learned, rec) };
    update(() => next); setForm(null);
    const warn = ['_all', rec.cat].map(key => [key, C.budgetStatus(next, key)]).filter(([key, s]) => rec.type === 'exp' && s && s.level > (C.budgetStatus(st, key)?.level || 0));
    say(warn.length ? warn.map(([key, s]) => `⚠ ${key === '_all' ? 'بودجه‌ی کل' : C.catName(key)}: ${fa(s.pct)}٪ مصرف شد`).join(' — ') : 'ذخیره شد');
  };
  const props = { st, update };
  return <>
    <main>
      {tab === 'home' && <><Photo k={k} say={say} />{C.alerts(st).map(a => <button key={a.id} role="alert" className={'banner' + (a.over ? ' over' : '')} onClick={() => { setTab(a.id === 'income' ? 'list' : 'budget'); scrollTo(0, 0); }}>{a.over ? '⛔' : '⚠️'} {a.text}</button>)}{!bio && <button className="card alert" onClick={() => setTab('more')}>🔓 برای ورود بدون رمز، Face ID را فعال کنید</button>}<CmpGo go={setTab} /><Home st={st} go={setTab} /></>}
      {tab === 'cmp' && <Compare st={st} back={() => setTab('home')} />}
      {tab === 'list' && <List st={st} edit={setForm} />}
      {tab === 'budget' && <Budgets {...props} />}
      {tab === 'more' && <><CmpGo go={setTab} /><BioCard k={k} bio={bio} setBio={setBio} say={say} /><Report st={st} update={update} say={say} /><Dues {...props} /><Accounts {...props} /><Goals {...props} /><Data {...props} k={k} lock={lock} say={say} changePin={() => setPinChange(true)} /></>}
    </main>
    <nav>{[['home','خانه',House],['list','تراکنش‌ها',ListIcon],['add','ثبت جدید',Plus],['budget','بودجه',PieChart],['more','بیشتر',Ellipsis]].map(([id,l,Icon]) =>
      id === 'add'
        ? <div className="add-slot" key={id}><button className="add" aria-label={l} onClick={() => setForm('new')}><Icon size={32} strokeWidth={2.6} aria-hidden="true" /></button></div>
        : <button key={id} className={tab === id ? 'on' : ''} onClick={() => { setTab(id); scrollTo(0, 0); }}><Icon size={22} aria-hidden="true" /><span>{l}</span></button>)}</nav>
    {form && <TxForm st={st} initial={form === 'new' ? null : form} onSave={save} onClose={() => setForm(null)}
      onDelete={t => { update(s => ({ ...s, tx: s.tx.filter(x => x.id !== t.id) })); setForm(null); }} />}
    {toast && <div className="toast" role="status" onClick={() => setToast('')}>{toast}</div>}
  </>;
}

createRoot(document.getElementById('root')).render(<App />);
if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller;
  if (had) navigator.serviceWorker.addEventListener('controllerchange', () => window.dispatchEvent(new Event('app-updated')));
  navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => {});
}
