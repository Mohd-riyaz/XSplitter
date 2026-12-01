/**
 * UPI SMS parser (India) — extracts amount, merchant, date and UPI ref from
 * a pasted transaction SMS so it can prefill a new expense. Pure + testable.
 */
export interface SmsResult {
  amount?: number;
  merchant?: string;
  /** ISO date yyyy-mm-dd */
  date?: string;
  ref?: string;
  account?: string;
}

const AMOUNT_RE = /(?:Rs\.?|INR|₹|USD|\$)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i;
const BARE_AMOUNT_RE = /(?:debited|credited|paid|sent|spent)[^0-9]{0,20}([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i;
const REF_RE = /(?:Ref\s*(?:No|ID)?[:.]?\s*|UPI ref[:\s]*)(\d{6,})/i;
const ACCOUNT_RE = /(?:A\/c|a\/c|account)[^0-9]{0,10}(X{2,}\d{2,4}|\d{4})/i;
const MERCHANT_AT_RE = /\bat\s+([A-Za-z0-9 &.'-]{2,40}?)(?:\s+on\s|\s+via\s|\.|$)/i;
const MERCHANT_TO_RE = /\bto\s+(?:VPA\s+)?([A-Za-z0-9@.&_-]{2,40}?)(?:\s+on\s|\s+via\s|\.|$)/i;
const DATE_RE = /on\s+(\d{1,2})[-/\s]([A-Za-z]{3}|\d{1,2})[-/\s](\d{2,4})/i;

const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

export function parseSms(text: string): SmsResult {
  const out: SmsResult = {};
  const t = text.replace(/\s+/g, ' ').trim();

  const amt = t.match(AMOUNT_RE) ?? t.match(BARE_AMOUNT_RE);
  if (amt) {
    const v = parseFloat(amt[1].replace(/,/g, ''));
    if (Number.isFinite(v) && v > 0 && v < 100_000_000) out.amount = Math.round(v * 100) / 100;
  }

  const ref = t.match(REF_RE);
  if (ref) out.ref = ref[1];

  const acc = t.match(ACCOUNT_RE);
  if (acc) out.account = acc[1];

  const merchant = t.match(MERCHANT_AT_RE) ?? t.match(MERCHANT_TO_RE);
  if (merchant) {
    const name = merchant[1].trim().replace(/[.-]$/, '');
    if (name && !/^(vpa|upi|the|a|an|all|your|you|my|our|this|that|here|there)$/i.test(name)) out.merchant = name.slice(0, 40);
  }

  const dm = t.match(DATE_RE);
  if (dm) {
    let d = +dm[1];
    let mRaw = dm[2];
    let y = +dm[3];
    if (y < 100) y += 2000;
    let m: number;
    if (/^\d+$/.test(mRaw)) m = +mRaw - 1;
    else m = MONTHS[mRaw.slice(0, 3).toLowerCase()] ?? 0;
    if (d > 12 && m <= 11) { /* dd-mm */ } else if (m > 11 && d <= 12) { const t2 = d; d = m + 1; m = t2 - 1; }
    const dt = new Date(Date.UTC(y, m, d));
    if (!isNaN(dt.getTime()) && dt.getUTCFullYear() > 2000) out.date = dt.toISOString().slice(0, 10);
  }

  return out;
}
