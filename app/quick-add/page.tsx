import { redirect } from 'next/navigation';

/** /quick-add?group=<id> — deep link that opens the group with the add-expense sheet open. */
export default async function QuickAddPage({ searchParams }: { searchParams: Promise<{ group?: string }> }) {
  const { group } = await searchParams;
  if (group) redirect(`/groups/${group}?add=1`);
  redirect('/groups');
}
