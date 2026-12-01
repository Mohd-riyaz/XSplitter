import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';

/** iOS-style search field (rounded, grey fill, leading magnifier). */
export function SearchBar({
  value,
  onChange,
  placeholder = 'Search',
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex items-center gap-2 rounded-full bg-foreground/[0.06] px-3.5 py-2 text-foreground/60 dark:bg-white/[0.08]',
        className
      )}
    >
      <Search className="h-4 w-4 shrink-0" />
      <input
        data-search
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full bg-transparent text-base text-foreground placeholder:text-foreground/40 outline-none"
      />
    </div>
  );
}
