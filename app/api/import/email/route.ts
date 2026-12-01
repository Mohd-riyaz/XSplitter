import { NextResponse } from 'next/server';
import { handleRoute } from '@/lib/api';
import { addExpense, getGroupByInboundEmail } from '@/lib/db';
import { broadcastGroupEvent } from '@/lib/notify';
import { convertAmount, type CurrencyCode } from '@/utils/currency';

/**
 * Email-to-expense inbound webhook.
 *
 * Point your email provider's inbound webhook (e.g. Resend Inbound, Mailgun
 * route, ForwardEmail) at POST /api/import/email with
 * `Authorization: Bearer $CRON_SECRET`.
 *
 * Accepted body (JSON): { to: string | string[], from?: string, subject?: string,
 *   text?: string, html?: string }
 * Text format: free text; the first money-like number becomes the amount,
 * "paid by <name>" picks the payer, the subject (or first line) is the
 * description.
 */
export const dynamic = 'force-dynamic';

const MONEY_RE = /(?:[$€£¥₹]|Rs\.?|INR|USD|EUR)?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/g;

function parseAmount(text: string): number | null {
  let best: { v: number; score: number } | null = null;
  for (const m of text.matchAll(MONEY_RE)) {
    const v = parseFloat(m[1].replace(/,/g, ''));
    if (!Number.isFinite(v) || v <= 0 || v > 100_000_000) continue;
    const ctx = text.slice(Math.max(0, m.index - 20), m.index + m[1].length + 20).toLowerCase();
    let score = 1;
    if (/\.\d{2}\b/.test(m[1])) score += 2;
    if (/[€$£¥₹]|rs\.?|inr|usd|eur|total|amount/.test(ctx)) score += 3;
    if (/(qty|tax|gst|%|phone|tel)/.test(ctx)) score -= 2;
    if (!best || score > best.score) best = { v, score };
  }
  return best && best.score >= 2 ? Math.round(best.v * 100) / 100 : null;
}

export async function POST(request: Request) {
  return handleRoute(async () => {
    const secret = process.env.CRON_SECRET;
    if (secret) {
      const auth = request.headers.get('authorization');
      if (auth !== `Bearer ${secret}`) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }

    let body: Record<string, unknown>;
    try { body = await request.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }

    const toRaw = body.to ?? body.To ?? (body.headers as Record<string, string> | undefined)?.to;
    const toAddrs: string[] = Array.isArray(toRaw) ? toRaw : String(toRaw ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (toAddrs.length === 0) return NextResponse.json({ error: 'Missing to address' }, { status: 400 });

    let group = null;
    for (const addr of toAddrs) {
      group = await getGroupByInboundEmail(addr);
      if (group) break;
    }
    if (!group) return NextResponse.json({ error: 'Unknown group address' }, { status: 404 });

    const text = String(body.text ?? body.Text ?? '').replace(/\r/g, '') || String(body.html ?? '').replace(/<[^>]+>/g, ' ');
    const subject = String(body.subject ?? body.Subject ?? '').trim();
    const from = String(body.from ?? body.From ?? '').toLowerCase();

    const amount = parseAmount(text);
    if (!amount) return NextResponse.json({ error: 'No amount found in email body' }, { status: 422 });

    // payer: "paid by <name>" or the sender's email matching a member
    let payer = group.members[0] ?? null;
    const paidByMatch = text.match(/paid\s+by\s+([\p{L}][\p{L}\p{N}'.-]{1,30})/iu);
    if (paidByMatch) {
      const name = paidByMatch[1].trim().toLowerCase();
      payer = group.members.find((m) => m.name.toLowerCase().includes(name)) ?? payer;
    } else if (from) {
      const local = from.split('@')[0];
      payer = group.members.find((m) => (m.email ?? '').toLowerCase() === from || (m.email ?? '').toLowerCase().startsWith(local + '@')) ?? payer;
    }

    // description: subject, else first non-empty line that isn't the amount
    let description = subject || 'Email import';
    if (!subject) {
      const line = text.split('\n').map((l) => l.trim()).find((l) => l.length >= 3 && l.length <= 80 && !MONEY_RE.test(l));
      if (line) description = line.slice(0, 80);
    }

    let fxRate: number | null = null;
    try { fxRate = group.baseCurrency ? convertAmount(1, group.baseCurrency as CurrencyCode, group.baseCurrency as CurrencyCode) : null; } catch { fxRate = null; }

    const expense = await addExpense(group._id, {
      description: description.slice(0, 200),
      amount,
      currency: group.baseCurrency as CurrencyCode,
      paidBy: payer?.id ?? '',
      payers: null,
      fxRate,
      category: 'Other',
      splitMethod: 'equal',
      participants: group.members.map((m) => m.id),
      date: new Date().toISOString(),
    });

    void broadcastGroupEvent(group._id, null, 'Email import', 'expense.added',
      `${expense.description} · ${expense.amount} ${expense.currency} (via email)`, `/groups/${group._id}`).catch(() => {});

    return NextResponse.json({ success: true, groupId: group._id, expense }, { status: 201 });
  });
}
