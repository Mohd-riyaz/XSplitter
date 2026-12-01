'use client';

import { useRouter } from 'next/navigation';
import { SearchX, Home } from 'lucide-react';
import { IosIcon } from '@/components/liquid/ios-icon';

export default function NotFound() {
  const router = useRouter();
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-5 px-6 text-center">
      <IosIcon icon={SearchX} gradient="from-gray-400 to-gray-600" size={80} />
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Group not found</h1>
        <p className="mt-1.5 text-muted-foreground">This group may have been deleted, or the link is wrong.</p>
      </div>
      <button
        onClick={() => router.push('/')}
        className="flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-[15px] font-semibold text-white shadow-ios active:scale-95"
      >
        <Home className="h-4 w-4" /> Back home
      </button>
    </div>
  );
}
