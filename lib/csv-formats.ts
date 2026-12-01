/**
 * Generic CSV import for Tricount / Splitpro / 1Money exports (plus Splitwise
 * via lib/splitwise). Detects the format from the header row and maps columns
 * heuristically to ParsedRow. Pure + testable.
 */
import { parseCsv, type ParsedRow } from './splitwise';

const norm = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, '');

const COL = {
  description: ['title', 'description', 'note', 'merchant', 'text', 'details', 'name', 'memo', 'subject'],
  amount: ['amount', 'cost', 'total', 'value', 'debit', 'spent', 'paid', 'price', 'money'],
  currency: ['currency', 'curr', 'ccy'],
  date: ['date', 'time', 'datetime', 'createdat', 'created', 'day'],
  payer: ['paidby', 'payer', 'paidforby', 'from', 'member', 'who'],
  category: ['category', 'group', 'type', 'tag'],
  participants: ['splitamong', 'splitwith', 'participants', 'members', 'sharedwith', 'for', 'splitbetween', 'people', 'assignedto'],
};

function findCol(header: string[], names: string[]): number {
  for (const n of names) {
    const i = header.findIndex((h) => norm(h) === n);
    if (i >= 0) return i;
  }
  // substring fallback
  for (const n of names) {
    const i = header.findIndex((h) => norm(h).includes(n));
    if (i >= 0) return i;
  }
  return -1;
}

export type CsvFormat = 'splitwise' | 'tricount' | 'splitpro' | '1money' | 'generic';

export function detectCsvFormat(text: string): CsvFormat {
  const first = (text.split(/\r?\n/, 1)[0] ?? '').toLowerCase();
  if (/\bdescription\b.*\bcost\b/.test(first) || first.includes('splitwise')) return 'splitwise';
  if (/tricount/.test(first)) return 'tricount';
  if (/splitpro|split pro/.test(first)) return 'splitpro';
  if (/1money|account.*amount.*note/.test(first)) return '1money';
  return 'generic';
}

function parseDate(raw: string): string {
  const t = raw.trim();
  if (!t) return new Date().toISOString();
  // dd/mm/yyyy or dd-mm-yyyy
  let m = t.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (m) return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1])).toISOString();
  // yyyy-mm-dd
  m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toISOString();
  // ISO / anything Date understands
  const d = new Date(t);
  return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

function parseAmount(raw: string): number {
  const n = parseFloat(raw.replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(n) ? Math.abs(n) : 0;
}

/** Heuristic import for Tricount / Splitpro / 1Money / generic CSVs. */
export function parseGenericCsv(text: string): { rows: ParsedRow[]; people: string[]; errors: string[]; format: CsvFormat } {
  const format = detectCsvFormat(text);
  const table = parseCsv(text).filter((r) => r.some((c) => c.trim() !== ''));
  if (table.length < 2) return { rows: [], people: [], errors: ['CSV needs a header row and at least one row'], format };
  const header = table[0].map((h) => h.trim());
  const iDesc = findCol(header, COL.description);
  const iAmt = findCol(header, COL.amount);
  const iCur = findCol(header, COL.currency);
  const iDate = findCol(header, COL.date);
  const iPayer = findCol(header, COL.payer);
  const iCat = findCol(header, COL.category);
  const iParts = findCol(header, COL.participants);
  if (iDesc < 0 || iAmt < 0) {
    return { rows: [], people: [], errors: ['Could not find description + amount columns — expected headers like Title/Amount or Note/Debit'], format };
  }
  const rows: ParsedRow[] = [];
  const errors: string[] = [];
  const people = new Set<string>();
  for (const r of table.slice(1)) {
    const desc = (r[iDesc] ?? '').trim();
    const amount = parseAmount(r[iAmt] ?? '');
    if (!desc || amount <= 0) continue;
    const payer = iPayer >= 0 ? (r[iPayer] ?? '').trim() : '';
    if (payer) people.add(payer);
    let participants: string[] = [];
    if (iParts >= 0) {
      participants = (r[iParts] ?? '').split(/[,;|]/).map((x) => x.trim()).filter(Boolean);
      participants.forEach((p) => people.add(p));
    }
    rows.push({
      date: iDate >= 0 ? parseDate(r[iDate] ?? '') : new Date().toISOString(),
      description: desc.slice(0, 120),
      category: iCat >= 0 && r[iCat]?.trim() ? r[iCat].trim() : 'Other',
      amount,
      currency: (iCur >= 0 && r[iCur]?.trim() ? r[iCur].trim() : 'USD').toUpperCase().slice(0, 8),
      payerName: payer || null,
      participantNames: participants,
    });
  }
  if (rows.length === 0) errors.push('No rows with a description and a positive amount found');
  return { rows, people: [...people], errors, format };
}
