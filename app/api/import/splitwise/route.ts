import { NextResponse } from 'next/server';
import { handleRoute } from '@/lib/api';
import { addExpense, createGroup, isUuid } from '@/lib/db';
import { getUserFromRequest, userName } from '@/lib/auth';
import { clientIp, rateLimit } from '@/lib/ratelimit';
import { parseSplitwiseCsv } from '@/lib/splitwise';

export const dynamic = 'force-dynamic';

/**
 * Full Splitwise import: upload a group CSV export and XSplitter creates a
 * brand-new group — members from the person columns, expenses with mapped
 * categories, payer = first non-empty person column, equal split otherwise.
 */
export async function POST(request: Request) {
  return handleRoute(async () => {
    if (!rateLimit(`import:${clientIp(request)}`, 5, 60_000)) {
      return NextResponse.json({ error: 'Too many imports — slow down' }, { status: 429 });
    }
    const user = await getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: 'Sign in required to import' }, { status: 401 });
    }

    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return NextResponse.json({ error: 'Attach a CSV file as "file"' }, { status: 400 });
    const name = (form.get('name') as string | null)?.trim();
    const text = await file.text();
    const { rows, people, errors } = parseSplitwiseCsv(text);
    if (rows.length === 0) {
      return NextResponse.json({ error: errors[0] ?? 'No expenses found in CSV' }, { status: 400 });
    }

    const baseCurrency = rows[0]?.currency || 'USD';
    const groupName = name || file.name.replace(/\.csv$/i, '').replace(/[-_]+/g, ' ').trim() || 'Imported group';

    // members: creator (owner) + one per person column
    const memberInputs = [
      { name: userName(user), email: user.email ?? '', preferredCurrency: baseCurrency, role: 'owner' as const },
      ...people
        .filter((p) => p.toLowerCase() !== (user.email ?? '').toLowerCase() && p.toLowerCase() !== userName(user).toLowerCase())
        .map((p) => ({ name: p, email: '', preferredCurrency: baseCurrency, role: 'member' as const })),
    ];
    const group = await createGroup({
      name: groupName,
      description: `Imported from Splitwise · ${rows.length} expenses`,
      baseCurrency,
      ownerId: user.id,
      icon: 'other',
      members: memberInputs,
    });

    const byName = new Map(group.members.map((m) => [m.name.toLowerCase(), m]));
    let imported = 0;
    const importErrors: string[] = [...errors];
    for (const r of rows) {
      const payer = (r.payerName && byName.get(r.payerName.toLowerCase())) || group.members[0];
      let participants = r.participantNames
        .map((n) => byName.get(n.toLowerCase()))
        .filter((m): m is NonNullable<typeof m> => !!m)
        .map((m) => m.id);
      if (participants.length === 0) participants = group.members.map((m) => m.id);
      try {
        await addExpense(group._id, {
          description: r.description,
          amount: r.amount,
          currency: r.currency as never,
          paidBy: payer.id,
          category: r.category,
          splitMethod: 'equal',
          date: r.date,
          participants,
        });
        imported++;
      } catch (e) {
        importErrors.push(`skipped "${r.description}" (${e instanceof Error ? e.message : 'error'})`);
      }
    }

    return NextResponse.json(
      { success: true, group, imported, total: rows.length, errors: importErrors },
      { status: 201 }
    );
  });
}
