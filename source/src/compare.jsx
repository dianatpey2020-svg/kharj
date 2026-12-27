import React, { useState } from 'react';
import * as C from './core.js';
import { CatIcon } from './icons.jsx';
const { fa, faY } = C;

const mLabel = k => `${C.MONTHS[k % 12]} ${faY(Math.floor(k / 12))}`;
const keyOf = t => { const j = C.jal(t.d); return j.jy * 12 + j.jm - 1; };

function Delta({ a, b }) {
  if (!a && !b) return <span className="delta">بدون هزینه</span>;
  if (!a) return <span className="delta up">▲ تازه</span>;
  const p = (b - a) / a * 100;
  if (Math.round(p) === 0) return <span className="delta">بدون تغییر</span>;
  return <span className={'delta ' + (p > 0 ? 'up' : 'down')}>{p > 0 ? '▲' : '▼'} {fa(Math.abs(p))}٪ {p > 0 ? 'بیشتر' : 'کمتر'}</span>;
}
// دو میله‌ی افقی با عدد؛ اولی دوره‌ی پایه (نارنجی)، دومی دوره‌ی مقایسه (آبی)
function Pair({ a, b, max, la, lb }) {
  return <>{[[a, 'c2', la], [b, 'c1', lb]].map(([v, c, l]) => <div className="cbar" key={c} aria-label={`${l}: ${fa(v)} تومان`}>
    <div><i className={c} style={{ width: `${v / max * 100}%` }} /></div><span className="num">{fa(v)}</span></div>)}</>;
}
const Legend = ({ la, lb }) => <div className="legend"><span><b className="c2" />{la}</span><span><b className="c1" />{lb}</span></div>;

export function Compare({ st, back }) {
  const exp = st.tx.filter(t => t.type === 'exp');
  const j = C.jal(C.today()), nowM = j.jy * 12 + j.jm - 1;
  const firstM = Math.min(nowM - 12, ...exp.map(keyOf));
  const lastM = Math.max(nowM, ...exp.map(keyOf));
  const months = Array.from({ length: lastM - firstM + 1 }, (_, i) => lastM - i);
  const years = [...new Set(months.map(k => Math.floor(k / 12)))];
  const [mode, setMode] = useState('month');
  const [cat, setCat] = useState('');
  const [m, setM] = useState([nowM - 1, nowM]);
  const [y, setY] = useState([j.jy - 1, j.jy]);
  const isM = mode === 'month', [pa, pb] = isM ? m : y, set = isM ? setM : setY;
  const label = k => isM ? mLabel(k) : 'سال ' + faY(k);
  const inP = (t, p) => isM ? keyOf(t) === p : Math.floor(keyOf(t) / 12) === p;
  const list = exp.filter(t => !cat || t.cat === cat);
  const total = p => C.sum(list.filter(t => inP(t, p)));
  const A = total(pa), B = total(pb);
  const open = isM ? [pa, pb].includes(nowM) : [pa, pb].includes(j.jy);

  // ردیف‌های تفکیکی: همه = دسته‌ها؛ یک دسته = شرح‌ها
  const rows = {};
  for (const t of list) for (const [i, p] of [pa, pb].entries()) if (inP(t, p)) {
    const id = cat ? (t.note ? C.norm(t.note) : '') : t.cat;
    rows[id] ||= { id, name: cat ? (t.note?.trim() || 'بدون شرح') : C.catName(t.cat), v: [0, 0] };
    rows[id].v[i] += t.amt;
  }
  const items = Object.values(rows).sort((x, z) => Math.max(...z.v) - Math.max(...x.v));
  const itemMax = Math.max(1, ...items.flatMap(r => r.v));

  // روند: دوازده ماه دو سال، یا همه‌ی سال‌ها
  const yb = isM ? Math.floor(pb / 12) : pb;
  const sumM = k => C.sum(list.filter(t => keyOf(t) === k));
  const trend = C.MONTHS.map((n, i) => ({ n, a: sumM((yb - 1) * 12 + i), b: sumM(yb * 12 + i) }));
  const trendMax = Math.max(1, ...trend.flatMap(r => [r.a, r.b]));
  const yearly = [...years].reverse().map(v => ({ v, s: C.sum(list.filter(t => Math.floor(keyOf(t) / 12) === v)) }));
  const yearMax = Math.max(1, ...yearly.map(r => r.s));

  const pick = i => <select aria-label={i ? 'دوره‌ی دوم' : 'دوره‌ی اول'} value={[pa, pb][i]}
    onChange={e => set(i ? [pa, +e.target.value] : [+e.target.value, pb])}>
    {(isM ? months : years).map(k => <option key={k} value={k}>{label(k)}</option>)}</select>;

  return <>
    <div className="pager"><h2>مقایسه‌ی هزینه‌ها</h2><button onClick={back}>بازگشت</button></div>
    <div className="seg">{[['month', 'ماه با ماه'], ['year', 'سال با سال']].map(([v, l]) =>
      <button key={v} className={mode === v ? 'on' : ''} onClick={() => setMode(v)}>{l}</button>)}</div>
    <label className="field"><span>کدام هزینه؟</span><select value={cat} onChange={e => setCat(e.target.value)}>
      <option value="">همه‌ی هزینه‌ها</option>{C.EXP.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></label>

    <section className="card">
      <div className="periods"><div><b className="dot c2" />{pick(0)}<strong><span className="num">{fa(A)}</span></strong></div>
        <div><b className="dot c1" />{pick(1)}<strong><span className="num">{fa(B)}</span></strong></div></div>
      <p className="verdict"><Delta a={A} b={B} />{(A > 0 || B > 0) && A !== B && <> · اختلاف <span className="num">{fa(Math.abs(B - A))}</span> تومان</>}</p>
      {open && <p className="hint">دوره‌ی جاری هنوز تمام نشده است.</p>}
    </section>

    <section className="card"><h3>{cat ? 'به تفکیک شرح' : 'به تفکیک دسته'}</h3>
      {items.length ? <><Legend la={label(pa)} lb={label(pb)} />
        <ul className="clist">{items.map(r => <li key={r.id}>
          <button disabled={!!cat} onClick={() => setCat(r.id)}>
            <span className="chead">{!cat && <CatIcon id={r.id} />}<strong>{r.name}</strong><Delta a={r.v[0]} b={r.v[1]} /></span>
            <Pair a={r.v[0]} b={r.v[1]} max={itemMax} la={label(pa)} lb={label(pb)} /></button></li>)}</ul>
        {!cat && <p className="hint">برای دیدن جزئیات، روی هر دسته بزنید.</p>}</>
        : <p className="hint">در این دو دوره هزینه‌ای ثبت نشده است.</p>}
    </section>

    {isM ? <section className="card"><h3>ماه به ماه <small>تومان</small></h3><Legend la={'سال ' + faY(yb - 1)} lb={'سال ' + faY(yb)} />
      <ul className="clist">{trend.map(r => <li key={r.n}><span className="chead"><strong>{r.n}</strong>{(r.a > 0 && r.b > 0) && <Delta a={r.a} b={r.b} />}</span>
        <Pair a={r.a} b={r.b} max={trendMax} la={`${r.n} ${faY(yb - 1)}`} lb={`${r.n} ${faY(yb)}`} /></li>)}</ul></section>
    : <section className="card"><h3>جمع هر سال <small>تومان</small></h3>
      <ul className="clist">{yearly.map(r => <li key={r.v}><span className="chead"><strong>{faY(r.v)}</strong></span>
        <div className="cbar"><div><i className="c1" style={{ width: `${r.s / yearMax * 100}%` }} /></div><span className="num">{fa(r.s)}</span></div></li>)}</ul></section>}
  </>;
}
