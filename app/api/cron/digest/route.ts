import { NextResponse } from 'next/server';
import { handleRoute } from '@/lib/api';
import { getGroup, supabaseAdmin, notifyUser, type ApiProfile } from '@/lib/db';
import { convertAmount, formatCurrency, type CurrencyCode } from '@/utils/currency';

/**
 * Vercel Cron target (daily on hobby plans). Sends a weekly email digest on
 * the configured weekday (DIGEST_DAY, 0 = Sunday UTC) to every profile with
 * digest_enabled. Email goes out via Resend when RESEND_API_KEY is set;
 * otherwise an in-app notification is created instead.
 *  Auth: CRON_SECRET bearer.
 */
export const dynamic = 'force-dynamic';

type DigestRow = {
  groupName: string;
  groupId: string;
  baseCurrency: string;
  expenses7d: number;
  total7d: number;
  settlements7d: number;
  owes: string[]; // "A pays B X"
};

export async function GET(request: Request) {
  return handleRoute(async () => {
    const secret = process.env.CRON_SECRET;
    if (secret) {
      const auth = request.headers.get('authorization');
      if (auth !== `Bearer ${secret}`) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }

    const day = new Date().getUTCDay();
    const digestDay = Number(process.env.DIGEST_DAY ?? 0);
    if (day !== digestDay) {
      return NextResponse.json({ success: true, skipped: true, reason: `not digest day (${day} != ${digestDay})` });
    }

    const sb = supabaseAdmin();
    const { data: profiles, error: pErr } = await sb
      .from('profiles')
      .select('id, full_name, digest_enabled');
    if (pErr) throw pErr;
    const users = (profiles ?? []).filter((p) => p.digest_enabled !== false) as (ApiProfile & { digest_enabled: boolean })[];

    // map user id -> email via auth admin API
    const { data: authUsers } = await sb.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const emailOf = new Map((authUsers?.users ?? []).map((u) => [u.id, u.email ?? '']));

    const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
    let sent = 0;
    let notified = 0;
    const failures: string[] = [];

    for (const profile of users) {
      const email = emailOf.get(profile.id);
      if (!email) continue;
      const { data: owned } = await sb.from('groups').select('id').eq('owner_id', profile.id);
      const groupIds = (owned ?? []).map((g) => g.id);
      if (groupIds.length === 0) continue;

      const rows: DigestRow[] = [];
      for (const gid of groupIds) {
        const group = await getGroup(gid).catch(() => null);
        if (!group) continue;
        const base = group.baseCurrency as CurrencyCode;
        const recent = group.expenses.filter((e) => new Date(e.date) >= new Date(weekAgo));
        const total7d = recent.reduce((s, e) => s + convertAmount(e.amount, e.currency as CurrencyCode, base), 0);
        const recentSettlements = (group.settlements ?? []).filter((s) => new Date(s.createdAt) >= new Date(weekAgo));
        // outstanding: net < 0 owes
        const net: Record<string, number> = {};
        for (const m of group.members) net[m.id] = 0;
        for (const e of group.expenses) {
          const amount = convertAmount(e.amount, e.currency as CurrencyCode, base);
          const parts = e.participants?.length ? e.participants : group.members.map((m) => m.id);
          const eff = e.excludePayer && e.paidBy ? parts.filter((id) => id !== e.paidBy) : parts;
          if (e.splitMethod === 'custom' && e.customSplit) {
            for (const [mid, v] of Object.entries(e.customSplit)) {
              const cv = convertAmount(v, e.currency as CurrencyCode, base);
              if (net[mid] !== undefined) net[mid] -= cv;
            }
          } else {
            const each = amount / Math.max(1, eff.length);
            for (const pid of eff) if (net[pid] !== undefined) net[pid] -= each;
          }
          if (e.paidBy && net[e.paidBy] !== undefined) net[e.paidBy] += amount;
        }
        for (const st of group.settlements ?? []) {
          const amt = convertAmount(st.amount, st.currency as CurrencyCode, base);
          if (net[st.from] !== undefined) net[st.from] += amt;
          if (net[st.to] !== undefined) net[st.to] -= amt;
        }
        const owes: string[] = [];
        const debtors = group.members.filter((m) => (net[m.id] ?? 0) < -0.005).map((m) => ({ m, amt: -(net[m.id] ?? 0) })).sort((a, b) => b.amt - a.amt);
        const creditors = group.members.filter((m) => (net[m.id] ?? 0) > 0.005).map((m) => ({ m, amt: net[m.id] ?? 0 })).sort((a, b) => b.amt - a.amt);
        let i = 0, j = 0;
        while (i < debtors.length && j < creditors.length) {
          const pay = Math.min(debtors[i].amt, creditors[j].amt);
          owes.push(`${debtors[i].m.name} pays ${creditors[j].m.name} ${formatCurrency(pay, base)}`);
          debtors[i].amt -= pay; creditors[j].amt -= pay;
          if (debtors[i].amt < 0.005) i++;
          if (creditors[j].amt < 0.005) j++;
        }
        rows.push({
          groupName: group.name, groupId: gid, baseCurrency: group.baseCurrency,
          expenses7d: recent.length, total7d, settlements7d: recentSettlements.length, owes,
        });
      }
      if (rows.length === 0) continue;

      const totalExpenses = rows.reduce((s, r) => s + r.expenses7d, 0);
      const lines = rows.flatMap((r) => [
        `• ${r.groupName}: ${r.expenses7d} new expense${r.expenses7d === 1 ? '' : 's'} (${formatCurrency(r.total7d, r.baseCurrency as CurrencyCode)}), ${r.settlements7d} payment${r.settlements7d === 1 ? '' : 's'}`,
        ...r.owes.map((o) => `   ${o}`),
      ]);
      const text = `Your week on XSplitter\n\n${lines.join('\n')}\n\nOpen your groups: ${process.env.NEXT_PUBLIC_APP_URL ?? ''}/groups`;

      const resendKey = process.env.RESEND_API_KEY;
      if (resendKey && email) {
        try {
          const res = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              from: process.env.DIGEST_FROM ?? 'XSplitter <digest@xsplitter.app>',
              to: [email],
              subject: `Your week on XSplitter — ${totalExpenses} new expense${totalExpenses === 1 ? '' : 's'}`,
              text,
              html: `<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:560px;margin:0 auto"><h2 style="margin-bottom:4px">Your week on XSplitter</h2><p style="color:#666;margin-top:0">${totalExpenses} new expense${totalExpenses === 1 ? '' : 's'} across ${rows.length} group${rows.length === 1 ? '' : 's'}.</p><pre style="background:#f6f6f7;border-radius:12px;padding:16px;font-size:14px;line-height:1.6;white-space:pre-wrap">${lines.map((l) => l.replace(/</g, '&lt;')).join('\n')}</pre><p><a href="${process.env.NEXT_PUBLIC_APP_URL ?? ''}/groups" style="background:#0A84FF;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:600">Open XSplitter</a></p></div>`,
            }),
          });
          if (!res.ok) throw new Error(String(res.status));
          sent++;
        } catch (e) {
          failures.push(`${email}: ${e instanceof Error ? e.message : 'resend failed'}`);
          await notifyUser(profile.id, 'digest', 'Weekly digest ready', text.slice(0, 200), '/groups').catch(() => {});
          notified++;
        }
      } else {
        await notifyUser(profile.id, 'digest', `Weekly digest — ${totalExpenses} new expenses`, lines.slice(0, 8).join(' · '), '/groups').catch(() => {});
        notified++;
      }
    }

    return NextResponse.json({ success: true, sent, notified, failures });
  });
}
