/**
 * Voice-command parser — "500 rupees dinner paid by Sam" → prefilled expense.
 * Pure + testable. Currency words map to codes; "paid by <name>" matches a member.
 */

export interface VoiceCommand {
  amount?: number;
  currency?: string;
  paidByName?: string;
  description?: string;
}

const CURRENCY_WORDS: Record<string, string> = {
  rupee: 'INR', rupees: 'INR', '₹': 'INR', inr: 'INR',
  dollar: 'USD', dollars: 'USD', usd: 'USD', '$': 'USD',
  euro: 'EUR', euros: 'EUR', eur: 'EUR', '€': 'EUR',
  pound: 'GBP', pounds: 'GBP', gbp: 'GBP', '£': 'GBP',
  yen: 'JPY', jpy: 'JPY', '¥': 'JPY',
  taka: 'BDT', bdt: 'BDT',
};

const AMOUNT_RE = /([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(rupees?|inr|dollars?|usd|euros?|eur|pounds?|gbp|yen|jpy|taka|bdt|₹|\$|€|£|¥)?/i;
const PAID_BY_RE = /paid\s+by\s+([a-z][a-z0-9 .'-]{1,30}?)(?:\s+(?:for|on|at)\s|\.|$)/i;
const FOR_RE = /(?:for|on|at)\s+(.+)$/i;

export function parseVoiceCommand(text: string, memberNames: string[] = []): VoiceCommand {
  const out: VoiceCommand = {};
  const t = text.trim();
  if (!t) return out;

  const amt = t.match(AMOUNT_RE);
  if (amt) {
    const n = parseFloat(amt[1].replace(/,/g, ''));
    if (Number.isFinite(n) && n > 0) {
      out.amount = Math.round(n * 100) / 100;
      const curWord = (amt[2] ?? '').toLowerCase();
      if (curWord && CURRENCY_WORDS[curWord]) out.currency = CURRENCY_WORDS[curWord];
    }
  }

  const paidBy = t.match(PAID_BY_RE);
  if (paidBy) {
    const name = paidBy[1].trim();
    const match = memberNames.find((m) => m.toLowerCase() === name.toLowerCase())
      ?? memberNames.find((m) => m.toLowerCase().startsWith(name.split(' ')[0].toLowerCase()));
    out.paidByName = match ?? name.replace(/\b\w/g, (c) => c.toUpperCase());
  }

  // description = text minus amount, currency word, "paid by X" clause
  let desc = t
    .replace(AMOUNT_RE, ' ')
    .replace(PAID_BY_RE, ' ')
    .replace(/\b(paid|by|for|on|at|of|the|a|an|my|me|please|add|split)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const forMatch = t.match(FOR_RE);
  if (forMatch && forMatch[1].trim().length > 2 && !PAID_BY_RE.test(t)) {
    desc = forMatch[1].replace(PAID_BY_RE, ' ').replace(/\s+/g, ' ').trim();
  }
  if (desc) out.description = desc.charAt(0).toUpperCase() + desc.slice(1);
  if (!out.description && !out.amount) return {};
  return out;
}
