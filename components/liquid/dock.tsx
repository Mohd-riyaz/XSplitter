'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { LucideIcon } from 'lucide-react';
import { IosIcon } from './ios-icon';
import { cn } from '@/lib/utils';

export interface DockItem {
  label: string;
  icon: LucideIcon;
  gradient: string;
  href?: string;
  onClick?: () => void;
  active?: boolean;
  danger?: boolean;
}

const BASE = 46; // px — compact, iOS-sized
const MAX_SCALE = 1.45;
const RANGE = 110; // px influence radius

/**
 * Compact iOS-style dock: a floating glass pill with squircle icons that
 * magnify toward the cursor, like the iOS / macOS dock. Deliberately small.
 */
export function Dock({ items, className }: { items: DockItem[]; className?: string }) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [mouseX, setMouseX] = useState<number | null>(null);
  const [centers, setCenters] = useState<number[]>([]);

  const itemsRef = useRef(items);

  useLayoutEffect(() => {
    itemsRef.current = items;
    const measure = () => {
      const next = itemsRef.current.map((_, i) => {
        const el = itemRefs.current[i];
        return el ? el.offsetLeft + el.offsetWidth / 2 : 0;
      });
      setCenters((prev) =>
        prev.length === next.length && prev.every((v, i) => Math.abs(v - next[i]) < 0.5)
          ? prev
          : next
      );
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [items]);

  const handleMove = (e: React.MouseEvent) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setMouseX(e.clientX - rect.left);
  };

  const scaleFor = (index: number): { scale: number; lift: number } => {
    if (mouseX === null) return { scale: 1, lift: 0 };
    const center = centers[index] ?? 0;
    const dist = Math.abs(mouseX - center);
    const t = Math.max(0, 1 - dist / RANGE);
    return { scale: 1 + (MAX_SCALE - 1) * t * t, lift: (MAX_SCALE - 1) * 12 * t * t };
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMove}
      onMouseLeave={() => setMouseX(null)}
      className={cn(
        'glass-strong safe-bottom fixed bottom-3 left-1/2 z-50 flex -translate-x-1/2 items-end gap-2 rounded-[1.9rem] px-2.5 py-2',
        className
      )}
    >
      {items.map((item, i) => {
        const { scale, lift } = scaleFor(i);
        return (
          <DockIconButton
            key={item.label + i}
            buttonRef={(el) => {
              itemRefs.current[i] = el;
            }}
            item={item}
            scale={scale}
            lift={lift}
            onClick={() => {
              if (item.onClick) item.onClick();
              else if (item.href) router.push(item.href);
            }}
          />
        );
      })}
    </div>
  );
}

function DockIconButton({
  item,
  scale,
  lift,
  onClick,
  buttonRef,
}: {
  item: DockItem;
  scale: number;
  lift: number;
  onClick: () => void;
  buttonRef: (el: HTMLButtonElement | null) => void;
}) {
  const [hover, setHover] = useState(false);

  return (
    <div className="relative flex flex-col items-center">
      {/* iOS tooltip label above the icon */}
      <span
        className={cn(
          'glass-strong pointer-events-none absolute -top-9 rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-all duration-150',
          hover ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0'
        )}
      >
        {item.label}
      </span>
      <button
        ref={buttonRef}
        onClick={onClick}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        aria-label={item.label}
        className="relative block rounded-[30%] outline-none transition-transform duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring"
        style={{
          width: BASE,
          height: BASE,
          transform: `scale(${scale}) translateY(${-lift}px)`,
          transformOrigin: 'bottom center',
        }}
      >
        <IosIcon
          icon={item.icon}
          gradient={item.danger ? 'from-red-400 to-red-600' : item.gradient}
          size={BASE}
          className="h-full w-full"
        />
        {item.active && (
          <span className="absolute -bottom-1.5 left-1/2 h-1 w-1 -translate-x-1/2 animate-pulse-dot rounded-full bg-foreground/70" />
        )}
      </button>
    </div>
  );
}
