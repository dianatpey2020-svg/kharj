import { zipSync, strToU8 } from 'fflate';
import * as C from './core.js';

const esc = s => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[<>&"]/g, c => ({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c]));
const col = i => String.fromCharCode(65 + i);
// سبک‌ها: 0 عادی، 1 عنوان، 2 سرستون، 3 متن، 4 مبلغ، 5 جمع (متن)، 6 جمع (مبلغ)، 7 درصد
const STYLES = `<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0;[Red]-#,##0"/></numFmts>
<fonts count="4"><font><sz val="11"/><name val="Tahoma"/></font><font><b/><sz val="14"/><color rgb="FF174A85"/><name val="Tahoma"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Tahoma"/></font><font><b/><sz val="11"/><name val="Tahoma"/></font></fonts>
<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F5FAE"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE4EEF9"/></patternFill></fill></fills>
<borders count="2"><border/><border><left style="thin"><color rgb="FFC9C9C4"/></left><right style="thin"><color rgb="FFC9C9C4"/></right><top style="thin"><color rgb="FFC9C9C4"/></top><bottom style="thin"><color rgb="FFC9C9C4"/></bottom></border></borders>
<cellStyleXfs count="1"><xf/></cellStyleXfs>
<cellXfs count="8"><xf/><xf fontId="1" applyFont="1"/>
<xf fontId="2" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf borderId="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1" readingOrder="2"/></xf>
<xf numFmtId="164" borderId="1" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf fontId="3" fillId="3" borderId="1" applyFont="1" applyFill="1" applyBorder="1"/>
<xf numFmtId="164" fontId="3" fillId="3" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
<xf numFmtId="9" borderId="1" applyNumberFormat="1" applyBorder="1"/></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

const cell = (v, ref, s) => {
  if (v && typeof v === 'object') {
    if (v.pct !== undefined) return `<c r="${ref}" s="7"><v>${v.pct}</v></c>`;
    return `<c r="${ref}" s="${s ?? 4}"><f>${v.f}</f><v>${v.v}</v></c>`;
  }
  if (typeof v === 'number') return `<c r="${ref}" s="${s ?? 4}"><v>${v}</v></c>`;
  return `<c r="${ref}" s="${s ?? 3}" t="inlineStr"><is><t>${esc(v)}</t></is></c>`;
};
// total: اندیس ستون‌هایی که جمع می‌خورند
function sheet({ title, head, rows, widths, total = [] }) {
  const out = [`<row r="1" ht="24" customHeight="1">${cell(title, 'A1', 1)}</row>`,
    `<row r="3" ht="22" customHeight="1">${head.map((h,i) => cell(h, col(i) + 3, 2)).join('')}</row>`];
  rows.forEach((r, n) => out.push(`<row r="${n+4}">${r.map((v,i) => cell(v, col(i) + (n+4))).join('')}</row>`));
  const last = rows.length + 3;
  if (total.length && rows.length) out.push(`<row r="${last+1}">${head.map((_, i) => {
    const ref = col(i) + (last+1);
    if (i === 0) return cell('جمع', ref, 5);
    if (!total.includes(i)) return cell('', ref, 5);
    return cell({ f:`SUBTOTAL(9,${col(i)}4:${col(i)}${last})`, v: rows.reduce((s,r) => s + r[i], 0) }, ref, 6);
  }).join('')}</row>`);
  return `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<sheetViews><sheetView workbookViewId="0" rightToLeft="1"><pane ySplit="3" topLeftCell="A4" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${widths.map((w,i) => `<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')}</cols>
<sheetData>${out.join('')}</sheetData>${rows.length ? `<autoFilter ref="A3:${col(head.length-1)}${last}"/>` : ''}
<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/></worksheet>`;
}

export function xlsx(st) {
  const acc = id => st.accounts.find(a => a.id === id)?.name || '';
  const kind = { exp:'هزینه', inc:'درآمد', trf:'انتقال' };
  const sorted = [...st.tx].sort((a,b) => a.d.localeCompare(b.d));
  const scope = t => t.scope === 'h' ? 'خانوار' : 'شخصی';
  const exp = sorted.filter(t => t.type === 'exp'), inc = sorted.filter(t => t.type === 'inc');
  const month = t => { const j = C.jal(t.d); return `${C.faY(j.jy)} - ${C.MONTHS[j.jm-1]}`; };
  // برای هر سالِ دارای داده، هر دوازده ماه
  const ys = [...new Set((sorted.length ? sorted.map(t => t.d) : [C.today()]).map(d => C.jal(d).jy))];
  const months = ys.flatMap(y => C.MONTHS.map(m => `${C.faY(y)} - ${m}`));
  const inM = (l, m) => C.sum(l.filter(t => month(t) === m));
  const part = (title, list) => ({ name: title, title, head:['ردیف','تاریخ','ماه','دسته','شرح','مبلغ (تومان)','حساب','بخش'],
    widths:[7,18,18,24,34,18,16,10], total:[5],
    rows: list.map((t,i) => [i+1, C.jText(t.d), month(t), C.catName(t.cat), t.note, t.amt, acc(t.acc), scope(t)]) });
  const catSheet = (name, list, cats) => {
    const all = C.sum(list);
    return { name, title: name, head:['دسته', ...months, 'جمع کل','سهم'],
      widths:[26, ...months.map(() => 18), 18, 9],
      total: months.map((_,i) => i+1).concat(months.length + 1),
      rows: cats.map(([id,n]) => { const l = list.filter(t => t.cat === id); return [n, ...months.map(m => inM(l, m)), C.sum(l), { pct: all ? C.sum(l) / all : 0 }]; })
        .filter(r => r[r.length-2]).sort((a,b) => b[b.length-2] - a[a.length-2]) };
  };
  const now = C.jal(C.today());
  const sheets = [
    { name:'خلاصه ماهانه', title:`خلاصه‌ی ماهانه · تاریخ خروجی: ${C.jText(C.today())}`, head:['ماه','درآمد','هزینه','تراز (مازاد/کسری)','تعداد تراکنش'],
      widths:[22,20,20,22,15], total:[1,2,3,4],
      rows: months.map(m => [m, inM(inc,m), inM(exp,m), inM(inc,m) - inM(exp,m), sorted.filter(t => month(t) === m).length]) },
    { name:'همه تراکنش‌ها', title:'همه‌ی تراکنش‌ها', head:['ردیف','تاریخ شمسی','تاریخ میلادی','نوع','دسته','شرح','مبلغ (تومان)','حساب','حساب مقصد','بخش'],
      widths:[7,18,14,9,24,34,18,16,16,10],
      rows: sorted.map((t,i) => [i+1, C.jText(t.d), t.d, kind[t.type], t.type === 'trf' ? '' : C.catName(t.cat), t.note, t.amt, acc(t.acc), t.type === 'trf' ? acc(t.toAcc) : '', t.type === 'trf' ? '' : scope(t)]) },
    part('هزینه‌ها', exp), part('درآمدها', inc),
    catSheet('هزینه به تفکیک دسته', exp, C.EXP), catSheet('درآمد به تفکیک منبع', inc, C.INC),
    { name:'بودجه', title:`بودجه‌ی ${C.MONTHS[now.jm-1]} ${C.faY(now.jy)}`, head:['دسته','سقف','مصرف‌شده','مانده','درصد مصرف'], widths:[26,18,18,18,13],
      rows: Object.keys(st.budgets).map(k => { const s = C.budgetStatus(st, k); return [k === '_all' ? 'بودجه‌ی کل' : C.catName(k), s.limit, s.spent, s.limit - s.spent, { pct: s.spent / s.limit }]; }) },
    { name:'حساب‌ها', title:'حساب‌ها', head:['حساب','موجودی اولیه','موجودی فعلی'], widths:[24,20,20], total:[1,2],
      rows: st.accounts.map(a => [a.name, a.open, C.balance(st, a.id, C.today())]) },
    { name:'سررسیدها', title:'سررسیدهای باز', head:['عنوان','نوع','دسته','سررسید بعدی','مبلغ','تکرار'], widths:[30,12,22,18,18,18],
      rows: st.dues.map(d => [d.title, d.type === 'exp' ? 'پرداختنی' : 'دریافتنی', C.catName(d.cat), C.jText(d.next), d.amt, d.monthly ? (d.count ? `${C.fa(d.count)} نوبت` : 'ماهانه') : 'یک‌بار']) },
    { name:'اهداف پس‌انداز', title:'هدف‌های پس‌انداز', head:['هدف','مبلغ هدف','پس‌انداز شده','درصد'], widths:[30,20,20,10],
      rows: st.goals.map(g => [g.name, g.target, g.saved, { pct: g.saved / g.target }]) },
  ];
  const X = '<?xml version="1.0" encoding="UTF-8"?>', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006/relationships', M = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  const f = {
    '[Content_Types].xml': `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${M}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${M}.styles+xml"/>${sheets.map((_,i) => `<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="${M}.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `${X}<Relationships xmlns="${P}"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${X}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><bookViews><workbookView/></bookViews><sheets>${sheets.map((s,i) => `<sheet name="${esc(s.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${X}<Relationships xmlns="${P}">${sheets.map((_,i) => `<Relationship Id="rId${i+1}" Type="${R}/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length+1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': STYLES };
  sheets.forEach((s,i) => { f[`xl/worksheets/sheet${i+1}.xml`] = sheet(s); });
  return zipSync(Object.fromEntries(Object.entries(f).map(([k,v]) => [k, strToU8(v)])));
}
