import { NextResponse } from 'next/server';
import type { User } from '@supabase/supabase-js';
import { getUserFromRequest } from '@/lib/auth';
import { getGroup, getMembership, type MemberRole } from '@/lib/db';
import { clientIp, rateLimit } from '@/lib/ratelimit';

export type AuthUser = User;

export type Action = 'expense.add' | 'expense.delete' | 'members.manage' | 'group.edit' | 'group.delete' | 'settle';

const ROLE_OK: Record<Action, readonly MemberRole[]> = {
  'expense.add': ['owner', 'admin', 'member'],
  'expense.delete': ['owner', 'admin'],
  'members.manage': ['owner', 'admin'],
  'group.edit': ['owner', 'admin'],
  'group.delete': ['owner'],
  settle: ['owner', 'admin', 'member'],
};

export function roleCan(role: MemberRole | null, action: Action): boolean {
  return !!role && ROLE_OK[action].includes(role);
}

export interface GuardOk {
  ok: true;
  user: AuthUser;
  role: MemberRole;
}
export interface GuardFail {
  ok: false;
  response: NextResponse;
}

/**
 * Auth + role guard for group-scoped mutations. Unowned (unclaimed) groups
 * treat any signed-in user as provisional admin so the share-link flow keeps
 * working until someone claims ownership. Owned groups require a membership.
 */
export async function requireRole(
  request: Request,
  groupId: string,
  action: Action
): Promise<GuardOk | GuardFail> {
  if (!rateLimit(`mut:${clientIp(request)}`, 60, 60_000)) {
    return { ok: false, response: NextResponse.json({ error: 'Too many requests — slow down' }, { status: 429 }) };
  }
  const user = await getUserFromRequest(request);
  if (!user) {
    return { ok: false, response: NextResponse.json({ error: 'Sign in required for this action' }, { status: 401 }) };
  }
  const group = await getGroup(groupId).catch(() => null);
  if (!group) {
    return { ok: false, response: NextResponse.json({ error: 'Group not found' }, { status: 404 }) };
  }
  const role: MemberRole | null = !group.ownerId ? 'admin' : await getMembership(groupId, user.id, user.email);
  if (!role || !roleCan(role, action)) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'You don’t have permission for this action in this group' }, { status: 403 }),
    };
  }
  return { ok: true, user, role };
}
