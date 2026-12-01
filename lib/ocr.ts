/**
 * Receipt OCR (client-side, via tesseract.js — lazy-loaded so it never
 * bloats the main bundle, and fully optional: failures are silent).
 * Parses the most common amount / date / merchant patterns out of the text.
 */

export interface OcrResult {
  amount?: number;
  /** ISO date (yyyy-mm-dd) */
  date?: string;
  merchant?: string;
  confidence?: number;
}

const DATE_RE = /(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})|(\d{4})-(\d{2})-(\d{2})/g;
const MONEY_RE = /(?:[$€£¥₹]|Rs\.?|INR|USD|EUR)?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/g;

export function parseReceiptText(text: string): OcrResult {
  const out: OcrResult = {};
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);

  // --- date ---
  const dateMatch = text.match(DATE_RE);
  if (dateMatch) {
    const m = dateMatch[0];
    let d: Date | null = null;
    const iso = m.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const dmy = m.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
    if (iso) {
      d = new Date(Date.UTC(+iso[1], +iso[2] - 1, +iso[3]));
    } else if (dmy) {
      let a = +dmy[1], b = +dmy[2];
      let y = +dmy[3];
      if (y < 100) y += 2000;
      // India-first: dd/mm when unambiguous; fall back to mm/dd if a <= 12 < b
      if (a > 12 && b <= 12) { /* dd/mm */ }
      else if (b > 12 && a <= 12) { const t = a; a = b; b = t; }
      d = new Date(Date.UTC(y, b - 1, a));
    }
    if (d && !isNaN(d.getTime()) && d.getUTCFullYear() > 2000 && d <= new Date(Date.now() + 86400000 * 2)) {
      out.date = d.toISOString().slice(0, 10);
    }
  }

  // --- amount: scan money-like tokens, skipping anything that was a date ---
  const withoutDates = text.replace(DATE_RE, ' ');
  let best: { v: number; score: number } | null = null;
  for (const m of withoutDates.matchAll(MONEY_RE)) {
    const raw = m[1];
    const v = parseFloat(raw.replace(/,/g, ''));
    if (!Number.isFinite(v) || v <= 0) continue;
    const ctx = withoutDates.slice(Math.max(0, m.index - 12), m.index + raw.length + 12).toLowerCase();
    let score = 0;
    if (/[€$£¥₹]|rs\.?|inr|usd|eur|total|amount|grand/.test(ctx)) score += 4;
    if (/\.\d{2}\b/.test(raw)) score += 2; // two decimals = money-like
    if (v >= 10000 || /\d,\d{3}/.test(raw)) score += 1;
    if (/(qty|quantity|tax|gst|cgst|sgst|%)/.test(ctx)) score -= 3;
    if (v > 1000000) score -= 2;
    if (!best || score > best.score || (score === best.score && v > best.v)) best = { v, score };
  }
  if (best && best.score > 0) out.amount = Math.round(best.v * 100) / 100;

  // --- merchant: first short line with letters that isn't a date/amount ---
  for (const line of lines.slice(0, 6)) {
    if (line.length < 3 || line.length > 42) continue;
    if (!/[a-zA-Z]/.test(line)) continue;
    if (/^[*\-\s#]+$/.test(line)) continue;
    if (DATE_RE.test(line) && !/[a-zA-Z]{3}/.test(line.replace(DATE_RE, ''))) continue;
    if (/receipt|invoice|bill|tax|gst|cgst|sgst|phone|tel|fax|www\.|http/i.test(line) && lines.indexOf(line) > 0) continue;
    out.merchant = line.replace(/[*#]+/g, '').trim().slice(0, 42);
    break;
  }

  return out;
}

export async function ocrImage(file: File, onProgress?: (p: number) => void): Promise<OcrResult> {
  const { recognize } = await import('tesseract.js');
  const { data } = await recognize(file, 'eng', {
    logger: (m) => {
      if (m.status === 'recognizing text' && onProgress) onProgress(m.progress);
    },
  });
  const parsed = parseReceiptText(data.text ?? '');
  parsed.confidence = data.confidence;
  return parsed;
}
