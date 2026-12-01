'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Sheet, Link2, RefreshCw, Unlink2, Loader2, CircleCheck, CircleAlert } from 'lucide-react';
import { shortAgo } from '@/lib/time';
import { cn } from '@/lib/utils';

interface LinkInfo {
  spreadsheetId: string;
  sheetName: string;
  hasTokens: boolean;
  lastSyncedAt: string | null;
  lastSyncStatus: string | null;
}

/** Google Sheets sync panel — connect Google, link a spreadsheet, push expenses. */
export function SheetsPanel({ groupId }: { groupId: string }) {
  const [loading, setLoading] = useState(true);
  const [googleConfigured, setGoogleConfigured] = useState(false);
  const [authUrl, setAuthUrl] = useState<string | null>(null);
  const [link, setLink] = useState<LinkInfo | null>(null);
  const [url, setUrl] = useState('');
  const [sheetName, setSheetName] = useState('Expenses');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/groups/${groupId}/sheets`, { cache: 'no-store' });
      if (res.status === 401) { toast.error('Sign in required'); return; }
      if (!res.ok) return;
      const d = await res.json();
      setLink(d.link ?? null);
      setGoogleConfigured(Boolean(d.googleConfigured));
      setAuthUrl(d.authUrl ?? null);
    } catch { /* silent */ } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => { void Promise.resolve().then(() => load()); }, [load]);

  const saveLink = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/groups/${groupId}/sheets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, sheetName }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Could not link the sheet');
      toast.success('Sheet linked');
      setUrl('');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not link the sheet');
    } finally {
      setBusy(false);
    }
  };

  const syncNow = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/groups/${groupId}/sheets/sync`, { method: 'POST' });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Sync failed');
      toast.success(`Synced ${d.rows} expenses to Google Sheets`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Sync failed');
    } finally {
      setBusy(false);
    }
  };

  const unlink = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/groups/${groupId}/sheets`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Could not unlink');
      toast.success('Sheet unlinked');
      setLink(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not unlink');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-4 pt-2">
      {!googleConfigured && (
        <p className="rounded-2xl bg-amber-500/10 px-4 py-3 text-[13px] font-semibold text-amber-700 ring-1 ring-amber-500/30 dark:text-amber-400">
          Google integration is not configured on this server yet — set GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET / GOOGLE_REDIRECT_URI and create an OAuth client in Google Cloud Console.
        </p>
      )}

      {link ? (
        <>
          <div className="card-ios flex items-center gap-3 p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-green-500/15 text-green-600 dark:text-green-400">
              <Sheet className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-bold">{link.sheetName} · {link.spreadsheetId.slice(0, 12)}…</p>
              <p className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                {link.hasTokens ? (
                  <><CircleCheck className="h-3 w-3 text-green-500" /> Google connected</>
                ) : (
                  <><CircleAlert className="h-3 w-3 text-amber-500" /> connect Google to sync</>
                )}
                {link.lastSyncedAt && <> · last sync {shortAgo(new Date(link.lastSyncedAt))} ago</>}
              </p>
              {link.lastSyncStatus && (
                <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{link.lastSyncStatus}</p>
              )}
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => void syncNow()}
              disabled={busy || !link.hasTokens}
              className="flex flex-1 items-center justify-center gap-2 rounded-full bg-primary py-3.5 text-[15px] font-bold text-white shadow-ios-lg active:scale-95 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              Sync now
            </button>
            <button
              onClick={() => void unlink()}
              disabled={busy}
              aria-label="Unlink sheet"
              className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-foreground/[0.06] text-foreground/60 active:scale-90"
            >
              <Unlink2 className="h-4 w-4" />
            </button>
          </div>
          {!link.hasTokens && authUrl && (
            <a
              href={authUrl}
              className="flex items-center justify-center gap-2 rounded-full bg-foreground/[0.06] py-3 text-[14px] font-bold active:scale-95"
            >
              <Link2 className="h-4 w-4" /> Connect Google
            </a>
          )}
        </>
      ) : (
        <>
          {authUrl && (
            <a
              href={authUrl}
              className={cn('flex items-center justify-center gap-2 rounded-full py-3.5 text-[15px] font-bold text-white shadow-ios-lg active:scale-95', 'bg-[#4285F4]')}
            >
              <Link2 className="h-4 w-4" /> Connect Google account
            </a>
          )}
          <div>
            <p className="mb-1.5 px-1 text-[13px] font-semibold text-muted-foreground">Paste the Google Sheets URL</p>
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://docs.google.com/spreadsheets/d/…"
              className="w-full rounded-2xl border border-border bg-foreground/[0.04] px-4 py-3 text-[14px] font-medium outline-none placeholder:text-foreground/35 focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
            />
          </div>
          <div>
            <p className="mb-1.5 px-1 text-[13px] font-semibold text-muted-foreground">Sheet tab name</p>
            <input
              value={sheetName}
              onChange={(e) => setSheetName(e.target.value)}
              placeholder="Expenses"
              className="w-full rounded-2xl border border-border bg-foreground/[0.04] px-4 py-3 text-[14px] font-medium outline-none focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
            />
          </div>
          <button
            onClick={() => void saveLink()}
            disabled={busy || !url.trim()}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-4 text-[16px] font-bold text-white shadow-ios-lg active:scale-95 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sheet className="h-5 w-5" />}
            Link sheet
          </button>
          <p className="px-1 text-center text-[11px] text-muted-foreground">
            Expenses sync as a table: date, description, category, amount, currency, base amount, payer, split, participants, tags, status.
          </p>
        </>
      )}
    </div>
  );
}
