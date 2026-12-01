import { Plane, Home, Briefcase, PartyPopper, Tag, Receipt, type LucideIcon } from 'lucide-react';
import { IosIcon } from '@/components/liquid/ios-icon';

export const GROUP_ICONS: Record<string, { icon: LucideIcon; gradient: string }> = {
  trip: { icon: Plane, gradient: 'from-blue-400 to-blue-600' },
  household: { icon: Home, gradient: 'from-green-400 to-emerald-600' },
  project: { icon: Briefcase, gradient: 'from-purple-400 to-fuchsia-600' },
  event: { icon: PartyPopper, gradient: 'from-pink-400 to-rose-500' },
  other: { icon: Tag, gradient: 'from-orange-400 to-amber-600' },
};

export function groupIconMeta(icon?: string | null) {
  return GROUP_ICONS[icon ?? ''] ?? { icon: Receipt, gradient: 'from-blue-400 to-blue-600' };
}

/** Squircle group avatar used in lists and headers. */
export function GroupIcon({ icon, size = 40 }: { icon?: string | null; size?: number }) {
  const meta = groupIconMeta(icon);
  return <IosIcon icon={meta.icon} gradient={meta.gradient} size={size} />;
}
