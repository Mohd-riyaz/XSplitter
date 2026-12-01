/**
 * Splitwise CSV import: parses a real CSV (quoted fields, commas, newlines),
 * maps Splitwise categories onto XSplitter categories, and turns person
 * columns into members + payer/participants.
 */

export interface ParsedRow {
  date: string; // ISO
  description: string;
  category: string; // mapped to XSplitter category
  amount: number;
  currency: string;
  payerName: string | null;
  participantNames: string[];
}

/** Minimal RFC-4180 CSV parser. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field); field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field !== '' || row.length > 0) { row.push(field); rows.push(row); }
  return rows;
}

/** Splitwise category -> XSplitter category. */
const CATEGORY_MAP: Record<string, string> = {
  'general': 'Other',
  'food & drink': 'Food & Drinks',
  'food and drink': 'Food & Drinks',
  'groceries': 'Groceries',
  'transportation': 'Transportation',
  'entertainment': 'Entertainment',
  'utilities': 'Utilities',
  'home': 'Accommodation',
  'rent': 'Accommodation',
  'travel': 'Travel',
  'shopping': 'Shopping',
  'healthcare': 'Healthcare',
  'medical': 'Healthcare',
  'education': 'Education',
  'personal': 'Other',
  'business': 'Business',
  'gifts': 'Gifts',
  'fees': 'Other',
  'taxes': 'Other',
  'kids': 'Other',
  'pets': 'Other',
  'insurance': 'Other',
  'subscriptions': 'Entertainment',
  'alcohol & bars': 'Food & Drinks',
  'charity': 'Gifts',
};

export function mapCategory(raw: string): string {
  const key = raw.trim().toLowerCase();
  return CATEGORY_MAP[key] ?? 'Other';
}

const META_COLUMNS = new Set(['date', 'description', 'category', 'cost', 'currency', 'notes', 'note', 'receipt', 'id', 'group', 'your share', 'fx rate', 'type']);

export function parseSplitwiseCsv(text: string): { rows: ParsedRow[]; people: string[]; errors: string[] } {
  const table = parseCsv(text).filter((r) => r.some((c) => c.trim() !== ''));
  if (table.length < 2) return { rows: [], people: [], errors: ['CSV needs a header row and at least one expense'] };

  const header = table[0].map((h) => h.trim());
  const idx = (name: string) => header.findIndex((h) => h.toLowerCase() === name);
  const iDate = idx('date');
  const iDesc = idx('description');
  const iCat = idx('category');
  const iCost = idx('cost');
  const iCur = idx('currency');
  if (iDesc < 0 || iCost < 0) {
    return { rows: [], people: [], errors: ['CSV must have Description and Cost columns'] };
  }
  const lastMeta = Math.max(iDate, iDesc, iCat, iCost, iCur, -1);
  const personCols = header
    .map((h, i) => ({ name: h.trim(), i }))
    .filter(({ name, i }) => i > lastMeta && name && !META_COLUMNS.has(name.toLowerCase()));
  const people = personCols.map((p) => p.name);

  const rows: ParsedRow[] = [];
  const errors: string[] = [];
  for (const line of table.slice(1)) {
    const col = (i: number) => (i >= 0 ? (line[i] ?? '').trim() : '');
    const desc = col(iDesc) || 'Imported expense';
    const amount = parseFloat(col(iCost).replace(/[^0-9.\-]/g, ''));
    if (!amount || amount <= 0) { errors.push(`skipped "${desc}" (bad cost)`); continue; }
    let date = new Date().toISOString();
    if (iDate >= 0 && col(iDate)) {
      const d = new Date(col(iDate));
      if (!isNaN(d.getTime())) date = d.toISOString();
    }
    const currency = (col(iCur) || 'USD').toUpperCase();
    const category = iCat >= 0 && col(iCat) ? mapCategory(col(iCat)) : 'Other';
    let payerName: string | null = null;
    const participantNames: string[] = [];
    for (const { name, i } of personCols) {
      const v = col(i);
      if (!v) continue;
      participantNames.push(name);
      if (!payerName) payerName = name; // first non-empty person column = payer
    }
    rows.push({ date, description: desc, category, amount, currency, payerName, participantNames });
  }
  return { rows, people, errors };
}
