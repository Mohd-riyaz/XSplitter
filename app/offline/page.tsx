'use client';

import { useRouter } from 'next/navigation';
import { WifiOff } from 'lucide-react';
import { Navbar } from '@/components/navbar';
import { StatusBar } from '@/components/liquid/status-bar';

export default function OfflinePage() {
  const router = useRouter();
  return (
    <div className="min-h-dvh pb-10">
      <StatusBar />
      <Navbar />
      <main className="mx-auto flex max-w-lg flex-col items-center px-5 pt-44 text-center">
        <div className="glass rounded-full p-5 shadow-ios">
          <WifiOff className="h-9 w-9 text-primary" />
        </div>
        <h1 className="mt-5 text-[28px] font-extrabold tracking-tight">You&apos;re offline</h1>
        <p className="mt-2 max-w-xs text-[15px] text-muted-foreground">
          Expenses you add while offline are queued and sync automatically when you&apos;re back.
        </p>
        <button
          onClick={() => router.push('/groups')}
          className="mt-6 rounded-full bg-primary px-6 py-3 text-[15px] font-bold text-white shadow-ios active:scale-95"
        >
          Go to my groups
        </button>
      </main>
    </div>
  );
}
