// گزارش ماهانه: رسم روی canvas و بسته‌بندی در PDF (بدون کتابخانه و بدون شبکه)
import * as C from './core.js';
const W = 1240, H = 1754, L = 80, R = W - 80;
const PAL = ['#2a78d6','#008300','#e87ba4','#eda100','#1baf7a','#eb6834','#8a8a85'];
const neg = s => `\u2066−${s}\u2069`; // منفی سمت چپ عدد بماند
const money = v => v < 0 ? neg(C.fa(-v)) : C.fa(v);

export async function monthlyPdf(st, jy, jm) {
  await Promise.all([400, 700].map(w => document.fonts.load(`${w} 24px Vazirmatn`, 'گزارش ۱۲۳')));
  const r = C.range(jy, jm), list = C.between(st.tx, r).sort((a,b) => a.d.localeCompare(b.d));
  const exp = list.filter(t => t.type === 'exp'), inc = list.filter(t => t.type === 'inc');
  const E = C.sum(exp), I = C.sum(inc), name = `${C.MONTHS[jm-1]} ${C.faY(jy)}`;
  const pages = []; let cv, g, y;
  const text = (s, x, yy, { size = 24, bold, color = '#111', align = 'right', max } = {}) => {
    g.font = `${bold ? 700 : 400} ${size}px Vazirmatn`; g.fillStyle = color; g.textAlign = align; g.direction = 'rtl';
    s = String(s);
    if (max && g.measureText(s).width > max) { while (s.length && g.measureText(s + '…').width > max) s = s.slice(0,-1); s += '…'; }
    g.fillText(s, x, yy);
  };
  const box = (x, yy, w, h, color, rad = 10) => { g.fillStyle = color; g.beginPath(); g.roundRect(x, yy, w, h, rad); g.fill(); };
  const flush = () => {
    if (!cv) return;
    text(`صفحه ${C.fa(pages.length + 1)}`, W/2, H - 36, { size: 18, color: '#666', align: 'center' });
    pages.push(Uint8Array.from(atob(cv.toDataURL('image/jpeg', 0.9).split(',')[1]), c => c.charCodeAt(0)));
    cv.width = cv.height = 0; cv = null;
  };
  const page = () => { flush(); cv = document.createElement('canvas'); cv.width = W; cv.height = H; g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0,0,W,H); y = 70; };
  const need = h => { if (y + h > H - 80) page(); };
  const heading = (s, h = 80) => { need(h + 70); y += 24; box(R - 8, y, 8, 36, '#1f5fae', 4); text(s, R - 22, y + 29, { size: 30, bold: true }); y += 62; };

  page();
  box(L, y, R - L, 120, I >= E ? '#0f6e43' : '#a8262b', 22);
  text(`گزارش مالی ${name}`, R - 30, y + 55, { size: 40, bold: true, color: '#fff' });
  text(`${I >= E ? '✓ مازاد' : '⚠ کسری'}: ${money(Math.abs(I - E))} تومان · تهیه: ${C.jText(C.today())}`, R - 30, y + 98, { size: 24, color: '#fff' });
  y += 140;
  const prev = C.addMonths(jy, jm, -1), pl = C.between(st.tx, C.range(prev.jy, prev.jm));
  const change = (now, before) => before ? `${now >= before ? '▲' : '▼'} ${C.fa(Math.abs(now / before - 1) * 100)}٪ نسبت به ماه قبل` : 'ماه قبل داده ندارد';
  const kpis = [['کل درآمد', money(I), change(I, C.sum(pl.filter(t => t.type === 'inc')))], ['کل هزینه', money(E), change(E, C.sum(pl.filter(t => t.type === 'exp')))],
    ['نرخ پس‌انداز', I ? (I >= E ? x => x : neg)(`${C.fa(Math.abs((I - E) / I * 100))}٪`) : '—', `${C.fa(list.length)} تراکنش`]];
  const kw = (R - L - 40) / 3;
  kpis.forEach(([a,b,c], i) => { const x = R - i * (kw + 20) - kw; box(x, y, kw, 130, '#f1f4f8', 16);
    text(a, x + kw/2, y + 36, { size: 22, color: '#555', align: 'center' }); text(b, x + kw/2, y + 80, { size: 34, bold: true, align: 'center', max: kw - 16 }); text(c, x + kw/2, y + 114, { size: 18, color: '#555', align: 'center' }); });
  y += 150;

  // نمودار دایره‌ای هزینه‌ها
  if (E) {
    heading('سهم دسته‌ها از هزینه', 380);
    const cats = C.byCat(exp), slices = cats.slice(0, 6).map(([id,v]) => [C.catName(id), v]);
    if (cats.length > 6) slices.push(['بقیه‌ی دسته‌ها', C.sum(exp) - slices.reduce((s,x) => s + x[1], 0)]);
    const cx = L + 200, cy = y + 170; let a = -Math.PI / 2;
    slices.forEach(([,v], i) => { const b = a + v / E * Math.PI * 2; g.beginPath(); g.arc(cx, cy, 170, a, b); g.arc(cx, cy, 95, b, a, true); g.closePath(); g.fillStyle = PAL[i]; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = slices.length > 1 ? 3 : 0.1; g.stroke(); a = b; });
    text('کل هزینه', cx, cy - 6, { size: 20, color: '#555', align: 'center' }); text(money(E), cx, cy + 30, { size: 26, bold: true, align: 'center', max: 170 });
    slices.forEach(([n,v], i) => { const yy = y + 24 + i * 48; box(R - 24, yy - 2, 24, 24, PAL[i], 6); text(n, R - 40, yy + 19, { max: 300 }); text(`${money(v)}  (${C.fa(v / E * 100)}٪)`, L + 430, yy + 19, { bold: true, align: 'left' }); });
    y += 360;
  }

  // هزینه‌ی روزانه
  if (E) {
    heading('هزینه‌ی روز به روز', 260);
    const days = C.monthLen(jy, jm), vals = Array.from({ length: days }, (_, i) => C.sum(exp.filter(t => t.d === C.fromJal(jy, jm, i+1))));
    const max = Math.max(...vals), step = (R - L) / days;
    vals.forEach((v,i) => { const h = v / max * 180; const x = R - (i+1) * step; if (v) box(x + 3, y + 200 - h, step - 6, h, '#2a78d6', 4); if (i % 5 === 0 || i === days - 1) text(C.fa(i+1), x + step/2, y + 232, { size: 18, color: '#555', align: 'center' }); });
    g.fillStyle = '#ccc'; g.fillRect(L, y + 201, R - L, 2);
    text(`بیشترین: ${money(max)}`, L, y + 8, { size: 18, color: '#555', align: 'left' });
    y += 250;
  }

  // درآمد و هزینه ۶ ماه
  heading(`درآمد و هزینه‌ی ۱۲ ماه سال ${C.faY(jy)}`, 320);
  const hist = C.MONTHS.map((_, i) => { const m = { jy, jm: i + 1 }, l = C.between(st.tx, C.range(m.jy, m.jm)); return [C.MONTHS[m.jm-1], C.sum(l.filter(t => t.type === 'inc')), C.sum(l.filter(t => t.type === 'exp'))]; });
  const hm = Math.max(1, ...hist.flatMap(h => [h[1], h[2]])), gw = (R - L) / 12;
  box(R - 20, y, 20, 20, '#2a78d6', 4); text('درآمد', R - 30, y + 18, { size: 20 }); box(R - 140, y, 20, 20, '#eb6834', 4); text('هزینه', R - 150, y + 18, { size: 20 }); y += 34;
  hist.forEach(([n,i1,e1], k) => { const x = R - (k+1) * gw + gw/2;
    [[i1, '#2a78d6', 2], [e1, '#eb6834', -34]].forEach(([v,c,dx]) => { const h = v / hm * 190; if (v) box(x + dx, y + 200 - h, 32, h, c, 5); });
    text(n, x, y + 232, { size: 17, align: 'center', max: gw - 4 }); });
  g.fillStyle = '#ccc'; g.fillRect(L, y + 201, R - L, 2); y += 250;

  const table = (title, heads, widths, rows) => {
    if (!rows.length) return;
    heading(title, 100);
    const line = (cells, head) => { if (head) box(L, y, R - L, 46, '#1f5fae', 8); let x = R;
      cells.forEach((c,i) => { text(c, x - 12, y + 31, { size: 21, bold: head, color: head ? '#fff' : '#111', max: widths[i] - 20 }); x -= widths[i]; }); y += 46; };
    line(heads, true);
    rows.forEach((row, n) => { if (y + 46 > H - 80) { page(); line(heads, true); } if (n % 2) box(L, y, R - L, 46, '#f3f5f8', 0); line(row); });
  };
  table('جمع هزینه‌ها به تفکیک دسته', ['دسته','تعداد','مبلغ (تومان)','سهم'], [480,160,290,150],
    C.byCat(exp).map(([id,v]) => [C.catName(id), C.fa(exp.filter(t => t.cat === id).length), money(v), `${C.fa(v / E * 100)}٪`]));
  table('درآمد به تفکیک منبع', ['منبع','تعداد','مبلغ (تومان)','سهم'], [480,160,290,150],
    C.byCat(inc).map(([id,v]) => [C.catName(id), C.fa(inc.filter(t => t.cat === id).length), money(v), `${C.fa(v / I * 100)}٪`]));
  table('عملکرد بودجه', ['دسته','سقف','مصرف','درصد'], [480,230,230,140], Object.entries(st.budgets).map(([k,limit]) => {
    const s = k === '_all' ? E : C.sum(exp.filter(t => t.cat === k)); return [k === '_all' ? 'بودجه‌ی کل' : C.catName(k), money(limit), money(s), `${s > limit ? '⚠ ' : ''}${C.fa(s / limit * 100)}٪`]; }));
  const detail = l => l.map(t => [C.jText(t.d), C.catName(t.cat), t.note || '—', money(t.amt)]);
  table('ریز درآمدها', ['تاریخ','دسته','شرح','مبلغ (تومان)'], [220,300,340,220], detail(inc));
  table('ریز هزینه‌ها', ['تاریخ','دسته','شرح','مبلغ (تومان)'], [220,300,340,220], detail(exp));
  flush();
  return toPdf(pages);
}

function toPdf(images) {
  const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
  const push = d => { const b = typeof d === 'string' ? enc.encode(d) : d; parts.push(b); len += b.length; };
  const obj = (n, head, stream) => { offs[n] = len; push(`${n} 0 obj\n${head}\n`); if (stream) { push('stream\n'); push(stream); push('\nendstream\n'); } push('endobj\n'); };
  push('%PDF-1.4\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Count ${images.length} /Kids [${images.map((_,i) => `${3+i*3} 0 R`).join(' ')}] >>`);
  images.forEach((img, i) => { const p = 3 + i*3, draw = 'q 595 0 0 842 0 0 cm /Im Do Q';
    obj(p, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im ${p+2} 0 R >> >> /Contents ${p+1} 0 R >>`);
    obj(p+1, `<< /Length ${draw.length} >>`, draw);
    obj(p+2, `<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>`, img); });
  const n = 3 + images.length*3, at = len;
  push(`xref\n0 ${n}\n0000000000 65535 f \n${offs.slice(1).map(o => String(o).padStart(10,'0') + ' 00000 n \n').join('')}trailer\n<< /Size ${n} /Root 1 0 R >>\nstartxref\n${at}\n%%EOF`);
  return new Blob(parts, { type:'application/pdf' });
}
