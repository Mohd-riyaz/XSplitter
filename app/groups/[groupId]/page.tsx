import { Suspense } from 'react';
import { GroupPageClient } from './client';
import Loading from './loading';

export default async function GroupPage({
  params,
}: {
  params: Promise<{ groupId: string }>;
}) {
  const { groupId } = await params;
  return (
    <Suspense fallback={<Loading />}>
      <GroupPageClient groupId={groupId} />
    </Suspense>
  );
}
