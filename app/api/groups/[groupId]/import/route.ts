import { NextResponse } from 'next/server';
import { badRequest, handleRoute, notFound } from '@/lib/api';
import { addExpense, getGroup, isUuid } from '@/lib/db';
import { parseSplitwiseCsv } from '@/lib/splitwise';
import { parseGenericCsv } from '@/lib/csv-formats';
import { requireRole } from '@/lib/permissions';

type Ctx = { params: Promise<{ groupId: string }> };

/** CSV import: Splitwise exports natively; Tricount / Splitpro / 1Money / generic
 *  CSVs are auto-detected and mapped heuristically (Date, Description, Category,
 *  Cost, Currency, <people>…). */
export async function POST(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');
    const guard = await requireRole(request, groupId, 'group.edit');
    if (!guard.ok) return guard.response;
    const user = guard.user;

    const group = await getGroup(groupId);
    if (!group) return notFound('Group not found');

    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return badRequest('Attach a CSV file as "file"');
    const text = await file.text();
    let parsed = parseSplitwiseCsv(text);
    let format = 'splitwise';
    if (parsed.rows.length === 0) {
      const generic = parseGenericCsv(text);
      if (generic.rows.length > 0) { parsed = generic; format = generic.format; }
      else if (generic.errors.length > 0) return badRequest(generic.errors[0]);
      else return badRequest(parsed.errors[0] ?? 'No expenses found in the CSV');
    }
    const byName = new Map(group.members.map((m) => [m.name.toLowerCase(), m]));
    let imported = 0;
    const errors: string[] = [...parsed.errors];
    for (const r of parsed.rows) {
      const payer = (r.payerName && byName.get(r.payerName.toLowerCase())) || group.members[0];
      let participants = r.participantNames
        .map((n) => byName.get(n.toLowerCase()))
        .filter((m): m is NonNullable<typeof m> => !!m)
        .map((m) => m.id);
      if (participants.length === 0) participants = group.members.map((m) => m.id);
      try {
        await addExpense(groupId, {
          description: r.description, amount: r.amount, currency: r.currency as never,
          paidBy: payer.id, category: r.category, splitMethod: 'equal', date: r.date, participants,
        });
        imported += 1;
      } catch (e) {
        errors.push(`skipped "${r.description}" (${e instanceof Error ? e.message : 'error'})`);
      }
    }
    return NextResponse.json({ success: true, imported, errors, format });
  });
}
