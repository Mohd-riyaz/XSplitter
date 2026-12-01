import { cn } from '@/lib/utils';

const PALETTE = [
  'from-blue-400 to-blue-600',
  'from-green-400 to-emerald-600',
  'from-orange-400 to-red-500',
  'from-purple-400 to-fuchsia-600',
  'from-pink-400 to-rose-500',
  'from-cyan-400 to-sky-600',
  'from-amber-400 to-orange-600',
  'from-teal-400 to-cyan-600',
];

function hash(str: string) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
}

/** iOS-style contact avatar: gradient circle with initials. */
export function Avatar({
  name,
  size = 40,
  className,
}: {
  name: string;
  size?: number;
  className?: string;
}) {
  const gradient = PALETTE[hash(name.toLowerCase()) % PALETTE.length];
  return (
    <div
      className={cn(
        'squircle flex shrink-0 items-center justify-center bg-gradient-to-b font-semibold text-white shadow-ios',
        gradient,
        className
      )}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {initialsOf(name) || '?'}
    </div>
  );
}
