/** Broadcast a group event: in-app notification (db) + web push + actor webhook. */
import { notifyGroupMembers, memberUserIds, listPushSubscriptionsForUsers, getWebhookUrl } from '@/lib/db';
import { sendPush, fireWebhook } from '@/lib/push';

export async function broadcastGroupEvent(
  groupId: string,
  actorUserId: string | null,
  actorName: string,
  action: string,
  details: string,
  link: string,
  pushTitle?: string
): Promise<void> {
  try {
    await notifyGroupMembers(groupId, actorUserId, actorName, action, details, link);
  } catch { /* notifications are best-effort */ }
  try {
    const userIds = await memberUserIds(groupId);
    const targets = await listPushSubscriptionsForUsers(userIds.filter((id) => id !== actorUserId));
    if (targets.length > 0) {
      await sendPush(targets, {
        title: pushTitle ?? `${actorName} · ${action.replace(/\./g, ' ')}`,
        body: details,
        url: link,
      });
    }
  } catch { /* push is best-effort */ }
  if (actorUserId) {
    try {
      const url = await getWebhookUrl(actorUserId);
      await fireWebhook(url, action, { groupId, actor: actorName, details, link });
    } catch { /* ignore */ }
  }
}
