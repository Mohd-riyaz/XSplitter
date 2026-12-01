'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { Bell, LogOut, Shield, User as UserIcon, Users, Webhook, BellOff, Download, Upload, Sparkles, Trash2, Languages } from 'lucide-react';
import { Avatar } from '@/components/liquid/avatar';
import { shortAgo } from '@/lib/time';
import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';
import { useLocale } from '@/components/locale-provider';

type Me = { id: string; email: string; name: string; isAdmin: boolean } | null;
type Notif = {
  id: string; actor: string; action: string; details: string; link: string;
  read: boolean; createdAt: string; groupId: string | null;
};

function useClickOutside<T extends HTMLElement>(onClose: () => void) {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);
  return ref;
}

function describe(n: Notif): string {
  const who = n.actor || 'Someone';
  switch (n.action) {
    case 'expense_added': return `${who} added an expense${n.details ? ` — ${n.details}` : ''}`;
    case 'expense_deleted': return `${who} deleted an expense${n.details ? ` — ${n.details}` : ''}`;
    case 'member_added': return `${who} added ${n.details || 'a member'}`;
    case 'settlement_recorded': return `${who} recorded a payment${n.details ? ` — ${n.details}` : ''}`;
    case 'settlement_deleted': return `${who} removed a payment${n.details ? ` — ${n.details}` : ''}`;
    case 'group_archived': return `${who} archived the group`;
    case 'group_restored': return `${who} restored the group`;
    case 'claimed': return `${who} claimed ownership of the group`;
    default: return `${who} ${n.action}${n.details ? ` — ${n.details}` : ''}`;
  }
}

export function NotificationsBell({ className }: { className?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notif[]>([]);
  const [unread, setUnread] = useState(0);
  const [signedIn, setSignedIn] = useState(false);
  const ref = useClickOutside<HTMLDivElement>(() => setOpen(false));

  const load = useCallback(async () => {
    const res = await fetch('/api/notifications', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    setItems(data.notifications ?? []);
    setUnread(data.unread ?? 0);
    setSignedIn(!!data.notifications?.length || data.unread > 0 || (await fetch('/api/auth/me').then((r) => r.json())).user != null);
  }, []);

  useEffect(() => {
    void (async () => {
      const me = await fetch('/api/auth/me').then((r) => r.json()).catch(() => ({ user: null }));
      setSignedIn(!!me.user);
      if (me.user) {
        const res = await fetch('/api/notifications', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          setItems(data.notifications ?? []);
          setUnread(data.unread ?? 0);
        }
      }
    })();
    const t = setInterval(() => {
      if (signedIn) void load();
    }, 15000);
    return () => clearInterval(t);
  }, [signedIn, load]);

  if (!signedIn) return null;

  const openItem = async (n: Notif) => {
    setOpen(false);
    if (!n.read) {
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      setUnread((u) => Math.max(0, u - 1));
      fetch('/api/notifications', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: [n.id] }) }).catch(() => {});
    }
    if (n.link) router.push(n.link);
  };

  const markAll = () => {
    setItems((prev) => prev.map((x) => ({ ...x, read: true })));
    setUnread(0);
    fetch('/api/notifications', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) }).catch(() => {});
  };

  return (
    <div ref={ref} className={cn('relative', className)}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Notifications"
        className="relative flex h-9 w-9 items-center justify-center rounded-full text-foreground/70 transition-all hover:bg-foreground/[0.06] active:scale-90"
      >
        <Bell className="h-[18px] w-[18px]" />
        {unread > 0 && (
          <span className="absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="glass-strong absolute right-0 z-50 mt-2 w-[320px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-3xl shadow-ios-lg"
          >
            <div className="flex items-center justify-between border-b border-foreground/[0.07] px-4 py-3">
              <p className="text-[14px] font-bold">Notifications</p>
              {unread > 0 && (
                <button onClick={markAll} className="text-xs font-bold text-primary active:scale-95">
                  Mark all read
                </button>
              )}
            </div>
            <div className="max-h-[380px] overflow-y-auto">
              {items.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                  You&apos;re all caught up.
                </p>
              ) : (
                items.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => void openItem(n)}
                    className={cn(
                      'flex w-full items-start gap-3 border-b border-foreground/[0.05] px-4 py-3 text-left transition-colors last:border-0 hover:bg-foreground/[0.04] active:bg-foreground/[0.07]',
                      !n.read && 'bg-primary/[0.06]'
                    )}
                  >
                    <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-primary')} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-medium">{describe(n)}</span>
                      <span className="text-[11px] text-muted-foreground">{shortAgo(new Date(n.createdAt))} ago</span>
                    </span>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function AccountMenu({ className }: { className?: string }) {
  const router = useRouter();
  const t = useTranslations('account');
  const { locale, setLocale } = useLocale();
  const [me, setMe] = useState<Me>(null);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const [pushOn, setPushOn] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [webhook, setWebhook] = useState('');
  const [webhookOpen, setWebhookOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const importRef = useRef<HTMLInputElement | null>(null);
  const ref = useClickOutside<HTMLDivElement>(() => setOpen(false));

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => setMe(d.user ?? null))
      .catch(() => setMe(null))
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (!me) return;
    // current push state + webhook url
    navigator.serviceWorker?.ready.then(async (reg) => {
      const sub = await reg.pushManager.getSubscription();
      setPushOn(!!sub);
    }).catch(() => {});
    fetch('/api/profile/webhook')
      .then((r) => r.json())
      .then((d) => setWebhook(d.webhookUrl ?? ''))
      .catch(() => {});
  }, [me]);

  const togglePush = async () => {
    if (pushBusy) return;
    setPushBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      if (pushOn) {
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          await fetch('/api/push/subscribe', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ endpoint: sub.endpoint }),
          });
          await sub.unsubscribe();
        }
        setPushOn(false);
        toast.success('Push notifications off');
      } else {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') { toast.error('Notification permission denied'); return; }
        const keys = await fetch('/api/push/keys').then((r) => r.json());
        if (!keys.publicKey) { toast.error('Push not configured on server'); return; }
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keys.publicKey) as unknown as BufferSource,
        });
        await fetch('/api/push/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(sub.toJSON()),
        });
        setPushOn(true);
        toast.success('Push notifications on');
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Push setup failed');
    } finally {
      setPushBusy(false);
    }
  };

  const saveWebhook = async () => {
    const res = await fetch('/api/profile/webhook', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: webhook.trim() || null }),
    });
    if (res.ok) { toast.success(webhook.trim() ? 'Webhook saved' : 'Webhook removed'); setWebhookOpen(false); }
    else toast.error('Could not save webhook');
  };

  const exportData = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/export');
      if (res.status === 401) { toast.error('Sign in required'); return; }
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `xsplitter-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Backup downloaded');
      setOpen(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Export failed');
    } finally {
      setBusy(false);
    }
  };

  const importBackup = async (file: File) => {
    setBusy(true);
    try {
      const res = await fetch('/api/import/account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: await file.text(),
      });
      const data = await res.json();
      if (res.status === 401) { toast.error('Sign in required'); return; }
      if (!res.ok) throw new Error(data.error || 'Import failed');
      toast.success(`Restored ${data.importedGroups ?? 0} group(s) · ${data.importedExpenses ?? 0} expenses`);
      setOpen(false);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Import failed');
    } finally {
      setBusy(false);
      if (importRef.current) importRef.current.value = '';
    }
  };

  const deleteAccount = async () => {
    setDeleting(true);
    try {
      const res = await fetch('/api/account', { method: 'DELETE' });
      if (res.status === 401) { toast.error('Sign in required'); return; }
      if (!res.ok) throw new Error('Deletion failed');
      toast.success('Account and all its data deleted');
      await fetch('/api/auth/signout', { method: 'POST' });
      setOpen(false);
      router.push('/');
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not delete account');
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  const signOut = async () => {
    await fetch('/api/auth/signout', { method: 'POST' });
    setMe(null);
    setOpen(false);
    toast.success('Signed out');
    router.push('/');
    router.refresh();
  };

  if (!loaded) return <span className={cn('h-9 w-9 rounded-full bg-foreground/[0.06]', className)} />;

  if (!me) {
    return (
      <button
        onClick={() => router.push('/login?next=' + encodeURIComponent(typeof window !== 'undefined' ? window.location.pathname : '/groups'))}
        className={cn(
          'flex h-9 items-center gap-1.5 rounded-full bg-foreground/[0.08] px-3.5 text-[13px] font-bold transition-transform active:scale-95 hover:bg-foreground/[0.12]',
          className
        )}
      >
        <UserIcon className="h-4 w-4" />
        {t('signIn')}
      </button>
    );
  }

  return (
    <div ref={ref} className={cn('relative', className)}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Account"
        className="flex h-9 w-9 items-center justify-center rounded-full transition-transform active:scale-90"
      >
        <Avatar name={me.name} size={34} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="glass-strong absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-3xl shadow-ios-lg"
          >
            <div className="border-b border-foreground/[0.07] px-4 py-3">
              <p className="truncate text-[14px] font-bold">{me.name}</p>
              <p className="truncate text-xs text-muted-foreground">{me.email}</p>
            </div>
            <div className="p-1.5">
              <button
                onClick={() => { setOpen(false); router.push('/groups'); }}
                className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-[13.5px] font-semibold transition-colors hover:bg-foreground/[0.06] active:bg-foreground/[0.09]"
              >
                <Users className="h-4 w-4 text-muted-foreground" /> {t('myGroups')}
              </button>
              <button
                onClick={() => { setOpen(false); router.push('/wrapped'); }}
                className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-[13.5px] font-semibold transition-colors hover:bg-foreground/[0.06] active:bg-foreground/[0.09]"
              >
                <Sparkles className="h-4 w-4 text-muted-foreground" /> {t('wrapped')}
              </button>
              <button
                onClick={() => void exportData()}
                disabled={busy}
                className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-[13.5px] font-semibold transition-colors hover:bg-foreground/[0.06] active:bg-foreground/[0.09] disabled:opacity-60"
              >
                <Download className="h-4 w-4 text-muted-foreground" /> {t('export')}
              </button>
              <button
                onClick={() => importRef.current?.click()}
                disabled={busy}
                className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-[13.5px] font-semibold transition-colors hover:bg-foreground/[0.06] active:bg-foreground/[0.09] disabled:opacity-60"
              >
                <Upload className="h-4 w-4 text-muted-foreground" /> {t('import')}
              </button>
              <input
                ref={importRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void importBackup(f);
                }}
              />
              {me.isAdmin && (
                <button
                  onClick={() => { setOpen(false); router.push('/admin'); }}
                  className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-[13.5px] font-semibold transition-colors hover:bg-foreground/[0.06] active:bg-foreground/[0.09]"
                >
                  <Shield className="h-4 w-4 text-muted-foreground" /> {t('admin')}
                </button>
              )}
              <button
                onClick={() => void togglePush()}
                disabled={pushBusy}
                className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-[13.5px] font-semibold transition-colors hover:bg-foreground/[0.06] active:bg-foreground/[0.09] disabled:opacity-60"
              >
                {pushOn ? <Bell className="h-4 w-4 text-primary" /> : <BellOff className="h-4 w-4 text-muted-foreground" />}
                {pushOn ? t('pushOn') : t('pushOff')}
              </button>
              <button
                onClick={() => setWebhookOpen((v) => !v)}
                className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-[13.5px] font-semibold transition-colors hover:bg-foreground/[0.06] active:bg-foreground/[0.09]"
              >
                <Webhook className="h-4 w-4 text-muted-foreground" />
                {t('webhook')}{webhook ? ' · set' : ''}
              </button>
              {webhookOpen && (
                <div className="mx-2 mb-1 rounded-2xl bg-foreground/[0.04] p-2.5">
                  <input
                    value={webhook}
                    onChange={(e) => setWebhook(e.target.value)}
                    placeholder="https://…"
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none dark:bg-white/[0.06]"
                  />
                  <button
                    onClick={() => void saveWebhook()}
                    className="mt-2 w-full rounded-full bg-primary py-2 text-xs font-bold text-white active:scale-95"
                  >
                    Save webhook
                  </button>
                </div>
              )}
              <button
                onClick={() => setLocale(locale === 'en' ? 'hi' : 'en')}
                className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-[13.5px] font-semibold transition-colors hover:bg-foreground/[0.06] active:bg-foreground/[0.09]"
              >
                <Languages className="h-4 w-4 text-muted-foreground" />
                {t('language')}: {locale === 'en' ? 'English' : 'हिन्दी'}
              </button>
              {confirmDelete ? (
                <div className="mx-2 mb-1 rounded-2xl bg-red-500/10 p-2.5">
                  <p className="mb-2 text-xs font-semibold text-red-500">
                    Delete your account and ALL its groups, expenses and data? This cannot be undone.
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => void deleteAccount()}
                      disabled={deleting}
                      className="flex-1 rounded-full bg-red-500 py-2 text-xs font-bold text-white active:scale-95 disabled:opacity-60"
                    >
                      {deleting ? 'Deleting…' : 'Yes, delete everything'}
                    </button>
                    <button
                      onClick={() => setConfirmDelete(false)}
                      className="flex-1 rounded-full bg-foreground/[0.08] py-2 text-xs font-bold active:scale-95"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmDelete(true)}
                  className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-[13.5px] font-semibold text-red-500/80 transition-colors hover:bg-red-500/10 active:bg-red-500/15"
                >
                  <Trash2 className="h-4 w-4" /> {t('deleteAccount')}
                </button>
              )}
              <button
                onClick={() => void signOut()}
                className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-[13.5px] font-semibold text-red-500 transition-colors hover:bg-red-500/10 active:bg-red-500/15"
              >
                <LogOut className="h-4 w-4" /> {t('signOut')}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
