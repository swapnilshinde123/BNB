// Reads a host's own Excel (.xlsx) or CSV sheet of income and expenses and turns each row into an accounts entry.
// No library: an .xlsx file is a zip of XML files, unzipped here with the browser's DecompressionStream.

export type ImportRow = {line: number; date: string; propertyId: string; property: string; kind: 'income' | 'expense' | ''; category: string; amount: number; note: string; problem: string; duplicate: boolean};
type Home = {id: string; name: string};
type Existing = {propertyId: string; kind: string; category: string; amount: number; date: string; note: string};

const xmlText = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&amp;/g, '&');

async function inflate(data: Uint8Array) {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** The files inside a zip, by name, read from its central directory. */
async function unzip(buf: Uint8Array, wanted: (name: string) => boolean) {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let end = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 66000); i--) if (view.getUint32(i, true) === 0x06054b50) { end = i; break; }
  if (end < 0) throw new Error('This file is not a valid Excel file. Save it as .xlsx or .csv and try again.');
  const count = view.getUint16(end + 10, true);
  let p = view.getUint32(end + 16, true);
  const out = new Map<string, string>();
  const dec = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (view.getUint32(p, true) !== 0x02014b50) break;
    const method = view.getUint16(p + 10, true), size = view.getUint32(p + 20, true), nameLen = view.getUint16(p + 28, true), extra = view.getUint16(p + 30, true), comment = view.getUint16(p + 32, true), local = view.getUint32(p + 42, true);
    const name = dec.decode(buf.subarray(p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extra + comment;
    if (!wanted(name)) continue;
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true), raw = buf.subarray(start, start + size);
    if (method === 0) out.set(name, dec.decode(raw));
    else if (method === 8) out.set(name, dec.decode(await inflate(raw)));
  }
  return out;
}

const colIndex = (ref: string) => { let n = 0; for (const ch of ref.replace(/\d+/g, '')) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };

/** The rows of the first sheet (or the one named "Entries") as text, with Excel date numbers kept as numbers. */
export async function xlsxRows(buf: Uint8Array): Promise<(string | number)[][]> {
  const files = await unzip(buf, n => n === 'xl/workbook.xml' || n === 'xl/_rels/workbook.xml.rels' || n === 'xl/sharedStrings.xml' || /^xl\/worksheets\/[^/]+\.xml$/.test(n));
  const book = files.get('xl/workbook.xml') || '', rels = files.get('xl/_rels/workbook.xml.rels') || '';
  const sheets = [...book.matchAll(/<sheet\b[^>]*>/g)].map(m => ({name: xmlText(/name="([^"]*)"/.exec(m[0])?.[1] || ''), rid: /r:id="([^"]*)"/.exec(m[0])?.[1] || ''}));
  const pick = sheets.find(s => /^entries$/i.test(s.name.trim())) || sheets.find(s => !/how to|help|guide|read ?me/i.test(s.name)) || sheets[0];
  let target = pick && new RegExp('<Relationship[^>]*Id="' + pick.rid + '"[^>]*Target="([^"]*)"').exec(rels)?.[1];
  if (!target && pick) target = new RegExp('<Relationship[^>]*Target="([^"]*)"[^>]*Id="' + pick.rid + '"').exec(rels)?.[1];
  const path = target ? 'xl/' + target.replace(/^\/?xl\//, '').replace(/^\//, '') : [...files.keys()].find(k => k.startsWith('xl/worksheets/'));
  const sheet = path && files.get(path);
  if (!sheet) throw new Error('No sheet was found in this file.');
  const shared = [...(files.get('xl/sharedStrings.xml') || '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => xmlText([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(t => t[1]).join('')));
  const rows: (string | number)[][] = [];
  for (const r of sheet.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const row: (string | number)[] = [];
    for (const c of r[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = c[1], body = c[2] || '', ref = /r="([A-Z]+\d+)"/.exec(attrs)?.[1], type = /t="([^"]*)"/.exec(attrs)?.[1];
      const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
      let value: string | number = '';
      if (type === 's' && v !== undefined) value = shared[Number(v)] ?? '';
      else if (type === 'inlineStr') value = xmlText([...body.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(t => t[1]).join(''));
      else if (type === 'str' || type === 'b' || type === 'e') value = xmlText(v || '');
      else if (v !== undefined) value = Number(v);
      row[ref ? colIndex(ref) : row.length] = value;
    }
    rows.push(Array.from(row, x => x ?? ''));
  }
  return rows;
}

export function csvRows(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], cell = '', quoted = false;
  text = text.replace(/^\ufeff/, '');
  const sep = (text.split(/\r?\n/)[0].match(/;/g)?.length || 0) > (text.split(/\r?\n/)[0].match(/,/g)?.length || 0) ? ';' : ',';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++ } else if (ch === '"') quoted = false; else cell += ch; continue }
    if (ch === '"') quoted = true;
    else if (ch === sep) { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = '' }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const pad = (n: number) => String(n).padStart(2, '0');
const valid = (y: number, m: number, d: number) => { const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d && y >= 2000 && y <= 2099 ? `${y}-${pad(m)}-${pad(d)}` : '' };

/** Dates as Indian sheets write them: an Excel date number, 24/12/2026, 24-12-2026, 2026-12-24, 24 Dec 2026, Dec 24 2026. Day comes first. */
export function readDate(v: string | number): string {
  if (typeof v === 'number' || /^\d{5}(\.\d+)?$/.test(String(v).trim())) {
    const n = Math.floor(Number(v)); if (n < 30000 || n > 80000) return '';
    const t = new Date(Date.UTC(1899, 11, 30) + n * 86400000); return valid(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
  }
  const s = String(v).trim().toLowerCase().replace(/(\d)(st|nd|rd|th)\b/g, '$1').replace(/,/g, ' ').replace(/\s+/g, ' ');
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s); if (m) return valid(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{2,4})$/.exec(s); if (m) return valid(+m[3] < 100 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);
  m = /^(\d{1,2})[-/ ]([a-z]{3})[a-z]*[-/ ](\d{2,4})$/.exec(s); if (m && MONTHS.includes(m[2])) return valid(+m[3] < 100 ? 2000 + +m[3] : +m[3], MONTHS.indexOf(m[2]) + 1, +m[1]);
  m = /^([a-z]{3})[a-z]* (\d{1,2}) (\d{4})$/.exec(s); if (m && MONTHS.includes(m[1])) return valid(+m[3], MONTHS.indexOf(m[1]) + 1, +m[2]);
  return '';
}

/** Rupees as written in a sheet, in paise: 1500, 1,500.50, ₹ 1,500, Rs. 1500, (1500). */
export function readAmount(v: string | number): number {
  if (typeof v === 'number') return Math.round(Math.abs(v) * 100);
  const s = String(v).replace(/₹|rs\.?|inr|,|\s|\(|\)/gi, '').replace(/^[-+]/, '');
  return /^\d+(\.\d{1,2})?$/.test(s) ? Math.round(Number(s) * 100) : NaN;
}

const KIND: Record<string, 'income' | 'expense'> = {income: 'income', in: 'income', credit: 'income', cr: 'income', received: 'income', earning: 'income', expense: 'expense', expenses: 'expense', out: 'expense', debit: 'expense', dr: 'expense', paid: 'expense', spend: 'expense', cost: 'expense'};
const HEAD: [keyof Omit<ImportRow, 'line' | 'propertyId' | 'problem' | 'duplicate'>, RegExp][] = [['date', /^(date|entry date|day|txn date|transaction date)$/], ['property', /^(property|home|property name|home name|listing)$/], ['kind', /^(type|kind|income\/expense|income or expense|in\/out)$/], ['category', /^(category|head|expense head|item)$/], ['amount', /^(amount|amount \(₹\)|amount \(rs\)|amount \(inr\)|rs|₹|value|total)$/], ['note', /^(note|notes|description|details|remark|remarks|narration)$/]];

/** Turns the sheet's rows into entries, matching property names to the host's homes and flagging rows that cannot be added. */
export function toEntries(rows: (string | number)[][], homes: Home[], existing: Existing[], defaultHome?: string): ImportRow[] {
  const at = rows.findIndex(r => r.some(c => /^date$/i.test(String(c).trim())) && r.some(c => /amount|₹|^rs$/i.test(String(c).trim())));
  if (at < 0) throw new Error('The first row must have the column names: Date, Property, Type, Category, Amount, Note. Download the sample file to see how.');
  const head = rows[at].map(c => String(c).trim().toLowerCase()), col: Partial<Record<string, number>> = {};
  for (const [key, re] of HEAD) { const i = head.findIndex(h => re.test(h)); if (i >= 0) col[key] = i }
  if (col.date === undefined || col.amount === undefined) throw new Error('Columns named Date and Amount are needed.');
  const byName = new Map(homes.map(h => [h.name.trim().toLowerCase(), h.id])), seen = new Set(existing.map(e => [e.propertyId, e.kind, e.category.toLowerCase(), e.amount, e.date, e.note.trim().toLowerCase()].join('|')));
  const out: ImportRow[] = [];
  rows.slice(at + 1).forEach((r, i) => {
    const get = (k: string) => (col[k] === undefined ? '' : r[col[k]!] ?? '');
    if (r.every(c => String(c).trim() === '')) return;
    const date = readDate(get('date')), rawAmount = get('amount'), amount = readAmount(rawAmount), property = String(get('property')).trim(), noteText = String(get('note')).replace(/\s+/g, ' ').trim().slice(0, 200);
    let kind: ImportRow['kind'] = KIND[String(get('kind')).trim().toLowerCase()] || '';
    if (!kind && col.kind === undefined) kind = typeof rawAmount === 'number' ? (rawAmount < 0 ? 'expense' : 'income') : /^\s*-/.test(String(rawAmount)) ? 'expense' : 'income';
    const propertyId = property ? byName.get(property.toLowerCase()) || homes.find(h => h.name.toLowerCase().startsWith(property.toLowerCase()))?.id || '' : defaultHome || (homes.length === 1 ? homes[0].id : '');
    const category = String(get('category')).replace(/\s+/g, ' ').trim().slice(0, 40) || (kind === 'income' ? 'Other' : kind === 'expense' ? 'Other' : '');
    const problem = !date ? 'Date not understood' : !(amount > 0) ? 'Amount missing' : !kind ? 'Type must be Income or Expense' : !propertyId ? (property ? `No property named “${property}”` : 'Property missing') : '';
    const duplicate = !problem && seen.has([propertyId, kind, category.toLowerCase(), amount, date, noteText.toLowerCase()].join('|'));
    if (!problem && !duplicate) seen.add([propertyId, kind, category.toLowerCase(), amount, date, noteText.toLowerCase()].join('|'));
    out.push({line: at + i + 2, date, propertyId, property: homes.find(h => h.id === propertyId)?.name || property, kind, category, amount: amount > 0 ? amount : 0, note: noteText, problem, duplicate});
  });
  return out;
}

export async function readSheet(file: File) {
  if (file.size > 5 * 1024 * 1024) throw new Error('This file is bigger than 5 MB. Split it into smaller files.');
  const name = file.name.toLowerCase();
  if (name.endsWith('.csv') || file.type === 'text/csv') return csvRows(await file.text());
  if (name.endsWith('.xlsx')) return xlsxRows(new Uint8Array(await file.arrayBuffer()));
  if (name.endsWith('.xls')) throw new Error('This is an old .xls file. In Excel choose File › Save As › Excel Workbook (.xlsx), then upload that.');
  throw new Error('Choose an Excel (.xlsx) or CSV file.');
}
