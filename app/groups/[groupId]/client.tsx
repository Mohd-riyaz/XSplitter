'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ExpenseSplitterApp } from '@/components/expense-splitter-app';
import Loading from './loading';

export function GroupPageClient({ groupId }: { groupId: string }) {
  const router = useRouter();
  const [valid, setValid] = useState<boolean | null>(null);

  useEffect(() => {
    const check = async () => {
      try {
        const res = await fetch(`/api/groups/${groupId}`, { cache: 'no-store' });
        if (res.status === 404) {
          router.push('/404');
          return;
        }
        setValid(true);
      } catch {
        setValid(true); // let the app surface its own error state
      }
    };
    check();
  }, [groupId, router]);

  if (valid === null) return <Loading />;
  return <ExpenseSplitterApp groupId={groupId} />;
}
