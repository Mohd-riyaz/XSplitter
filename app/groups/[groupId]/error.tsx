'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, RefreshCcw, Home } from 'lucide-react';
import { IosIcon } from '@/components/liquid/ios-icon';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-5 px-6 text-center">
      <IosIcon icon={AlertCircle} gradient="from-red-400 to-rose-600" size={80} />
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Something went wrong</h1>
        <p className="mt-1.5 text-muted-foreground">
          {error.message || "We couldn't load this page. Please try again."}
        </p>
      </div>
      <div className="flex gap-3">
        <button
          onClick={reset}
          className="glass flex items-center gap-2 rounded-full px-5 py-3 text-[15px] font-semibold active:scale-95"
        >
          <RefreshCcw className="h-4 w-4" /> Try again
        </button>
        <button
          onClick={() => router.push('/')}
          className="flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-[15px] font-semibold text-white shadow-ios active:scale-95"
        >
          <Home className="h-4 w-4" /> Home
        </button>
      </div>
    </div>
  );
}
