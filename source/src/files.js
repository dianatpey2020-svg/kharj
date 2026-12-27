import { zipSync, strToU8 } from 'fflate';
import { catName, jText } from './core.js';

export async function saveFile(name, data, type) {
  const file = new File([data], name, { type });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; }
    catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  return true;
}
const esc = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[<>&"]/g, c => ({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c]));
export function xlsx(st) {
  const acc = id => st.accounts.find(a => a.id === id)?.name || '';
  const rows = [['تاریخ شمسی','تاریخ میلادی','نوع','دسته','مبلغ (تومان)','شرح','حساب','حساب مقصد','بخش'],
    ...[...st.tx].sort((a,b) => a.d.localeCompare(b.d)).map(t => [jText(t.d), t.d,
      { exp:'هزینه', inc:'درآمد', trf:'انتقال' }[t.type], t.type === 'trf' ? '' : catName(t.cat), t.amt, t.note,
      acc(t.acc), t.type === 'trf' ? acc(t.toAcc) : '', t.scope === 'h' ? 'خانوار' : 'شخصی'])];
  const sheet = `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0" rightToLeft="1"/></sheetViews><cols><col min="1" max="9" width="20" customWidth="1"/></cols><sheetData>${rows.map(r => `<row>${r.map(c => typeof c === 'number' ? `<c><v>${c}</v></c>` : `<c t="inlineStr"><is><t>${esc(c)}</t></is></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`;
  const X = '<?xml version="1.0" encoding="UTF-8"?>', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const f = {
    '[Content_Types].xml': `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    '_rels/.rels': `${X}<Relationships xmlns="${P}"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${X}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><sheets><sheet name="تراکنش‌ها" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${X}<Relationships xmlns="${P}"><Relationship Id="rId1" Type="${R}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    'xl/worksheets/sheet1.xml': sheet };
  return zipSync(Object.fromEntries(Object.entries(f).map(([k,v]) => [k, strToU8(v)])));
}
