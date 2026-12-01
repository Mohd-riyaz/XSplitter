'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { FileUp, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

/** "Import from Splitwise" button — uploads a group CSV export and opens the
 *  newly created group. Requires sign-in (the import becomes group owner). */
export function ImportSplitwiseButton({ className, label = 'Import CSV' }: { className?: string; label?: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);

  const onFile = async (file: File) => {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/import/splitwise', { method: 'POST', body: fd });
      const data = await res.json();
      if (res.status === 401) {
        toast.error('Sign in required to import');
        router.push('/login?next=' + encodeURIComponent('/groups'));
        return;
      }
      if (!res.ok) throw new Error(data.error || 'Import failed');
      toast.success(`Imported ${data.imported}/${data.total} expenses into "${data.group.name}"`);
      router.push(`/groups/${data.group._id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        className={cn(
          'flex items-center justify-center gap-2 rounded-full border border-foreground/12 bg-foreground/[0.04] px-5 py-3 text-[15px] font-bold transition-transform active:scale-95 disabled:opacity-60',
          className
        )}
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4 text-primary" />}
        {busy ? 'Importing…' : label}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv,text/plain"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void onFile(f);
        }}
      />
    </>
  );
}
