/**
 * Pure split computation shared by the client (balances UI) and the server
 * (cross-group net). Returns what each member OWES for one expense, in the
 * expense's own currency (absolute amounts).
 */
export interface SplitItem {
  name: string;
  amount: number;
  assignedTo: string[];
}

export interface SplitInput {
  amount: number;
  splitMethod: 'equal' | 'custom' | 'shares' | 'items';
  customSplit?: Record<string, number> | null;
  splitShares?: Record<string, number> | null;
  items?: SplitItem[] | null;
  participants?: string[] | null;
  excludePayer?: boolean;
  paidBy?: string | null;
}

export function expenseSharesAbsolute(e: SplitInput, memberIds: string[]): Record<string, number> {
  const all = e.participants?.length ? e.participants : memberIds;
  const participants = e.excludePayer && e.paidBy ? all.filter((id) => id !== e.paidBy) : all;
  const out: Record<string, number> = {};
  const add = (id: string, v: number) => { out[id] = (out[id] ?? 0) + v; };

  if (e.splitMethod === 'custom' && e.customSplit) {
    for (const [mid, v] of Object.entries(e.customSplit)) add(mid, Number(v) || 0);
  } else if (e.splitMethod === 'shares' && e.splitShares) {
    const totalShares = participants.reduce((s, pid) => s + (e.splitShares?.[pid] ?? 1), 0) || 1;
    for (const pid of participants) add(pid, (e.amount * (e.splitShares[pid] ?? 1)) / totalShares);
  } else if (e.splitMethod === 'items' && e.items?.length) {
    for (const item of e.items) {
      const assignees = item.assignedTo?.length ? item.assignedTo : participants;
      const each = (Number(item.amount) || 0) / Math.max(1, assignees.length);
      for (const pid of assignees) add(pid, each);
    }
  } else {
    const each = e.amount / Math.max(1, participants.length);
    for (const pid of participants) add(pid, each);
  }
  return out;
}

/** Who PAID how much (absolute, expense currency). Multi-payer aware. */
export function expensePayersAbsolute(
  e: { amount: number; paidBy?: string | null; payers?: Record<string, number> | null },
): Record<string, number> {
  if (e.payers && Object.keys(e.payers).length > 0) {
    const out: Record<string, number> = {};
    for (const [pid, v] of Object.entries(e.payers)) out[pid] = Number(v) || 0;
    return out;
  }
  return e.paidBy ? { [e.paidBy]: e.amount } : {};
}

/** Pending expenses don't count toward balances until approved. */
export const isCounted = (e: { status?: string | null }): boolean => e.status !== 'pending';
