import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { convertAmount, expenseInBase } from '@/utils/currency';
import { expenseSharesAbsolute, expensePayersAbsolute, isCounted } from '@/lib/split';

// ---------------------------------------------------------------------------
// Row types (snake_case, as stored in PostgreSQL)
// ---------------------------------------------------------------------------

export interface DbGroup {
  id: string;
  name: string;
  description: string;
  base_currency: string;
  archived: boolean;
  budgets: Record<string, number> | null;
  owner_id: string | null;
  claim_token: string;
  icon: string;
  share_token: string | null;
  share_expires_at: string | null;
  inbound_email: string | null;
  require_approval: boolean;
  cover_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbPot {
  id: string;
  group_id: string;
  name: string;
  target_amount: number | string;
  currency: string;
  created_by: string | null;
  created_at: string;
}

export interface DbPotContribution {
  id: string;
  pot_id: string;
  member_id: string;
  amount: number | string;
  note: string;
  created_at: string;
}

export type MemberRole = 'owner' | 'admin' | 'member';

export interface DbMember {
  id: string;
  group_id: string;
  name: string;
  email: string;
  preferred_currency: string;
  role: MemberRole;
  payment_handle: string | null;
  claimed_by: string | null;
  created_at: string;
}

export interface DbExpense {
  id: string;
  group_id: string;
  description: string;
  amount: number | string;
  currency: string;
  paid_by: string | null;
  category: string;
  split_method: 'equal' | 'custom' | 'shares' | 'items';
  custom_split: Record<string, number> | null;
  split_shares: Record<string, number> | null;
  recurring_key: string | null;
  exclude_payer: boolean;
  participants: string[] | null;
  receipt_url: string | null;
  payers: Record<string, number> | null;
  fx_rate: number | string | null;
  items: { name: string; amount: number; assignedTo: string[] }[] | null;
  status: 'pending' | 'approved';
  tags: string[];
  pinned: boolean;
  deleted_at: string | null;
  date: string;
  created_at: string;
}

export interface DbMoneyRequest {
  id: string;
  group_id: string;
  from_member: string;
  to_member: string;
  amount: number | string;
  currency: string;
  note: string;
  status: 'pending' | 'approved' | 'declined' | 'paid';
  settlement_id: string | null;
  created_at: string;
  resolved_at: string | null;
}

export interface DbSettlement {
  id: string;
  group_id: string;
  from_member: string;
  to_member: string;
  amount: number | string;
  currency: string;
  note: string;
  created_at: string;
}

export interface DbRecurring {
  id: string;
  group_id: string;
  description: string;
  amount: number | string;
  currency: string;
  paid_by: string | null;
  category: string;
  participants: string[] | null;
  split_method: 'equal' | 'custom' | 'shares' | 'items';
  custom_split: Record<string, number> | null;
  split_shares: Record<string, number> | null;
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
  next_due: string;
  created_at: string;
}

export interface DbActivity {
  id: string;
  group_id: string;
  actor: string;
  action: string;
  details: string;
  created_at: string;
}

export interface DbLog {
  id: string;
  action: string;
  type: string;
  details: string;
  user_id: string | null;
  status: string;
  metadata: Record<string, unknown> | null;
  timestamp: string;
}

// API-facing shapes (camelCase, kept identical to the v1 Mongo API contract)
export interface ApiMember {
  id: string;
  name: string;
  email: string;
  preferredCurrency: string;
  role: MemberRole;
  paymentHandle?: string | null;
  claimedBy?: string | null;
}

export interface ApiExpense {
  id: string;
  description: string;
  amount: number;
  currency: string;
  paidBy: string;
  category: string;
  splitMethod: 'equal' | 'custom' | 'shares' | 'items';
  customSplit?: Record<string, number>;
  splitShares?: Record<string, number>;
  payers?: Record<string, number> | null;
  fxRate?: number | null;
  items?: { name: string; amount: number; assignedTo: string[] }[];
  status?: 'pending' | 'approved';
  tags?: string[];
  pinned?: boolean;
  recurringKey?: string;
  excludePayer?: boolean;
  receiptUrl?: string | null;
  date: string;
  participants: string[];
}

export interface ApiMoneyRequest {
  id: string;
  from: string;
  to: string;
  amount: number;
  currency: string;
  note: string;
  status: 'pending' | 'approved' | 'declined' | 'paid';
  settlementId?: string | null;
  createdAt: string;
  resolvedAt?: string | null;
}

export interface ApiSettlement {
  id: string;
  from: string;
  to: string;
  amount: number;
  currency: string;
  note: string;
  createdAt: string;
}

export type ApiRecurringFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface ApiRecurring {
  id: string;
  description: string;
  amount: number;
  currency: string;
  paidBy: string;
  category: string;
  participants: string[];
  splitMethod: 'equal' | 'custom' | 'shares' | 'items';
  customSplit?: Record<string, number>;
  splitShares?: Record<string, number>;
  frequency: ApiRecurringFrequency;
  nextDue: string;
}

export interface ApiActivity {
  id: string;
  actor: string;
  action: string;
  details: string;
  createdAt: string;
}

export interface ApiGroupSummary {
  _id: string;
  name: string;
  description: string;
  baseCurrency: string;
  archived: boolean;
  icon: string;
  ownerId: string | null;
  coverUrl: string | null;
  memberNames?: string[];
  memberCount: number;
  expenseCount: number;
  totalSpent: number;
  latestActivityAt: string;
  updatedAt: string;
}

export interface ApiPotContribution {
  id: string;
  memberId: string;
  amount: number;
  note: string;
  createdAt: string;
}

export interface ApiPot {
  id: string;
  name: string;
  targetAmount: number;
  currency: string;
  createdBy: string | null;
  createdAt: string;
  total: number;
  contributions: ApiPotContribution[];
}

export interface ApiGroup {
  _id: string;
  name: string;
  description: string;
  baseCurrency: string;
  archived: boolean;
  budgets: Record<string, number>;
  ownerId: string | null;
  claimToken: string;
  icon: string;
  shareToken: string | null;
  shareExpiresAt: string | null;
  inboundEmail: string | null;
  requireApproval: boolean;
  coverUrl: string | null;
  members: ApiMember[];
  expenses: ApiExpense[];
  settlements: ApiSettlement[];
  recurring: ApiRecurring[];
  requests: ApiMoneyRequest[];
  pots: ApiPot[];
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------

let cached: SupabaseClient | null = null;

export function dbConfigured(): boolean {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(url && key);
}

export function supabaseAdmin(): SupabaseClient {
  if (cached) return cached;
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error(
      'Missing Supabase credentials. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your environment (.env.local).'
    );
  }
  cached = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cached;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const isUuid = (value: string): boolean => UUID_RE.test(value);

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

export const memberToApi = (m: DbMember): ApiMember => ({
  id: m.id,
  name: m.name,
  email: m.email,
  preferredCurrency: m.preferred_currency,
  role: (m.role as MemberRole) ?? 'member',
  paymentHandle: m.payment_handle ?? null,
  claimedBy: (m as { claimed_by?: string | null }).claimed_by ?? null,
});

export const expenseToApi = (e: DbExpense): ApiExpense => ({
  id: e.id,
  description: e.description,
  amount: Number(e.amount),
  currency: e.currency,
  paidBy: e.paid_by ?? '',
  category: e.category,
  splitMethod: e.split_method,
  customSplit: e.custom_split ?? undefined,
  splitShares: e.split_shares ?? undefined,
  payers: e.payers ?? null,
  fxRate: e.fx_rate != null ? Number(e.fx_rate) : null,
  items: e.items ?? undefined,
  status: e.status ?? 'approved',
  tags: e.tags ?? [],
  pinned: e.pinned ?? false,
  recurringKey: e.recurring_key ?? undefined,
  excludePayer: e.exclude_payer ?? false,
  receiptUrl: e.receipt_url ?? null,
  date: e.date,
  participants: e.participants ?? [],
});

export const moneyRequestToApi = (r: DbMoneyRequest): ApiMoneyRequest => ({
  id: r.id,
  from: r.from_member,
  to: r.to_member,
  amount: Number(r.amount),
  currency: r.currency,
  note: r.note ?? '',
  status: r.status,
  settlementId: r.settlement_id ?? null,
  createdAt: r.created_at,
  resolvedAt: r.resolved_at ?? null,
});

export const settlementToApi = (s: DbSettlement): ApiSettlement => ({
  id: s.id,
  from: s.from_member,
  to: s.to_member,
  amount: Number(s.amount),
  currency: s.currency,
  note: s.note ?? '',
  createdAt: s.created_at,
});

export const recurringToApi = (r: DbRecurring): ApiRecurring => ({
  id: r.id,
  description: r.description,
  amount: Number(r.amount),
  currency: r.currency,
  paidBy: r.paid_by ?? '',
  category: r.category,
  participants: r.participants ?? [],
  splitMethod: r.split_method,
  customSplit: r.custom_split ?? undefined,
  splitShares: r.split_shares ?? undefined,
  frequency: r.frequency,
  nextDue: r.next_due,
});

export const activityToApi = (a: DbActivity): ApiActivity => ({
  id: a.id,
  actor: a.actor ?? '',
  action: a.action,
  details: a.details ?? '',
  createdAt: a.created_at,
});

// ---------------------------------------------------------------------------
// Groups
// ---------------------------------------------------------------------------

export async function getGroup(groupId: string): Promise<ApiGroup | null> {
  const sb = supabaseAdmin();
  // Materialize any due recurring expenses first (best-effort).
  try { await materializeRecurring(groupId); } catch { /* non-fatal */ }

  const { data: g, error } = await sb
    .from('groups')
    .select('*')
    .eq('id', groupId)
    .maybeSingle();
  if (error) throw error;
  if (!g) return null;

  const [
    { data: members, error: mErr },
    { data: expenses, error: eErr },
    { data: settlements, error: sErr },
    { data: recurring, error: rErr },
    { data: requests, error: qErr },
    { data: pots, error: pErr },
  ] = await Promise.all([
    sb.from('members').select('*').eq('group_id', groupId).order('created_at', { ascending: true }),
    sb.from('expenses').select('*').eq('group_id', groupId).is('deleted_at', null).order('date', { ascending: false }),
    sb.from('settlements').select('*').eq('group_id', groupId).order('created_at', { ascending: false }),
    sb.from('recurring_expenses').select('*').eq('group_id', groupId).order('created_at', { ascending: true }),
    sb.from('money_requests').select('*').eq('group_id', groupId).order('created_at', { ascending: false }),
    sb.from('pots').select('*').eq('group_id', groupId).order('created_at', { ascending: true }),
  ]);
  if (mErr) throw mErr;
  if (eErr) throw eErr;
  if (sErr) throw sErr;
  if (rErr) throw rErr;
  if (qErr) throw qErr;
  if (pErr) throw pErr;
  const potIds = (pots ?? []).map((p: DbPot) => p.id);
  const { data: potContribs, error: pcErr } = potIds.length
    ? await sb.from('pot_contributions').select('*').in('pot_id', potIds).order('created_at', { ascending: true })
    : { data: [] as DbPotContribution[], error: null };
  if (pcErr) throw pcErr;

  return {
    _id: g.id,
    name: g.name,
    description: g.description ?? '',
    baseCurrency: g.base_currency,
    archived: g.archived ?? false,
    budgets: g.budgets ?? {},
    ownerId: g.owner_id ?? null,
    icon: g.icon ?? 'other',
    shareToken: g.share_token ?? null,
    shareExpiresAt: g.share_expires_at ?? null,
    inboundEmail: g.inbound_email ?? null,
    requireApproval: g.require_approval ?? false,
    coverUrl: g.cover_url ?? null,
    claimToken: g.claim_token ?? '',
    members: (members ?? []).map(memberToApi),
    expenses: (expenses ?? []).map(expenseToApi),
    settlements: (settlements ?? []).map(settlementToApi),
    recurring: (recurring ?? []).map(recurringToApi),
    requests: (requests ?? []).map(moneyRequestToApi),
    pots: buildPots(pots as DbPot[] | null, potContribs as DbPotContribution[] | null),
    createdAt: g.created_at,
    updatedAt: g.updated_at,
  };
}

function buildPots(pots: DbPot[] | null, contribs: DbPotContribution[] | null): ApiPot[] {
  return (pots ?? []).map((p) => {
    const mine = (contribs ?? []).filter((c) => c.pot_id === p.id);
    return {
      id: p.id,
      name: p.name,
      targetAmount: Number(p.target_amount),
      currency: p.currency,
      createdBy: p.created_by ?? null,
      createdAt: p.created_at,
      total: mine.reduce((s, c) => s + Number(c.amount), 0),
      contributions: mine.map((c) => ({
        id: c.id, memberId: c.member_id, amount: Number(c.amount), note: c.note ?? '', createdAt: c.created_at,
      })),
    };
  });
}

/** List all groups with rollups for the "Your groups" home screen. */
export async function listGroups(filter?: { ownerId?: string | null; ids?: string[] }): Promise<ApiGroupSummary[]> {
  const sb = supabaseAdmin();
  let groupQuery = sb.from('groups').select('*').order('updated_at', { ascending: false });
  // Privacy: never list every group. Only groups owned by the caller, plus
  // explicitly requested ids (recently-opened share links held client-side).
  const ids = (filter?.ids ?? []).filter(isUuid);
  if (filter?.ownerId && ids.length > 0) {
    groupQuery = groupQuery.or(`owner_id.eq.${filter.ownerId},id.in.(${ids.join(',')})`);
  } else if (filter?.ownerId) {
    groupQuery = groupQuery.eq('owner_id', filter.ownerId);
  } else if (ids.length > 0) {
    groupQuery = groupQuery.in('id', ids);
  } else {
    return [];
  }
  const [{ data: groups, error: gErr }, { data: members, error: mErr }, { data: expenses, error: eErr }] =
    await Promise.all([
      groupQuery,
      sb.from('members').select('group_id, name'),
      sb.from('expenses').select('group_id, amount, currency, date'),
    ]);
  if (gErr) throw gErr;
  if (mErr) throw mErr;
  if (eErr) throw eErr;

  const memberCounts: Record<string, number> = {};
  const memberNames: Record<string, string[]> = {};
  for (const m of members ?? []) {
    memberCounts[m.group_id] = (memberCounts[m.group_id] ?? 0) + 1;
    (memberNames[m.group_id] ??= []).push(m.name ?? '');
  }
  const byGroup: Record<string, { count: number; total: number; latest: string }> = {};
  for (const e of expenses ?? []) {
    const row = (byGroup[e.group_id] ??= { count: 0, total: 0, latest: '' });
    row.count += 1;
    const base = (groups ?? []).find((g) => g.id === e.group_id)?.base_currency || 'USD';
    try { row.total += expenseInBase(e as never, base as never); } catch { row.total += Number(e.amount); }
    if (e.date > row.latest) row.latest = e.date;
  }

  return (groups ?? [])
    .map((g) => {
      const roll = byGroup[g.id] ?? { count: 0, total: 0, latest: '' };
      return {
        _id: g.id,
        name: g.name,
        description: g.description ?? '',
        baseCurrency: g.base_currency,
        archived: g.archived ?? false,
        icon: g.icon ?? 'other',
    shareToken: g.share_token ?? null,
    shareExpiresAt: g.share_expires_at ?? null,
        ownerId: g.owner_id ?? null,
        coverUrl: g.cover_url ?? null,
        memberNames: memberNames[g.id] ?? [],
        memberCount: memberCounts[g.id] ?? 0,
        expenseCount: roll.count,
        totalSpent: roll.total,
        latestActivityAt: roll.latest > g.updated_at ? roll.latest : g.updated_at,
        updatedAt: g.updated_at,
      };
    })
    .sort((a, b) => new Date(b.latestActivityAt).getTime() - new Date(a.latestActivityAt).getTime());
}

export async function createGroup(input: {
  name: string;
  description?: string;
  baseCurrency?: string;
  members?: Array<Omit<ApiMember, 'id' | 'role'> & { role?: MemberRole }>;
  ownerId?: string;
  icon?: string;
  requireApproval?: boolean;
}): Promise<ApiGroup> {
  const sb = supabaseAdmin();
  const { data: g, error } = await sb
    .from('groups')
    .insert({
      name: input.name,
      description: input.description ?? '',
      base_currency: input.baseCurrency || 'USD',
      owner_id: input.ownerId ?? null,
      icon: input.icon || 'other',
      require_approval: input.requireApproval ?? false,
    })
    .select('*')
    .single();
  if (error) throw error;

  // per-group inbound email address for email-to-expense import
  const inbound = `g${String(g.id).replace(/-/g, '').slice(0, 12)}@in.xsplitter.app`;
  await sb.from('groups').update({ inbound_email: inbound }).eq('id', g.id);

  let members: ApiMember[] = [];
  if (input.members && input.members.length > 0) {
    const rows = input.members.map((m) => ({
      group_id: g.id,
      name: m.name,
      email: m.email,
      preferred_currency: m.preferredCurrency || 'USD',
      role: m.role ?? 'member',
      payment_handle: m.paymentHandle ?? null,
    }));
    const { data: inserted, error: mErr } = await sb
      .from('members')
      .insert(rows)
      .select('*');
    if (mErr) throw mErr;
    members = (inserted ?? []).map(memberToApi);
  }

  return {
    _id: g.id,
    name: g.name,
    description: g.description ?? '',
    baseCurrency: g.base_currency,
    archived: g.archived ?? false,
    budgets: g.budgets ?? {},
    ownerId: g.owner_id ?? null,
    icon: g.icon ?? 'other',
    shareToken: g.share_token ?? null,
    shareExpiresAt: g.share_expires_at ?? null,
    inboundEmail: inbound,
    requireApproval: g.require_approval ?? input.requireApproval ?? false,
    coverUrl: g.cover_url ?? null,
    claimToken: g.claim_token ?? '',
    members,
    expenses: [],
    settlements: [],
    recurring: [],
    requests: [],
    pots: [],
    createdAt: g.created_at,
    updatedAt: g.updated_at,
  };
}

export async function updateGroup(
  groupId: string,
  updates: {
    name?: string;
    description?: string;
    baseCurrency?: string;
    archived?: boolean;
    budgets?: Record<string, number>;
    requireApproval?: boolean;
  }
): Promise<ApiGroup | null> {
  const sb = supabaseAdmin();
  const patch: Record<string, unknown> = {};
  if (updates.name !== undefined) patch.name = updates.name;
  if (updates.description !== undefined) patch.description = updates.description;
  if (updates.baseCurrency !== undefined) patch.base_currency = updates.baseCurrency;
  if (updates.archived !== undefined) patch.archived = updates.archived;
  if (updates.budgets !== undefined) patch.budgets = updates.budgets;
  if (updates.requireApproval !== undefined) patch.require_approval = updates.requireApproval;

  const { error } = await sb.from('groups').update(patch).eq('id', groupId);
  if (error) throw error;
  return getGroup(groupId);
}

export async function deleteGroup(groupId: string): Promise<boolean> {
  const sb = supabaseAdmin();
  const { error, count } = await sb
    .from('groups')
    .delete({ count: 'exact' })
    .eq('id', groupId);
  if (error) throw error;
  return (count ?? 0) > 0;
}

// ---------------------------------------------------------------------------
// Members
// ---------------------------------------------------------------------------

export async function addMember(
  groupId: string,
  input: { name: string; email: string; preferredCurrency?: string; role?: MemberRole; paymentHandle?: string }
): Promise<ApiMember> {
  const sb = supabaseAdmin();
  const { data: existing } = await sb
    .from('members')
    .select('id')
    .eq('group_id', groupId)
    .ilike('email', input.email)
    .maybeSingle();
  if (existing) {
    const err = new Error('Member with this email already exists');
    err.name = 'DuplicateMember';
    throw err;
  }
  const { data, error } = await sb
    .from('members')
    .insert({
      group_id: groupId,
      name: input.name,
      email: input.email,
      preferred_currency: input.preferredCurrency || 'USD',
      role: input.role ?? 'member',
      payment_handle: input.paymentHandle ?? null,
    })
    .select('*')
    .single();
  if (error) throw error;
  const api = memberToApi(data as DbMember);
  void addActivity(groupId, api.name, 'member.joined', api.email);
  return api;
}

export async function updateMember(
  groupId: string,
  memberId: string,
  updates: { name?: string; preferredCurrency?: string; role?: MemberRole; paymentHandle?: string | null }
): Promise<ApiMember | null> {
  const sb = supabaseAdmin();
  const patch: Record<string, string | null> = {};
  if (updates.name !== undefined) patch.name = updates.name;
  if (updates.preferredCurrency !== undefined) patch.preferred_currency = updates.preferredCurrency;
  if (updates.role !== undefined) patch.role = updates.role;
  if (updates.paymentHandle !== undefined) patch.payment_handle = updates.paymentHandle;
  const { data, error } = await sb
    .from('members')
    .update(patch)
    .eq('id', memberId)
    .eq('group_id', groupId)
    .select('*')
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const api = memberToApi(data as DbMember);
  void addActivity(groupId, api.name, 'member.updated', `currency → ${api.preferredCurrency}`);
  return api;
}

// ---------------------------------------------------------------------------
// Expenses
// ---------------------------------------------------------------------------

export async function addExpense(
  groupId: string,
  input: Omit<ApiExpense, 'id'>
): Promise<ApiExpense> {
  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from('expenses')
    .insert({
      group_id: groupId,
      description: input.description,
      amount: input.amount,
      currency: input.currency,
      paid_by: input.paidBy || null,
      category: input.category || 'Other',
      split_method: input.splitMethod || 'equal',
      custom_split: input.customSplit ?? null,
      split_shares: input.splitShares ?? null,
      payers: input.payers ?? null,
      fx_rate: input.fxRate ?? null,
      items: input.items ?? null,
      status: input.status ?? 'approved',
      tags: input.tags ?? [],
      pinned: input.pinned ?? false,
      recurring_key: input.recurringKey ?? null,
      exclude_payer: input.excludePayer ?? false,
      participants: input.participants ?? [],
      receipt_url: input.receiptUrl ?? null,
      date: input.date || new Date().toISOString(),
    })
    .select('*')
    .single();
  if (error) throw error;
  const api = expenseToApi(data as DbExpense);
  void addActivity(groupId, '', 'expense.added', `${api.description} · ${api.amount} ${api.currency}`);
  return api;
}

/** In-place edit of an expense (amount, split, payer, receipt…). */
export async function updateExpense(
  groupId: string,
  expenseId: string,
  input: Partial<Omit<ApiExpense, 'id'>>
): Promise<ApiExpense | null> {
  const sb = supabaseAdmin();
  const patch: Record<string, unknown> = {};
  if (input.description !== undefined) patch.description = input.description;
  if (input.amount !== undefined) patch.amount = input.amount;
  if (input.currency !== undefined) patch.currency = input.currency;
  if (input.paidBy !== undefined) patch.paid_by = input.paidBy || null;
  if (input.category !== undefined) patch.category = input.category;
  if (input.splitMethod !== undefined) patch.split_method = input.splitMethod;
  if (input.customSplit !== undefined) patch.custom_split = input.customSplit ?? null;
  if (input.splitShares !== undefined) patch.split_shares = input.splitShares ?? null;
  if (input.payers !== undefined) patch.payers = input.payers ?? null;
  if (input.fxRate !== undefined) patch.fx_rate = input.fxRate ?? null;
  if (input.items !== undefined) patch.items = input.items ?? null;
  if (input.status !== undefined) patch.status = input.status;
  if (input.tags !== undefined) patch.tags = input.tags;
  if (input.pinned !== undefined) patch.pinned = input.pinned;
  if (input.excludePayer !== undefined) patch.exclude_payer = input.excludePayer;
  if (input.participants !== undefined) patch.participants = input.participants;
  if (input.receiptUrl !== undefined) patch.receipt_url = input.receiptUrl;
  if (input.date !== undefined) patch.date = input.date;
  const { data, error } = await sb
    .from('expenses')
    .update(patch)
    .eq('id', expenseId)
    .eq('group_id', groupId)
    .is('deleted_at', null)
    .select('*')
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const api = expenseToApi(data as DbExpense);
  void addActivity(groupId, '', 'expense.updated', `${api.description} · ${api.amount} ${api.currency}`);
  return api;
}

export async function deleteExpense(
  groupId: string,
  expenseId: string
): Promise<boolean> {
  const sb = supabaseAdmin();
  const { error, count } = await sb
    .from('expenses')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', expenseId)
    .eq('group_id', groupId)
    .is('deleted_at', null);
  if (error) throw error;
  void addActivity(groupId, '', 'expense.deleted', expenseId);
  return true;
}

export async function restoreExpense(groupId: string, expenseId: string): Promise<boolean> {
  const sb = supabaseAdmin();
  const { error } = await sb
    .from('expenses')
    .update({ deleted_at: null })
    .eq('id', expenseId)
    .eq('group_id', groupId);
  if (error) throw error;
  void addActivity(groupId, '', 'expense.restored', expenseId);
  return true;
}

export async function setExpenseReceipt(
  groupId: string,
  expenseId: string,
  receiptUrl: string | null
): Promise<void> {
  const sb = supabaseAdmin();
  const { error } = await sb
    .from('expenses')
    .update({ receipt_url: receiptUrl })
    .eq('id', expenseId)
    .eq('group_id', groupId);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Admin: dashboard + analytics
// ---------------------------------------------------------------------------

export interface AdminGroupSummary {
  id: string;
  groupId: string;
  name: string;
  type: string;
  memberCount: number;
  currency: string;
  createdAt: string;
  archived: boolean;
  status: 'active' | 'inactive';
}

export async function listGroupsForAdmin(): Promise<{
  groups: AdminGroupSummary[];
  memberCounts: Record<string, number>;
}> {
  const sb = supabaseAdmin();
  const [{ data: groups, error: gErr }, { data: members, error: mErr }] =
    await Promise.all([
      sb.from('groups').select('*').order('created_at', { ascending: false }),
      sb.from('members').select('group_id, name'),
    ]);
  if (gErr) throw gErr;
  if (mErr) throw mErr;

  const memberCounts: Record<string, number> = {};
  for (const m of members ?? []) {
    memberCounts[m.group_id] = (memberCounts[m.group_id] ?? 0) + 1;
  }

  const summaries: AdminGroupSummary[] = (groups ?? []).map((g) => {
    const memberCount = memberCounts[g.id] ?? 0;
    return {
      id: g.id,
      groupId: g.id,
      name: g.name ?? '',
      type: 'standard',
      memberCount,
      currency: g.base_currency || 'USD',
      createdAt: g.created_at,
      archived: g.archived ?? false,
      status: memberCount > 0 ? 'active' : 'inactive',
    };
  });

  return { groups: summaries, memberCounts };
}

export type AnalyticsFilter = 'week' | 'month' | 'year' | 'all';

export async function getAnalytics(filter: AnalyticsFilter) {
  const sb = supabaseAdmin();
  const startDate = new Date();
  switch (filter) {
    case 'week':
      startDate.setDate(startDate.getDate() - 7);
      break;
    case 'month':
      startDate.setMonth(startDate.getMonth() - 1);
      break;
    case 'year':
      startDate.setFullYear(startDate.getFullYear() - 1);
      break;
    default:
      startDate.setFullYear(2020);
  }

  const { data: groups, error } = await sb
    .from('groups')
    .select('id, created_at');
  if (error) throw error;
  const { data: members, error: mErr } = await sb
    .from('members')
    .select('group_id');
  if (mErr) throw mErr;

  const allGroups = (groups ?? []) as Array<{ id: string; created_at: string }>;
  const totalGroups = allGroups.length;
  const memberGroups = new Set((members ?? []).map((m) => m.group_id));
  const activeUsers = memberGroups.size;

  // Daily activity inside the window
  const daily = new Map<string, number>();
  for (const g of allGroups) {
    const d = new Date(g.created_at);
    if (d >= startDate) {
      const key = d.toISOString().split('T')[0];
      daily.set(key, (daily.get(key) ?? 0) + 1);
    }
  }

  const dates: string[] = [];
  const counts: number[] = [];
  const cursor = new Date(startDate);
  const end = new Date();
  while (cursor <= end) {
    const key = cursor.toISOString().split('T')[0];
    dates.push(key);
    counts.push(daily.get(key) ?? 0);
    cursor.setDate(cursor.getDate() + 1);
  }

  // Membership distribution
  const distribution = { Empty: 0, '1-3': 0, '4-6': 0, '7+': 0 };
  const countsByGroup: Record<string, number> = {};
  for (const m of members ?? []) {
    countsByGroup[m.group_id] = (countsByGroup[m.group_id] ?? 0) + 1;
  }
  for (const g of allGroups) {
    const size = countsByGroup[g.id] ?? 0;
    if (size === 0) distribution['Empty'] += 1;
    else if (size <= 3) distribution['1-3'] += 1;
    else if (size <= 6) distribution['4-6'] += 1;
    else distribution['7+'] += 1;
  }

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    if (filter === 'week') return d.toLocaleDateString('en-US', { weekday: 'short' });
    if (filter === 'month') return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    if (filter === 'year') return d.toLocaleDateString('en-US', { month: 'short' });
    return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  };

  return {
    overview: { totalGroups, activeUsers },
    dailyActivity: { dates: dates.map(formatDate), groups: counts },
    membershipStats: {
      labels: Object.keys(distribution),
      data: Object.values(distribution),
    },
  };
}

// ---------------------------------------------------------------------------
// Admin: logs
// ---------------------------------------------------------------------------

export async function listLogs(action?: string): Promise<DbLog[]> {
  const sb = supabaseAdmin();
  let query = sb.from('logs').select('*').order('timestamp', { ascending: false });
  if (action && action !== 'all') query = query.eq('action', action);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as DbLog[];
}

export async function listLogActions(): Promise<string[]> {
  const sb = supabaseAdmin();
  const { data, error } = await sb.from('logs').select('action');
  if (error) throw error;
  return [...new Set((data ?? []).map((l) => l.action))].sort();
}

export async function insertLog(input: {
  action: string;
  type: 'group' | 'member' | string;
  details: string;
  userId?: string;
  status: 'success' | 'pending' | 'failed' | string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const sb = supabaseAdmin();
  const { error } = await sb.from('logs').insert({
    action: input.action,
    type: input.type,
    details: input.details,
    user_id: input.userId ?? 'system',
    status: input.status,
    metadata: input.metadata ?? null,
    timestamp: new Date().toISOString(),
  });
  if (error) throw error;
}

/**
 * Rebuilds the audit log from existing groups (one "Group Created" and one
 * "Members Added" entry per group). Mirrors the old Mongo extraction script.
 */
export async function extractHistoricalLogs(): Promise<{
  success: true;
  count: number;
  breakdown: { total: number; groups: number; members: number };
}> {
  const sb = supabaseAdmin();

  const { error: delErr } = await sb.from('logs').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  if (delErr) throw delErr;

  const { data: groups, error: gErr } = await sb
    .from('groups')
    .select('id, name, created_at');
  if (gErr) throw gErr;
  const { data: members, error: mErr } = await sb
    .from('members')
    .select('id, group_id, name, email, preferred_currency');
  if (mErr) throw mErr;

  const logs: Array<Record<string, unknown>> = [];
  for (const g of groups ?? []) {
    const groupMembers = (members ?? []).filter((m) => m.group_id === g.id);
    const ts = g.created_at;
    logs.push({
      action: 'Group Created',
      type: 'group',
      details: `Created group "${g.name}" with ${groupMembers.length} members`,
      user_id: 'system',
      timestamp: ts,
      status: 'success',
      metadata: { groupId: g.id, groupName: g.name, memberCount: groupMembers.length, createdAt: ts },
    });
    if (groupMembers.length > 0) {
      logs.push({
        action: 'Members Added',
        type: 'member',
        details: `Added ${groupMembers.length} members to group "${g.name}"`,
        user_id: 'system',
        timestamp: ts,
        status: 'success',
        metadata: { groupId: g.id, groupName: g.name, memberCount: groupMembers.length, members: groupMembers },
      });
    }
  }

  logs.sort((a, b) => new Date(b.timestamp as string).getTime() - new Date(a.timestamp as string).getTime());

  if (logs.length > 0) {
    const { error: insErr } = await sb.from('logs').insert(logs);
    if (insErr) throw insErr;
  }

  return {
    success: true,
    count: logs.length,
    breakdown: {
      total: logs.length,
      groups: logs.filter((l) => l.type === 'group').length,
      members: logs.filter((l) => l.type === 'member').length,
    },
  };
}

// ---------------------------------------------------------------------------
// Settlements (recorded payments)
// ---------------------------------------------------------------------------

export async function addSettlement(
  groupId: string,
  input: { from: string; to: string; amount: number; currency: string; note?: string }
): Promise<ApiSettlement> {
  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from('settlements')
    .insert({
      group_id: groupId,
      from_member: input.from,
      to_member: input.to,
      amount: input.amount,
      currency: input.currency,
      note: input.note ?? '',
    })
    .select('*')
    .single();
  if (error) throw error;
  const api = settlementToApi(data as DbSettlement);
  void addActivity(groupId, '', 'settlement.recorded', `${input.amount} ${input.currency}`);
  return api;
}

export async function deleteSettlement(groupId: string, settlementId: string): Promise<boolean> {
  const sb = supabaseAdmin();
  const { error, count } = await sb
    .from('settlements')
    .delete({ count: 'exact' })
    .eq('id', settlementId)
    .eq('group_id', groupId);
  if (error) throw error;
  if ((count ?? 0) > 0) void addActivity(groupId, '', 'settlement.deleted', settlementId);
  return (count ?? 0) > 0;
}

// ---------------------------------------------------------------------------
// Recurring expenses
// ---------------------------------------------------------------------------

const advanceDue = (due: Date, frequency: ApiRecurringFrequency): Date => {
  const next = new Date(due);
  if (frequency === 'daily') next.setDate(next.getDate() + 1);
  else if (frequency === 'weekly') next.setDate(next.getDate() + 7);
  else if (frequency === 'monthly') next.setMonth(next.getMonth() + 1);
  else next.setFullYear(next.getFullYear() + 1);
  return next;
};

/**
 * Creates expense rows for every due occurrence of each recurring template,
 * then advances next_due past now. Idempotent via the unique recurring_key.
 * Returns how many expense rows were created.
 */
export async function materializeRecurring(groupId: string): Promise<number> {
  const sb = supabaseAdmin();
  const now = new Date();
  const { data: templates, error } = await sb
    .from('recurring_expenses')
    .select('*')
    .eq('group_id', groupId)
    .lte('next_due', now.toISOString());
  if (error) throw error;
  let created = 0;
  for (const t of (templates ?? []) as DbRecurring[]) {
    let due = new Date(t.next_due);
    let guard = 0;
    while (due <= now && guard++ < 200) {
      const key = `${t.id}:${due.toISOString()}`;
      const { error: insErr } = await sb.from('expenses').insert({
        group_id: groupId,
        description: t.description,
        amount: Number(t.amount),
        currency: t.currency,
        paid_by: t.paid_by,
        category: t.category,
        split_method: t.split_method,
        custom_split: t.custom_split,
        split_shares: t.split_shares,
        participants: t.participants ?? [],
        date: due.toISOString(),
        recurring_key: key,
      });
      if (!insErr) created += 1; // unique violation = already materialized
      due = advanceDue(due, t.frequency);
    }
    const { error: updErr } = await sb
      .from('recurring_expenses')
      .update({ next_due: due.toISOString() })
      .eq('id', t.id);
    if (updErr) throw updErr;
  }
  return created;
}

export async function addRecurring(
  groupId: string,
  input: Omit<ApiRecurring, 'id'> & { nextDue?: string }
): Promise<ApiRecurring> {
  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from('recurring_expenses')
    .insert({
      group_id: groupId,
      description: input.description,
      amount: input.amount,
      currency: input.currency,
      paid_by: input.paidBy || null,
      category: input.category || 'Other',
      participants: input.participants ?? [],
      split_method: input.splitMethod || 'equal',
      custom_split: input.customSplit ?? null,
      split_shares: input.splitShares ?? null,
      frequency: input.frequency,
      next_due: input.nextDue || new Date().toISOString(),
    })
    .select('*')
    .single();
  if (error) throw error;
  const api = recurringToApi(data as DbRecurring);
  void addActivity(groupId, '', 'recurring.created', `${api.description} · every ${api.frequency}`);
  return api;
}

export async function deleteRecurring(groupId: string, recurringId: string): Promise<boolean> {
  const sb = supabaseAdmin();
  const { error, count } = await sb
    .from('recurring_expenses')
    .delete({ count: 'exact' })
    .eq('id', recurringId)
    .eq('group_id', groupId);
  if (error) throw error;
  if ((count ?? 0) > 0) void addActivity(groupId, '', 'recurring.deleted', recurringId);
  return (count ?? 0) > 0;
}

// ---------------------------------------------------------------------------
// Activity feed
// ---------------------------------------------------------------------------

export async function addActivity(
  groupId: string,
  actor: string,
  action: string,
  details: string
): Promise<void> {
  const sb = supabaseAdmin();
  const { error } = await sb.from('activity').insert({
    group_id: groupId,
    actor,
    action,
    details,
    created_at: new Date().toISOString(),
  });
  if (error) throw error;
}

export async function listActivity(groupId: string, limit = 100): Promise<ApiActivity[]> {
  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from('activity')
    .select('*')
    .eq('group_id', groupId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map(activityToApi);
}

// ---------------------------------------------------------------------------
// Admin: cross-group member search
// ---------------------------------------------------------------------------

export interface AdminMemberHit {
  id: string;
  name: string;
  email: string;
  preferredCurrency: string;
  role: MemberRole;
  groupId: string;
  groupName: string;
  createdAt: string;
}

export async function searchMembersAdmin(q: string): Promise<AdminMemberHit[]> {
  const sb = supabaseAdmin();
  const needle = `%${q}%`;
  const { data: members, error } = await sb
    .from('members')
    .select('id, group_id, name, email, preferred_currency, role, created_at')
    .or(`name.ilike.${needle},email.ilike.${needle}`)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  if (!members || members.length === 0) return [];
  const groupIds = [...new Set(members.map((m) => m.group_id))];
  const { data: groups, error: gErr } = await sb
    .from('groups')
    .select('id, name')
    .in('id', groupIds);
  if (gErr) throw gErr;
  const groupNames = new Map((groups ?? []).map((g) => [g.id, g.name]));
  return members.map((m) => ({
    id: m.id,
    name: m.name,
    email: m.email,
    preferredCurrency: m.preferred_currency,
    role: (m.role as MemberRole) ?? 'member',
    groupId: m.group_id,
    groupName: groupNames.get(m.group_id) ?? 'Unknown group',
    createdAt: m.created_at,
  }));
}

// ---------------------------------------------------------------------------
// v2: profiles
// ---------------------------------------------------------------------------

export interface ApiProfile {
  id: string;
  full_name: string;
  is_admin: boolean;
  webhook_url?: string | null;
  digest_enabled?: boolean;
}

export async function upsertProfile(userId: string, fullName: string): Promise<void> {
  const sb = supabaseAdmin();
  const { error } = await sb
    .from('profiles')
    .upsert({ id: userId, full_name: fullName }, { onConflict: 'id' });
  if (error) throw error;
}

export async function getProfile(userId: string): Promise<ApiProfile | null> {
  const sb = supabaseAdmin();
  const { data, error } = await sb.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throw error;
  return data as ApiProfile | null;
}

// ---------------------------------------------------------------------------
// v2: group ownership / claim
// ---------------------------------------------------------------------------

/** First signed-in user to open a link-shared group becomes its owner. */
export async function claimGroup(groupId: string, userId: string, userEmail: string, userName: string): Promise<{ claimed: boolean; group: ApiGroup | null }> {
  const sb = supabaseAdmin();
  const { data: g, error } = await sb.from('groups').select('*').eq('id', groupId).maybeSingle();
  if (error) throw error;
  if (!g) return { claimed: false, group: null };
  if (g.owner_id) return { claimed: false, group: await getGroup(groupId) };

  const { error: updErr } = await sb.from('groups').update({ owner_id: userId }).eq('id', groupId);
  if (updErr) throw updErr;

  // link or create the member persona matching this account's email
  const { data: existing } = await sb
    .from('members').select('*').eq('group_id', groupId).ilike('email', userEmail).maybeSingle();
  if (existing) {
    await sb.from('members').update({ claimed_by: userId, role: 'owner' }).eq('id', existing.id);
  } else {
    await sb.from('members').insert({
      group_id: groupId, name: userName, email: userEmail,
      preferred_currency: g.base_currency, claimed_by: userId, role: 'owner',
    });
  }
  void addActivity(groupId, userName, 'group.claimed', 'became the owner');
  return { claimed: true, group: await getGroup(groupId) };
}

/** Duplicate a group's structure (members, budgets, recurring) without expenses. */
export async function cloneGroup(groupId: string, newName: string): Promise<ApiGroup> {
  const sb = supabaseAdmin();
  const src = await getGroup(groupId);
  if (!src) throw new Error('Group not found');
  const created = await createGroup({
    name: newName,
    description: src.description,
    baseCurrency: src.baseCurrency,
    members: src.members.map((m) => ({ name: m.name, email: m.email, preferredCurrency: m.preferredCurrency })),
  });
  if (Object.keys(src.budgets ?? {}).length > 0) {
    await sb.from('groups').update({ budgets: src.budgets }).eq('id', created._id);
  }
  return (await getGroup(created._id))!;
}

// ---------------------------------------------------------------------------
// v2: in-app notifications
// ---------------------------------------------------------------------------

export interface ApiNotification {
  id: string;
  actor: string;
  action: string;
  details: string;
  link: string;
  read: boolean;
  createdAt: string;
  groupId: string | null;
}

/** Fan out a notification to every member linked to an account (claimed_by). */
export async function notifyGroupMembers(
  groupId: string,
  actorUserId: string | null,
  actorName: string,
  action: string,
  details: string,
  link: string
): Promise<void> {
  const sb = supabaseAdmin();
  const { data: members, error } = await sb
    .from('members').select('claimed_by').eq('group_id', groupId).not('claimed_by', 'is', null);
  if (error || !members || members.length === 0) return;
  // per-group mutes suppress notifications
  const { data: mutes } = await sb
    .from('group_notification_mutes')
    .select('user_id')
    .eq('group_id', groupId);
  const muted = new Set((mutes ?? []).map((m) => m.user_id));
  const rows = members
    .filter((m) => m.claimed_by && m.claimed_by !== actorUserId && !muted.has(m.claimed_by))
    .map((m) => ({
      user_id: m.claimed_by,
      group_id: groupId,
      actor: actorName,
      action,
      details,
      link,
      read: false,
      created_at: new Date().toISOString(),
    }));
  if (rows.length > 0) {
    const { error: insErr } = await sb.from('notifications').insert(rows);
    if (insErr) throw insErr;
  }
}

export async function listNotifications(userId: string, limit = 30): Promise<ApiNotification[]> {
  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((n) => ({
    id: n.id, actor: n.actor ?? '', action: n.action, details: n.details ?? '',
    link: n.link ?? '', read: n.read ?? false, createdAt: n.created_at, groupId: n.group_id ?? null,
  }));
}

export async function unreadCount(userId: string): Promise<number> {
  const sb = supabaseAdmin();
  const { count, error } = await sb
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('read', false);
  if (error) throw error;
  return count ?? 0;
}

export async function markNotificationsRead(userId: string, ids?: string[]): Promise<void> {
  const sb = supabaseAdmin();
  let q = sb.from('notifications').update({ read: true }).eq('user_id', userId);
  if (ids && ids.length > 0) q = q.in('id', ids);
  else q = q.eq('read', false);
  const { error } = await q;
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// v2: server-side FX rate cache
// ---------------------------------------------------------------------------

export async function getCachedFxRates(base: string): Promise<{ rates: Record<string, number>; updatedAt: string } | null> {
  const sb = supabaseAdmin();
  const { data, error } = await sb.from('fx_rates').select('*').eq('base', base).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return { rates: data.rates as Record<string, number>, updatedAt: data.updated_at };
}

export async function setCachedFxRates(base: string, rates: Record<string, number>): Promise<void> {
  const sb = supabaseAdmin();
  const { error } = await sb
    .from('fx_rates')
    .upsert({ base, rates, updated_at: new Date().toISOString() }, { onConflict: 'base' });
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// v2: aggregate stats for the /groups dashboard
// ---------------------------------------------------------------------------

export interface GroupsAggregates {
  totalGroups: number;
  totalExpenses: number;
  totalVolume: Record<string, number>; // per base currency
  monthly: { month: string; total: number }[]; // last 6 months, all groups normalized per group base then summed by currency bucket
  monthlyByCurrency: Record<string, { month: string; total: number }[]>;
}

export async function getGroupsAggregates(groupIds?: string[]): Promise<GroupsAggregates> {
  const sb = supabaseAdmin();
  const zero: GroupsAggregates = { totalGroups: 0, totalExpenses: 0, totalVolume: {}, monthly: [], monthlyByCurrency: {} };
  // groupIds === undefined → global (admin dashboard only).
  // An array — even empty — means "scope to exactly these" (empty → zeros).
  if (groupIds && groupIds.length === 0) return zero;
  let groupQuery = sb.from('groups').select('id, base_currency');
  let expenseQuery = sb.from('expenses').select('group_id, amount, currency, date');
  if (groupIds) {
    groupQuery = groupQuery.in('id', groupIds);
    expenseQuery = expenseQuery.in('group_id', groupIds);
  }
  const [{ data: groups, error: gErr }, { data: expenses, error: eErr }] = await Promise.all([
    groupQuery,
    expenseQuery,
  ]);
  if (gErr) throw gErr;
  if (eErr) throw eErr;
  const baseOf = new Map((groups ?? []).map((g) => [g.id, g.base_currency || 'USD']));
  const totalVolume: Record<string, number> = {};
  const monthlyByCurrency: Record<string, Map<string, number>> = {};
  let totalExpenses = 0;
  for (const e of expenses ?? []) {
    totalExpenses += 1;
    const base = baseOf.get(e.group_id) ?? 'USD';
    let v = Number(e.amount);
    try { v = expenseInBase(e as never, base as never); } catch { /* keep raw */ }
    totalVolume[base] = (totalVolume[base] ?? 0) + v;
    const m = new Date(e.date).toISOString().slice(0, 7);
    const bucket = (monthlyByCurrency[base] ??= new Map());
    bucket.set(m, (bucket.get(m) ?? 0) + v);
  }
  // Month buckets in pure UTC — expense keys are UTC ISO slices, so local-TZ
  // math would shift buckets a month on servers not running UTC.
  const months: string[] = [];
  let cursorMs = Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1);
  // anchor to the latest expense month if it's newer than "now" (clock skew safety)
  for (const e of expenses ?? []) {
    const d = new Date(e.date);
    if (!isNaN(d.getTime())) {
      const ms = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
      if (ms > cursorMs) cursorMs = ms;
    }
  }
  const cursorDate = new Date(cursorMs);
  for (let i = 5; i >= 0; i--) {
    months.push(new Date(Date.UTC(cursorDate.getUTCFullYear(), cursorDate.getUTCMonth() - i, 1)).toISOString().slice(0, 7));
  }
  const monthlyByCurrencyArr: Record<string, { month: string; total: number }[]> = {};
  for (const [cur, map] of Object.entries(monthlyByCurrency)) {
    monthlyByCurrencyArr[cur] = months.map((m) => ({
      month: new Date(m + '-02T00:00:00Z').toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }),
      total: Math.round((map.get(m) ?? 0) * 100) / 100,
    }));
  }
  return {
    totalGroups: (groups ?? []).length,
    totalExpenses,
    totalVolume,
    monthly: [],
    monthlyByCurrency: monthlyByCurrencyArr,
  };
}

// ---------------------------------------------------------------------------
// v2: notifications for a single user + per-group roles
// ---------------------------------------------------------------------------

export async function notifyUser(
  userId: string,
  action: string,
  title: string,
  details: string,
  link = ''
): Promise<void> {
  const sb = supabaseAdmin();
  const { error } = await sb.from('notifications').insert({
    user_id: userId, actor: title, action, details, link, read: false,
  });
  if (error) throw error;
}

/** Effective role of a user in a group: group owner > member row role.
 *  Returns null when the user has no stake in an owned group. */
export async function getMembership(groupId: string, userId: string, email?: string | null): Promise<MemberRole | null> {
  const sb = supabaseAdmin();
  const { data: g } = await sb.from('groups').select('owner_id').eq('id', groupId).maybeSingle();
  if (!g) return null;
  if (g.owner_id === userId) return 'owner';
  let mail = email ?? null;
  if (!mail) {
    const { data: au } = await sb.auth.admin.getUserById(userId).catch(() => ({ data: null }));
    mail = au?.user?.email ?? null;
  }
  if (!mail) return null;
  const { data: m } = await sb
    .from('members')
    .select('role')
    .eq('group_id', groupId)
    .ilike('email', mail)
    .maybeSingle();
  return (m?.role as MemberRole) ?? null;
}

/** The member row in a group that belongs to this auth user (matched by email). */
export async function getMemberByUser(groupId: string, userId: string, email?: string | null): Promise<ApiMember | null> {
  const sb = supabaseAdmin();
  let mail = email ?? null;
  if (!mail) {
    const { data: au } = await sb.auth.admin.getUserById(userId).catch(() => ({ data: null }));
    mail = au?.user?.email ?? null;
  }
  if (!mail) return null;
  return getMemberByEmail(groupId, mail);
}

export async function getMemberByEmail(groupId: string, email: string): Promise<ApiMember | null> {
  const sb = supabaseAdmin();
  const { data: m } = await sb
    .from('members')
    .select('*')
    .eq('group_id', groupId)
    .ilike('email', email)
    .maybeSingle();
  return m ? memberToApi(m as DbMember) : null;
}

export async function setMemberRole(
  groupId: string,
  memberId: string,
  role: MemberRole
): Promise<ApiMember | null> {
  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from('members')
    .update({ role })
    .eq('id', memberId)
    .eq('group_id', groupId)
    .select('*')
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const api = memberToApi(data as DbMember);
  void addActivity(groupId, api.name, 'member.role', `role → ${role}`);
  return api;
}

export async function removeMember(groupId: string, memberId: string): Promise<boolean> {
  const sb = supabaseAdmin();
  const { data: m } = await sb.from('members').select('*').eq('id', memberId).eq('group_id', groupId).maybeSingle();
  if (!m) return false;
  if (m.role === 'owner') return false; // owner persona can't be removed
  const { error } = await sb.from('members').delete().eq('id', memberId).eq('group_id', groupId);
  if (error) throw error;
  void addActivity(groupId, m.name, 'member.left', m.email ?? '');
  return true;
}

export async function getDigestProfiles(): Promise<{ id: string; full_name: string; digest_enabled: boolean }[]> {
  const sb = supabaseAdmin();
  const { data, error } = await sb.from('profiles').select('id, full_name, digest_enabled');
  if (error) throw error;
  return (data ?? []) as { id: string; full_name: string; digest_enabled: boolean }[];
}

// ---------------------------------------------------------------------------
// v3: comments, push subscriptions, share links, webhooks, recurring edit
// ---------------------------------------------------------------------------

export interface ApiComment {
  id: string;
  expenseId: string;
  groupId: string;
  author: string;
  text: string;
  createdAt: string;
}

export async function listComments(groupId: string, expenseId: string): Promise<ApiComment[]> {
  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from('expense_comments')
    .select('*')
    .eq('group_id', groupId)
    .eq('expense_id', expenseId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []).map((c) => ({
    id: c.id, expenseId: c.expense_id, groupId: c.group_id,
    author: c.author, text: c.text, createdAt: c.created_at,
  }));
}

export async function addComment(groupId: string, expenseId: string, author: string, text: string): Promise<ApiComment> {
  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from('expense_comments')
    .insert({ group_id: groupId, expense_id: expenseId, author, text })
    .select('*')
    .single();
  if (error) throw error;
  return { id: data.id, expenseId: data.expense_id, groupId: data.group_id, author: data.author, text: data.text, createdAt: data.created_at };
}

export async function deleteComment(groupId: string, commentId: string): Promise<boolean> {
  const sb = supabaseAdmin();
  const { error } = await sb.from('expense_comments').delete().eq('id', commentId).eq('group_id', groupId);
  if (error) throw error;
  return true;
}

// --- push subscriptions ---
export async function savePushSubscription(userId: string, endpoint: string, keys: { p256dh: string; auth: string }): Promise<void> {
  const sb = supabaseAdmin();
  const { error } = await sb
    .from('push_subscriptions')
    .upsert({ user_id: userId, endpoint, keys }, { onConflict: 'endpoint' });
  if (error) throw error;
}

export async function deletePushSubscription(endpoint: string): Promise<void> {
  const sb = supabaseAdmin();
  await sb.from('push_subscriptions').delete().eq('endpoint', endpoint);
}

export async function listPushSubscriptionsForUsers(userIds: string[]): Promise<{ endpoint: string; keys: { p256dh: string; auth: string } }[]> {
  if (userIds.length === 0) return [];
  const sb = supabaseAdmin();
  const { data, error } = await sb.from('push_subscriptions').select('endpoint, keys').in('user_id', userIds);
  if (error) throw error;
  return (data ?? []) as { endpoint: string; keys: { p256dh: string; auth: string } }[];
}

/** Map group member ids → auth user ids via members.claimed_by (push targets). */
export async function memberUserIds(groupId: string): Promise<string[]> {
  const sb = supabaseAdmin();
  const { data } = await sb.from('members').select('claimed_by').eq('group_id', groupId).not('claimed_by', 'is', null);
  const { data: mutes } = await sb.from('group_notification_mutes').select('user_id').eq('group_id', groupId);
  const muted = new Set((mutes ?? []).map((m) => m.user_id));
  return [...new Set((data ?? []).map((m) => m.claimed_by).filter(Boolean).filter((id) => !muted.has(id)) as string[])];
}

// --- per-group notification mutes ---
export async function isGroupMuted(userId: string, groupId: string): Promise<boolean> {
  const sb = supabaseAdmin();
  const { data } = await sb
    .from('group_notification_mutes')
    .select('user_id')
    .eq('user_id', userId)
    .eq('group_id', groupId)
    .maybeSingle();
  return !!data;
}

export async function setGroupMute(userId: string, groupId: string, muted: boolean): Promise<void> {
  const sb = supabaseAdmin();
  if (muted) {
    await sb.from('group_notification_mutes').upsert({ user_id: userId, group_id: groupId }, { onConflict: 'user_id,group_id' });
  } else {
    await sb.from('group_notification_mutes').delete().eq('user_id', userId).eq('group_id', groupId);
  }
}

/** Approve a pending expense (admin+). */
export async function approveExpense(groupId: string, expenseId: string): Promise<ApiExpense | null> {
  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from('expenses')
    .update({ status: 'approved' })
    .eq('id', expenseId)
    .eq('group_id', groupId)
    .eq('status', 'pending')
    .select('*')
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const api = expenseToApi(data as DbExpense);
  void addActivity(groupId, '', 'expense.approved', api.description);
  return api;
}

// --- share links ---
export async function createShareLink(groupId: string, expiresDays: number): Promise<{ token: string; expiresAt: string }> {
  const sb = supabaseAdmin();
  const token = crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '').slice(0, 8);
  const expiresAt = new Date(Date.now() + expiresDays * 24 * 3600 * 1000).toISOString();
  const { error } = await sb.from('groups').update({ share_token: token, share_expires_at: expiresAt }).eq('id', groupId);
  if (error) throw error;
  return { token, expiresAt };
}

export async function revokeShareLink(groupId: string): Promise<void> {
  const sb = supabaseAdmin();
  await sb.from('groups').update({ share_token: null, share_expires_at: null }).eq('id', groupId);
}

export async function getGroupByShareToken(token: string): Promise<ApiGroup | null> {
  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from('groups')
    .select('*')
    .eq('share_token', token)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  if (data.share_expires_at && new Date(data.share_expires_at) < new Date()) return null;
  return getGroup(data.id);
}

// --- webhooks ---
export async function getWebhookUrl(userId: string): Promise<string | null> {
  const sb = supabaseAdmin();
  const { data } = await sb.from('profiles').select('webhook_url').eq('id', userId).maybeSingle();
  return data?.webhook_url ?? null;
}

export async function setWebhookUrl(userId: string, url: string | null): Promise<void> {
  const sb = supabaseAdmin();
  const { error } = await sb.from('profiles').upsert({ id: userId, webhook_url: url }, { onConflict: 'id' });
  if (error) throw error;
}

// --- cross-group "you owe / owed to you" for a user (all owned/claimed groups) ---
export async function getUserNetAcrossGroups(userId: string, email?: string | null): Promise<{ owe: number; owed: number; currency: string }> {
  const sb = supabaseAdmin();
  const { data: groups } = await sb.from('groups').select('id, base_currency, owner_id').eq('owner_id', userId);
  const ids = (groups ?? []).map((g) => g.id);
  if (ids.length === 0) return { owe: 0, owed: 0, currency: 'USD' };
  const base = (groups ?? [])[0]?.base_currency || 'USD';
  let owe = 0, owed = 0;
  for (const gid of ids) {
    const g = await getGroup(gid).catch(() => null);
    if (!g) continue;
    // find this user's member row by email
    let mail = email ?? null;
    if (!mail) {
      const { data: au } = await sb.auth.admin.getUserById(userId).catch(() => ({ data: null }));
      mail = au?.user?.email ?? null;
    }
    const me = g.members.find((m) => m.email && mail && m.email.toLowerCase() === mail.toLowerCase()) ?? null;
    if (!me) continue;
    const b = g.baseCurrency as never;
    const net: Record<string, number> = {};
    for (const m of g.members) net[m.id] = 0;
    const memberIds = g.members.map((m) => m.id);
    for (const e of g.expenses) {
      if (!isCounted(e)) continue; // pending approval
      const amount = expenseInBase(e as never, b);
      const shares = expenseSharesAbsolute(e as never, memberIds); // expense currency
      for (const [pid, v] of Object.entries(shares)) {
        const vb = expenseInBase({ amount: v, currency: e.currency as never, fxRate: e.fxRate as never }, b);
        if (net[pid] !== undefined) net[pid] -= vb;
      }
      void amount;
      const payers = expensePayersAbsolute(e as never);
      for (const [pid, v] of Object.entries(payers)) {
        const pv = expenseInBase({ amount: v, currency: e.currency as never, fxRate: e.fxRate as never }, b);
        if (net[pid] !== undefined) net[pid] += pv;
      }
    }
    for (const st of g.settlements ?? []) {
      const amt = convertAmount(st.amount, st.currency as never, b);
      if (net[st.from] !== undefined) net[st.from] += amt;
      if (net[st.to] !== undefined) net[st.to] -= amt;
    }
    const v = net[me.id] ?? 0;
    if (v < 0) owe += -v; else owed += v;
  }
  return { owe, owed, currency: base };
}

// --- recurring edit ---
export async function updateRecurring(
  groupId: string,
  recurringId: string,
  updates: { description?: string; amount?: number; frequency?: string; nextDue?: string; paused?: boolean }
): Promise<void> {
  const sb = supabaseAdmin();
  const patch: Record<string, unknown> = {};
  if (updates.description !== undefined) patch.description = updates.description;
  if (updates.amount !== undefined) patch.amount = updates.amount;
  if (updates.frequency !== undefined) patch.frequency = updates.frequency;
  if (updates.nextDue !== undefined) patch.next_due = updates.nextDue;
  if (updates.paused !== undefined) patch.paused = updates.paused;
  const { error } = await sb.from('recurring_expenses').update(patch).eq('id', recurringId).eq('group_id', groupId);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// v4: money requests, cron sweep, account export/import, wrapped
// ---------------------------------------------------------------------------

export async function createMoneyRequest(
  groupId: string,
  input: { from: string; to: string; amount: number; currency: string; note?: string }
): Promise<ApiMoneyRequest> {
  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from('money_requests')
    .insert({
      group_id: groupId,
      from_member: input.from,
      to_member: input.to,
      amount: input.amount,
      currency: input.currency,
      note: input.note ?? '',
    })
    .select('*')
    .single();
  if (error) throw error;
  const api = moneyRequestToApi(data as DbMoneyRequest);
  void addActivity(groupId, '', 'request.created', `${input.amount} ${input.currency}`);
  return api;
}

export async function resolveMoneyRequest(
  groupId: string,
  requestId: string,
  status: 'approved' | 'declined' | 'paid',
  settlementId?: string | null
): Promise<ApiMoneyRequest | null> {
  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from('money_requests')
    .update({ status, settlement_id: settlementId ?? null, resolved_at: new Date().toISOString() })
    .eq('id', requestId)
    .eq('group_id', groupId)
    .eq('status', 'pending')
    .select('*')
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const api = moneyRequestToApi(data as DbMoneyRequest);
  void addActivity(groupId, '', `request.${status}`, `${api.amount} ${api.currency}`);
  return api;
}

export async function getMoneyRequest(groupId: string, requestId: string): Promise<ApiMoneyRequest | null> {
  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from('money_requests')
    .select('*')
    .eq('id', requestId)
    .eq('group_id', groupId)
    .maybeSingle();
  if (error) throw error;
  return data ? moneyRequestToApi(data as DbMoneyRequest) : null;
}

/** Cron: materialize due recurring expenses for every group (not just on read). */
export async function materializeAllDueRecurring(): Promise<{ groups: number; created: number }> {
  const sb = supabaseAdmin();
  const now = new Date().toISOString();
  const { data: due, error } = await sb
    .from('recurring_expenses')
    .select('group_id')
    .lte('next_due', now)
    .eq('paused', false);
  if (error) throw error;
  const groupIds = [...new Set((due ?? []).map((r) => r.group_id))];
  let created = 0;
  for (const gid of groupIds) {
    try { created += await materializeRecurring(gid); } catch { /* keep sweeping */ }
  }
  return { groups: groupIds.length, created };
}

// --- account export / import -------------------------------------------------

/** All groups a user owns or is a claimed member of, fully hydrated. */
export async function exportUserGroups(userId: string): Promise<ApiGroup[]> {
  const sb = supabaseAdmin();
  const { data: owned } = await sb.from('groups').select('id').eq('owner_id', userId);
  const { data: claimed } = await sb.from('members').select('group_id').eq('claimed_by', userId);
  const ids = [...new Set([...(owned ?? []).map((g) => g.id), ...(claimed ?? []).map((m) => m.group_id)])];
  const out: ApiGroup[] = [];
  for (const id of ids) {
    const g = await getGroup(id).catch(() => null);
    if (!g) continue;
    // include per-expense comments in the backup
    const expenseIds = g.expenses.map((e) => e.id);
    if (expenseIds.length) {
      const { data: cmts } = await sb.from('expense_comments').select('expense_id, author, text, created_at').in('expense_id', expenseIds).order('created_at', { ascending: true });
      const byExpense = new Map<string, { author: string; text: string; createdAt: string }[]>();
      for (const c of cmts ?? []) {
        const arr = byExpense.get(c.expense_id) ?? [];
        arr.push({ author: c.author, text: c.text, createdAt: c.created_at });
        byExpense.set(c.expense_id, arr);
      }
      g.expenses = g.expenses.map((e) => ({ ...e, comments: byExpense.get(e.id) })) as ApiGroup['expenses'];
    }
    out.push(g);
  }
  return out;
}

/** Restore a backup: recreate groups (fresh ids) owned by the user, remapping
 *  member ids by email so expenses/settlements/requests stay consistent. */
export async function importUserGroups(
  userId: string,
  groups: unknown
): Promise<{ importedGroups: number; importedExpenses: number; skipped: number }> {
  if (!Array.isArray(groups)) throw new Error('Invalid backup: expected { groups: [...] }');
  if (groups.length > 50) throw new Error('Too many groups in backup (max 50)');
  let importedGroups = 0;
  let importedExpenses = 0;
  let skipped = 0;
  for (const raw of groups) {
    const g = raw as Partial<ApiGroup>;
    if (!g || typeof g.name !== 'string' || !g.name.trim()) { skipped++; continue; }
    const members = Array.isArray(g.members) ? g.members : [];
    const expenses = Array.isArray(g.expenses) ? g.expenses : [];
    if (expenses.length > 5000) { skipped++; continue; }
    try {
      const created = await createGroup({
        name: g.name.slice(0, 120),
        description: typeof g.description === 'string' ? g.description : '',
        baseCurrency: typeof g.baseCurrency === 'string' ? g.baseCurrency : 'USD',
        icon: typeof g.icon === 'string' ? g.icon : 'other',
        ownerId: userId,
        members: members.slice(0, 100).map((m) => ({
          name: String(m.name ?? 'Member').slice(0, 80),
          email: String(m.email ?? '').slice(0, 200),
          preferredCurrency: (m.preferredCurrency as string) || 'USD',
          role: 'member' as MemberRole,
          paymentHandle: typeof m.paymentHandle === 'string' ? m.paymentHandle : null,
        })),
      });
      // old member id → new member id (match by email, fallback by index)
      const idMap = new Map<string, string>();
      members.forEach((m, i) => {
        const byEmail = created.members.find((nm) => nm.email && m.email && nm.email.toLowerCase() === m.email.toLowerCase());
        const target = byEmail ?? created.members[i];
        if (target && m.id) idMap.set(String(m.id), target.id);
      });
      const remap = (id: string) => idMap.get(id) ?? id;
      for (const e of expenses as Partial<ApiExpense>[]) {
        if (!e || typeof e.amount !== 'number' || !e.amount) { skipped++; continue; }
        const participants = Array.isArray(e.participants) ? e.participants.map(remap) : created.members.map((m) => m.id);
        await addExpense(created._id, {
          description: String(e.description ?? 'Expense').slice(0, 300),
          amount: Number(e.amount),
          currency: (e.currency as string) || created.baseCurrency,
          paidBy: e.paidBy ? remap(String(e.paidBy)) : (created.members[0]?.id ?? ''),
          category: String(e.category ?? 'Other'),
          splitMethod: e.splitMethod === 'custom' || e.splitMethod === 'shares' ? e.splitMethod : 'equal',
          customSplit: e.customSplit ? Object.fromEntries(Object.entries(e.customSplit).map(([k, v]) => [remap(k), Number(v) || 0])) : undefined,
          splitShares: e.splitShares ? Object.fromEntries(Object.entries(e.splitShares).map(([k, v]) => [remap(k), Number(v) || 1])) : undefined,
          payers: e.payers ? Object.fromEntries(Object.entries(e.payers).map(([k, v]) => [remap(k), Number(v) || 0])) : null,
          fxRate: typeof e.fxRate === 'number' ? e.fxRate : null,
          excludePayer: !!e.excludePayer,
          receiptUrl: typeof e.receiptUrl === 'string' ? e.receiptUrl : null,
          date: typeof e.date === 'string' ? e.date : new Date().toISOString(),
          participants,
        });
        importedExpenses++;
      }
      for (const st of (Array.isArray(g.settlements) ? g.settlements : []) as Partial<ApiSettlement>[]) {
        if (!st || typeof st.amount !== 'number' || !st.from || !st.to) continue;
        await addSettlement(created._id, {
          from: remap(String(st.from)),
          to: remap(String(st.to)),
          amount: Number(st.amount),
          currency: (st.currency as string) || created.baseCurrency,
          note: typeof st.note === 'string' ? st.note : '',
        });
      }
      for (const p of (Array.isArray(g.pots) ? g.pots : []) as (Partial<ApiPot> & { contributions?: Partial<ApiPotContribution>[] })[]) {
        if (!p || typeof p.targetAmount !== 'number' || p.targetAmount <= 0) continue;
        const pot = await createPot(created._id, {
          name: String(p.name ?? 'Pot').slice(0, 80),
          targetAmount: Number(p.targetAmount),
          currency: (p.currency as string) || created.baseCurrency,
          createdBy: p.createdBy ? remap(String(p.createdBy)) : null,
        });
        for (const c of p.contributions ?? []) {
          if (!c || typeof c.amount !== 'number' || !c.memberId) continue;
          await addPotContribution(created._id, pot.id, {
            memberId: remap(String(c.memberId)),
            amount: Number(c.amount),
            note: typeof c.note === 'string' ? c.note : '',
          });
        }
      }
      for (const r of (Array.isArray(g.recurring) ? g.recurring : []) as Partial<ApiRecurring>[]) {
        if (!r || typeof r.amount !== 'number' || !r.frequency) continue;
        await addRecurring(created._id, {
          description: String(r.description ?? 'Recurring').slice(0, 300),
          amount: Number(r.amount),
          currency: (r.currency as string) || created.baseCurrency,
          paidBy: r.paidBy ? remap(String(r.paidBy)) : (created.members[0]?.id ?? ''),
          category: String(r.category ?? 'Other'),
          participants: Array.isArray(r.participants) ? r.participants.map(remap) : created.members.map((m) => m.id),
          splitMethod: r.splitMethod === 'custom' || r.splitMethod === 'shares' ? r.splitMethod : 'equal',
          customSplit: r.customSplit ? Object.fromEntries(Object.entries(r.customSplit).map(([k, v]) => [remap(k), Number(v) || 0])) : undefined,
          splitShares: r.splitShares ? Object.fromEntries(Object.entries(r.splitShares).map(([k, v]) => [remap(k), Number(v) || 1])) : undefined,
          frequency: (['daily', 'weekly', 'monthly', 'yearly'].includes(String(r.frequency)) ? r.frequency : 'monthly') as ApiRecurringFrequency,
          nextDue: typeof r.nextDue === 'string' ? r.nextDue : new Date().toISOString(),
        });
      }
      importedGroups++;
    } catch {
      skipped++;
    }
  }
  return { importedGroups, importedExpenses, skipped };
}

// --- wrapped (yearly recap) ----------------------------------------------------

export interface WrappedData {
  year: number;
  groupCount: number;
  expenseCount: number;
  settlementCount: number;
  totalsByCurrency: Record<string, number>;
  topCategories: { category: string; total: number; count: number }[];
  topTags: { tag: string; total: number; count: number }[];
  biggestExpense: { description: string; amount: number; currency: string; group: string; date: string } | null;
  topGroup: { name: string; total: number; currency: string } | null;
  busiestMonth: { month: string; total: number } | null;
  perGroup: { name: string; total: number; currency: string; count: number }[];
}

export async function getWrapped(userId: string, year: number): Promise<WrappedData> {
  const groups = await exportUserGroups(userId);
  const totalsByCurrency: Record<string, number> = {};
  const catMap = new Map<string, { total: number; count: number; cur: string }>();
  const tagMap = new Map<string, { total: number; count: number }>();
  const monthMap = new Map<string, { total: number; cur: string }>();
  const perGroup: { name: string; total: number; currency: string; count: number }[] = [];
  let expenseCount = 0;
  let settlementCount = 0;
  let biggest: WrappedData['biggestExpense'] = null;
  let biggestUsd = -1;
  for (const g of groups) {
    let gTotal = 0;
    let gCount = 0;
    for (const e of g.expenses) {
      const d = new Date(e.date);
      if (isNaN(d.getTime()) || d.getUTCFullYear() !== year) continue;
      expenseCount++;
      gCount++;
      const v = expenseInBase(e as never, g.baseCurrency as never);
      gTotal += v;
      totalsByCurrency[g.baseCurrency] = (totalsByCurrency[g.baseCurrency] ?? 0) + v;
      const c = catMap.get(e.category) ?? { total: 0, count: 0, cur: g.baseCurrency };
      c.total += v; c.count += 1;
      catMap.set(e.category, c);
      for (const t of (e.tags ?? [])) {
        const tg = tagMap.get(t) ?? { total: 0, count: 0 };
        tg.total += v; tg.count += 1;
        tagMap.set(t, tg);
      }
      const m = d.toISOString().slice(0, 7);
      const mm = monthMap.get(m) ?? { total: 0, cur: g.baseCurrency };
      mm.total += v;
      monthMap.set(m, mm);
      let usd = v;
      try { usd = convertAmount(v, g.baseCurrency as never, 'USD' as never); } catch { /* keep v */ }
      if (usd > biggestUsd) {
        biggestUsd = usd;
        biggest = { description: e.description, amount: Math.round(v * 100) / 100, currency: g.baseCurrency, group: g.name, date: e.date };
      }
    }
    settlementCount += g.settlements.length;
    perGroup.push({ name: g.name, total: Math.round(gTotal * 100) / 100, currency: g.baseCurrency, count: gCount });
  }
  const topCategories = [...catMap.entries()]
    .map(([category, v]) => ({ category, total: Math.round(v.total * 100) / 100, count: v.count }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 6);
  perGroup.sort((a, b) => b.total - a.total);
  const topGroup = perGroup[0] ? { name: perGroup[0].name, total: perGroup[0].total, currency: perGroup[0].currency } : null;
  let busiestMonth: WrappedData['busiestMonth'] = null;
  for (const [m, v] of monthMap) {
    if (!busiestMonth || v.total > busiestMonth.total) {
      busiestMonth = { month: new Date(m + '-02T00:00:00Z').toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' }), total: Math.round(v.total * 100) / 100 };
    }
  }
  return {
    year,
    groupCount: groups.length,
    expenseCount,
    settlementCount,
    totalsByCurrency: Object.fromEntries(Object.entries(totalsByCurrency).map(([k, v]) => [k, Math.round(v * 100) / 100])),
    topCategories,
    topTags: [...tagMap.entries()].map(([tag, v]) => ({ tag, total: Math.round(v.total * 100) / 100, count: v.count })).sort((a, b) => b.total - a.total).slice(0, 8),
    biggestExpense: biggest,
    topGroup,
    busiestMonth,
    perGroup: perGroup.slice(0, 8),
  };
}

// ---------------------------------------------------------------------------
// v5: savings pots, inbound email, mentions, account deletion
// ---------------------------------------------------------------------------

export async function createPot(
  groupId: string,
  input: { name: string; targetAmount: number; currency: string; createdBy?: string | null }
): Promise<ApiPot> {
  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from('pots')
    .insert({
      group_id: groupId,
      name: input.name.slice(0, 80),
      target_amount: input.targetAmount,
      currency: input.currency,
      created_by: input.createdBy ?? null,
    })
    .select('*')
    .single();
  if (error) throw error;
  void addActivity(groupId, '', 'pot.created', `${input.name} · target ${input.targetAmount} ${input.currency}`);
  return { ...buildPots([data as DbPot], [])[0], total: 0, contributions: [] };
}

export async function deletePot(groupId: string, potId: string): Promise<boolean> {
  const sb = supabaseAdmin();
  const { error, count } = await sb.from('pots').delete({ count: 'exact' }).eq('id', potId).eq('group_id', groupId);
  if (error) throw error;
  return (count ?? 0) > 0;
}

export async function addPotContribution(
  groupId: string,
  potId: string,
  input: { memberId: string; amount: number; note?: string }
): Promise<ApiPotContribution> {
  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from('pot_contributions')
    .insert({ pot_id: potId, member_id: input.memberId, amount: input.amount, note: input.note ?? '' })
    .select('*')
    .single();
  if (error) throw error;
  void addActivity(groupId, '', 'pot.contributed', `${input.amount} → pot`);
  return {
    id: data.id, memberId: data.member_id, amount: Number(data.amount),
    note: data.note ?? '', createdAt: data.created_at,
  };
}

export async function deletePotContribution(groupId: string, contributionId: string): Promise<boolean> {
  const sb = supabaseAdmin();
  // only allow deleting contributions of pots in this group
  const { data: row } = await sb
    .from('pot_contributions')
    .select('pot_id, pots!inner(group_id)')
    .eq('id', contributionId)
    .maybeSingle();
  if (!row || (row as { pots?: { group_id?: string } }).pots?.group_id !== groupId) return false;
  const { error, count } = await sb.from('pot_contributions').delete({ count: 'exact' }).eq('id', contributionId);
  if (error) throw error;
  return (count ?? 0) > 0;
}

/** Resolve a group's inbound email address → group id. */
export async function getGroupByInboundEmail(email: string): Promise<ApiGroup | null> {
  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from('groups')
    .select('id')
    .ilike('inbound_email', email.trim().toLowerCase())
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return getGroup(data.id);
}

export async function ensureInboundEmail(groupId: string): Promise<string> {
  const sb = supabaseAdmin();
  const { data: g } = await sb.from('groups').select('id, inbound_email').eq('id', groupId).maybeSingle();
  if (!g) throw new Error('Group not found');
  if (g.inbound_email) return g.inbound_email;
  const addr = `g${String(g.id).replace(/-/g, '').slice(0, 12)}@in.xsplitter.app`;
  await sb.from('groups').update({ inbound_email: addr }).eq('id', groupId);
  return addr;
}

/** Map @mentions in a comment text to auth user ids (via member name → claimed_by). */
export async function mentionUserIds(groupId: string, text: string): Promise<{ userId: string; name: string }[]> {
  const tokens = [...new Set([...text.matchAll(/@([\p{L}][\p{L}\p{N}'.-]{1,30})/gu)].map((m) => m[1].toLowerCase()))];
  if (tokens.length === 0) return [];
  const sb = supabaseAdmin();
  const { data: members } = await sb
    .from('members')
    .select('name, claimed_by')
    .eq('group_id', groupId)
    .not('claimed_by', 'is', null);
  const out: { userId: string; name: string }[] = [];
  for (const m of members ?? []) {
    const name = (m.name ?? '').toLowerCase();
    if (m.claimed_by && tokens.some((t) => name.includes(t) || t.includes(name))) {
      out.push({ userId: m.claimed_by, name: m.name });
    }
  }
  return out;
}

/** GDPR-style account deletion: removes everything the user owns or is tied to. */
export async function deleteUserData(userId: string, email?: string | null): Promise<{ groups: number }> {
  const sb = supabaseAdmin();
  // groups owned by the user (cascades members/expenses/settlements/recurring/requests/pots/comments/activity)
  const { count: groupCount } = await sb.from('groups').delete({ count: 'exact' }).eq('owner_id', userId);
  // unclaim memberships in other people's groups
  await sb.from('members').update({ claimed_by: null }).eq('claimed_by', userId);
  // groups where the user is a member by email in owned groups are already gone;
  // for groups owned by others, keep the member row (historical) but unlink the account
  await sb.from('notifications').delete().eq('user_id', userId);
  await sb.from('push_subscriptions').delete().eq('user_id', userId);
  await sb.from('profiles').delete().eq('id', userId);
  void email;
  return { groups: groupCount ?? 0 };
}

// --- v5: tags/pinned, polls, share-link analytics, reports, cover, settle-all --

export interface DbPoll {
  id: string;
  group_id: string;
  question: string;
  options: string[];
  created_by: string | null;
  closed: boolean;
  created_at: string;
}

export interface ApiPoll {
  id: string;
  question: string;
  options: string[];
  createdBy: string | null;
  createdAt: string;
  closed: boolean;
  votes: { optionIndex: number; count: number; voterIds: string[] }[];
  myVote: number | null;
}

export async function listPolls(groupId: string, voterKey: string | null): Promise<ApiPoll[]> {
  const sb = supabaseAdmin();
  const { data: polls, error } = await sb.from('polls').select('*').eq('group_id', groupId).order('created_at', { ascending: false });
  if (error) throw error;
  const ids = (polls ?? []).map((p) => p.id);
  const { data: votes, error: vErr } = ids.length
    ? await sb.from('poll_votes').select('poll_id, member_id, option_index').in('poll_id', ids)
    : { data: [] as { poll_id: string; member_id: string; option_index: number }[], error: null };
  if (vErr) throw vErr;
  return (polls ?? []).map((p: DbPoll) => {
    const pv = (votes ?? []).filter((v) => v.poll_id === p.id);
    const byOpt = new Map<number, string[]>();
    for (const v of pv) {
      const arr = byOpt.get(v.option_index) ?? [];
      arr.push(v.member_id);
      byOpt.set(v.option_index, arr);
    }
    return {
      id: p.id,
      question: p.question,
      options: p.options,
      createdBy: p.created_by,
      createdAt: p.created_at,
      closed: p.closed ?? false,
      votes: p.options.map((_, i) => ({ optionIndex: i, count: (byOpt.get(i) ?? []).length, voterIds: byOpt.get(i) ?? [] })),
      myVote: voterKey ? (pv.find((v) => v.member_id === voterKey)?.option_index ?? null) : null,
    };
  });
}

export async function createPoll(groupId: string, question: string, options: string[], createdBy: string | null): Promise<ApiPoll> {
  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from('polls')
    .insert({ group_id: groupId, question: question.slice(0, 200), options: options.map((o) => o.slice(0, 80)).filter(Boolean), created_by: createdBy })
    .select('*')
    .single();
  if (error) throw error;
  const p = data as DbPoll;
  return { id: p.id, question: p.question, options: p.options, createdBy: p.created_by, createdAt: p.created_at, closed: p.closed, votes: p.options.map((_, i) => ({ optionIndex: i, count: 0, voterIds: [] })), myVote: null };
}

export async function votePoll(groupId: string, pollId: string, voterKey: string, optionIndex: number): Promise<ApiPoll[]> {
  const sb = supabaseAdmin();
  const { data: poll } = await sb.from('polls').select('*').eq('id', pollId).eq('group_id', groupId).maybeSingle();
  if (!poll) throw new Error('Poll not found');
  if (poll.closed) throw new Error('Poll is closed');
  if (optionIndex < 0 || optionIndex >= (poll.options as string[]).length) throw new Error('Invalid option');
  const { error } = await sb
    .from('poll_votes')
    .upsert({ poll_id: pollId, member_id: voterKey, option_index: optionIndex }, { onConflict: 'poll_id,member_id' });
  if (error) throw error;
  return listPolls(groupId, voterKey);
}

export async function closePoll(groupId: string, pollId: string): Promise<boolean> {
  const sb = supabaseAdmin();
  const { error } = await sb.from('polls').update({ closed: true }).eq('id', pollId).eq('group_id', groupId);
  if (error) throw error;
  return true;
}

export async function deletePoll(groupId: string, pollId: string): Promise<boolean> {
  const sb = supabaseAdmin();
  const { error } = await sb.from('polls').delete().eq('id', pollId).eq('group_id', groupId);
  if (error) throw error;
  return true;
}

// ---- share-link analytics + abuse reports ----

export async function recordShareView(groupId: string, token: string, userAgent?: string | null): Promise<void> {
  const sb = supabaseAdmin();
  await sb.from('share_views').insert({ group_id: groupId, share_token: token, user_agent: (userAgent ?? '').slice(0, 300) });
}

export async function getShareStats(groupId: string): Promise<{ views: number; lastViewedAt: string | null }> {
  const sb = supabaseAdmin();
  const { count } = await sb.from('share_views').select('id', { count: 'exact', head: true }).eq('group_id', groupId);
  const { data: last } = await sb.from('share_views').select('viewed_at').eq('group_id', groupId).order('viewed_at', { ascending: false }).limit(1).maybeSingle();
  return { views: count ?? 0, lastViewedAt: last?.viewed_at ?? null };
}

export interface ApiReport {
  id: string;
  shareToken: string | null;
  groupId: string | null;
  groupName: string | null;
  reason: string;
  details: string | null;
  reporterEmail: string | null;
  status: 'open' | 'reviewed' | 'dismissed';
  createdAt: string;
  resolvedAt: string | null;
}

export async function createReport(input: { shareToken?: string | null; groupId?: string | null; reason: string; details?: string; reporterEmail?: string | null }): Promise<ApiReport> {
  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from('reports')
    .insert({
      share_token: input.shareToken ?? null,
      group_id: input.groupId ?? null,
      reason: input.reason.slice(0, 120),
      details: (input.details ?? '').slice(0, 2000),
      reporter_email: input.reporterEmail ?? null,
    })
    .select('*')
    .single();
  if (error) throw error;
  return { id: data.id, shareToken: data.share_token, groupId: data.group_id, groupName: null, reason: data.reason, details: data.details, reporterEmail: data.reporter_email, status: data.status, createdAt: data.created_at, resolvedAt: data.resolved_at ?? null };
}

export async function listReports(status?: string): Promise<ApiReport[]> {
  const sb = supabaseAdmin();
  let q = sb.from('reports').select('*').order('created_at', { ascending: false }).limit(200);
  if (status) q = q.eq('status', status);
  const { data, error } = await q;
  if (error) throw error;
  const groupIds = [...new Set((data ?? []).map((r) => r.group_id).filter(Boolean))] as string[];
  const { data: groups } = groupIds.length
    ? await sb.from('groups').select('id, name').in('id', groupIds)
    : { data: [] as { id: string; name: string }[] };
  const nameOf = new Map((groups ?? []).map((g) => [g.id, g.name]));
  return (data ?? []).map((r) => ({
    id: r.id, shareToken: r.share_token, groupId: r.group_id, groupName: r.group_id ? nameOf.get(r.group_id) ?? null : null,
    reason: r.reason, details: r.details, reporterEmail: r.reporter_email, status: r.status, createdAt: r.created_at, resolvedAt: r.resolved_at ?? null,
  }));
}

export async function resolveReport(reportId: string, status: 'reviewed' | 'dismissed'): Promise<boolean> {
  const sb = supabaseAdmin();
  const { error } = await sb.from('reports').update({ status, resolved_at: new Date().toISOString() }).eq('id', reportId);
  if (error) throw error;
  return true;
}

// ---- group cover ----

export async function setGroupCover(groupId: string, url: string | null): Promise<void> {
  const sb = supabaseAdmin();
  const { error } = await sb.from('groups').update({ cover_url: url }).eq('id', groupId);
  if (error) throw error;
}

// ---- settle-all + cross-group settle ----

/** Net balance per member (base currency), counting only approved expenses and settlements. */
export function netBalancesOfGroup(g: ApiGroup): Record<string, number> {
  const base = g.baseCurrency as never;
  const net: Record<string, number> = {};
  for (const m of g.members) net[m.id] = 0;
  const memberIds = g.members.map((m) => m.id);
  for (const e of g.expenses) {
    if (!isCounted(e as never)) continue;
    const shares = expenseSharesAbsolute(e as never, memberIds);
    for (const [pid, v] of Object.entries(shares)) {
      const vb = expenseInBase({ amount: v, currency: e.currency as never, fxRate: e.fxRate as never } as never, base);
      if (net[pid] !== undefined) net[pid] -= vb;
    }
    for (const [pid, v] of Object.entries(expensePayersAbsolute(e as never))) {
      const vb = expenseInBase({ amount: v, currency: e.currency as never, fxRate: e.fxRate as never } as never, base);
      if (net[pid] !== undefined) net[pid] += vb;
    }
  }
  for (const st of g.settlements ?? []) {
    const amt = expenseInBase({ amount: Number(st.amount), currency: st.currency as never } as never, base);
    if (net[st.from] !== undefined) net[st.from] += amt;
    if (net[st.to] !== undefined) net[st.to] -= amt;
  }
  return net;
}

/** Greedy minimal transfer set. Returns [{from, to, amount}] in base currency. */
export function planSettlements(net: Record<string, number>): { from: string; to: string; amount: number }[] {
  const debtors = Object.entries(net).filter(([, v]) => v < -0.005).map(([id, v]) => ({ id, amount: -v })).sort((a, b) => b.amount - a.amount);
  const creditors = Object.entries(net).filter(([, v]) => v > 0.005).map(([id, v]) => ({ id, amount: v })).sort((a, b) => b.amount - a.amount);
  const out: { from: string; to: string; amount: number }[] = [];
  let i = 0, j = 0;
  while (i < debtors.length && j < creditors.length) {
    const pay = Math.min(debtors[i].amount, creditors[j].amount);
    out.push({ from: debtors[i].id, to: creditors[j].id, amount: Math.round(pay * 100) / 100 });
    debtors[i].amount -= pay;
    creditors[j].amount -= pay;
    if (debtors[i].amount < 0.005) i++;
    if (creditors[j].amount < 0.005) j++;
  }
  return out;
}

/** Record one settlement per outstanding transfer — clears every debt in the group. */
export async function settleAllGroup(groupId: string): Promise<ApiSettlement[]> {
  const g = await getGroup(groupId);
  if (!g) throw new Error('Group not found');
  const net = netBalancesOfGroup(g);
  const plan = planSettlements(net);
  const created: ApiSettlement[] = [];
  for (const p of plan) {
    created.push(await addSettlement(groupId, {
      from: p.from, to: p.to, amount: p.amount, currency: g.baseCurrency, note: 'Settle all',
    }));
  }
  return created;
}

export interface CrossGroupEntry {
  counterparty: string;
  counterpartyEmail: string;
  amount: number; // >0 = they are owed (I owe them); <0 = I am owed
  currency: string;
  groups: { groupId: string; groupName: string; amount: number }[];
}

/** Net position vs each counterparty aggregated across all groups the user belongs to. */
export async function getCrossGroupNet(userId: string, email?: string | null): Promise<CrossGroupEntry[]> {
  const sb = supabaseAdmin();
  const { data: owned } = await sb.from('groups').select('id').eq('owner_id', userId);
  const { data: claimed } = await sb.from('members').select('group_id').eq('claimed_by', userId);
  const ids = [...new Set([...(owned ?? []).map((g) => g.id), ...(claimed ?? []).map((m) => m.group_id)])];
  let mail = email ?? null;
  if (!mail) {
    try {
      const { data: au } = await sb.from('profiles').select('email').eq('id', userId).maybeSingle();
      mail = (au as { email?: string } | null)?.email ?? null;
    } catch { mail = null; }
  }
  const byCounterparty = new Map<string, CrossGroupEntry>();
  for (const gid of ids) {
    const g = await getGroup(gid).catch(() => null);
    if (!g || !mail) continue;
    const me = g.members.find((m) => m.email && m.email.toLowerCase() === mail.toLowerCase());
    if (!me) continue;
    const net = netBalancesOfGroup(g);
    for (const m of g.members) {
      if (m.id === me.id) continue;
      const v = net[m.id] ?? 0; // what m is owed by the group incl. me
      if (Math.abs(v) < 0.005) continue;
      // my share of that: my net vs them = -(their net) only if 2-person; general: my net is net[me]
      void v;
    }
    // pairwise approximation: my debt to m = max(0, -(net[me]) distributed)... use direct: myNet = net[me]; attribute per counterparty via plan
    const plan = planSettlements(net);
    for (const p of plan) {
      const fromMe = p.from === me.id;
      const toMe = p.to === me.id;
      if (!fromMe && !toMe) continue;
      const cp = g.members.find((m) => m.id === (fromMe ? p.to : p.from));
      if (!cp) continue;
      const key = (cp.email || cp.id).toLowerCase();
      const cur = byCounterparty.get(key) ?? {
        counterparty: cp.name, counterpartyEmail: cp.email ?? '', amount: 0,
        currency: (cp.preferredCurrency as string) || g.baseCurrency, groups: [],
      };
      // signed: positive = I owe them
      const signed = fromMe ? p.amount : -p.amount;
      const inCp = convertAmount(signed, g.baseCurrency as never, cur.currency as never);
      cur.amount += inCp;
      cur.groups.push({ groupId: g._id, groupName: g.name, amount: Math.round(inCp * 100) / 100 });
      byCounterparty.set(key, cur);
    }
  }
  return [...byCounterparty.values()].filter((e) => Math.abs(e.amount) >= 0.005)
    .sort((a, b) => b.amount - a.amount);
}

/** Record settle-all in every group where the user owes someone (cross-group settle). */
export async function settleCrossGroup(userId: string, email?: string | null): Promise<{ groupId: string; count: number }[]> {
  const sb = supabaseAdmin();
  const { data: owned } = await sb.from('groups').select('id').eq('owner_id', userId);
  const { data: claimed } = await sb.from('members').select('group_id').eq('claimed_by', userId);
  const ids = [...new Set([...(owned ?? []).map((g) => g.id), ...(claimed ?? []).map((m) => m.group_id)])];
  let mail = email ?? null;
  if (!mail) {
    try {
      const { data: au } = await sb.from('profiles').select('email').eq('id', userId).maybeSingle();
      mail = (au as { email?: string } | null)?.email ?? null;
    } catch { mail = null; }
  }
  const out: { groupId: string; count: number }[] = [];
  for (const gid of ids) {
    const g = await getGroup(gid).catch(() => null);
    if (!g || !mail) continue;
    const me = g.members.find((m) => m.email && m.email.toLowerCase() === mail.toLowerCase());
    if (!me) continue;
    const net = netBalancesOfGroup(g);
    const plan = planSettlements(net).filter((p) => p.from === me.id);
    if (plan.length === 0) continue;
    for (const p of plan) {
      await addSettlement(gid, { from: p.from, to: p.to, amount: p.amount, currency: g.baseCurrency, note: 'Cross-group settle' });
    }
    out.push({ groupId: gid, count: plan.length });
  }
  return out;
}
