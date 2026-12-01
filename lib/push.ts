/**
 * Web Push (VAPID) sender. Standalone client (no db import) so lib/db can
 * import this without a cycle.
 */
import { setVapidDetails, sendNotification } from 'web-push';
import { createClient } from '@supabase/supabase-js';

let configured = false;
function ensure() {
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  if (!configured) {
    setVapidDetails('mailto:push@xsplitter.app', pub, priv);
    configured = true;
  }
  return true;
}

export function vapidPublicKey(): string | null {
  return process.env.VAPID_PUBLIC_KEY ?? null;
}

export interface PushTarget {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

/** Fire-and-forget push to a set of subscriptions. Never throws. */
export async function sendPush(
  targets: PushTarget[],
  payload: { title: string; body: string; url?: string }
): Promise<void> {
  if (!ensure() || targets.length === 0) return;
  const data = JSON.stringify(payload);
  await Promise.allSettled(
    targets.map((t) =>
      sendNotification({ endpoint: t.endpoint, keys: t.keys }, data).catch(async (err: unknown) => {
        // 404/410 = subscription gone → remove it
        const status = (err as { statusCode?: number })?.statusCode;
        if (status === 404 || status === 410) {
          const url = process.env.SUPABASE_URL!;
          const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
          const sb = createClient(url, key);
          await sb.from('push_subscriptions').delete().eq('endpoint', t.endpoint).then(() => {}, () => {});
        }
      })
    )
  );
}

/** Fire a user's outgoing webhook (fire-and-forget). */
export async function fireWebhook(url: string | null, event: string, payload: Record<string, unknown>): Promise<void> {
  if (!url) return;
  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, at: new Date().toISOString(), ...payload }),
    });
  } catch { /* webhooks are best-effort */ }
}
