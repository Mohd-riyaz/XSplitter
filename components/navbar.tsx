'use client';

import { useRouter, usePathname } from 'next/navigation';
import Image from 'next/image';
import { Plus } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '@/lib/utils';
import { ThemeToggle } from '@/components/liquid/theme-toggle';
import { AccountMenu, NotificationsBell } from '@/components/account-menu';
import { useTranslations } from 'next-intl';

/**
 * Floating glass pill navbar. On phones it collapses to logo + a circular
 * "+" so it never overflows a 360px screen; links live on ≥sm.
 */
export function Navbar() {
  const router = useRouter();
  const pathname = usePathname();

  const t = useTranslations('nav');
  const links = [
    { label: t('groups'), href: '/groups' },
    { label: t('about'), href: '/about' },
    { label: t('features'), href: '/features' },
  ];

  return (
    <motion.nav
      initial={{ y: -24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="fixed top-[calc(env(safe-area-inset-top)+2.25rem)] left-1/2 z-50 w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 sm:top-10"
    >
      <div className="glass-strong flex items-center gap-1 rounded-full p-1.5 pl-3 shadow-ios">
        <button
          onClick={() => router.push('/')}
          className="flex items-center gap-2 pr-1 outline-none sm:pr-2"
          aria-label="XSplitter home"
        >
          <Image src="/logo.png" alt="XSplitter" width={26} height={26} className="h-[26px] w-[26px] rounded-full" />
          <span className="hidden text-[15px] font-bold tracking-tight min-[420px]:inline">XSplitter</span>
        </button>

        <span className="mx-1 hidden h-5 w-px bg-foreground/10 sm:block" />

        {links.map((l) => (
          <button
            key={l.href}
            onClick={() => router.push(l.href)}
            className={cn(
              'hidden rounded-full px-3 py-1.5 text-[13px] font-semibold transition-all active:scale-95 sm:block',
              pathname === l.href
                ? 'bg-foreground/10 text-foreground'
                : 'text-foreground/55 hover:text-foreground'
            )}
          >
            {l.label}
          </button>
        ))}

        <ThemeToggle className="ml-1" />
        <NotificationsBell className="ml-0.5" />
        <AccountMenu className="ml-0.5" />

        <button
          onClick={() => router.push('/create-group')}
          aria-label="New group"
          className="ml-1 flex h-8 items-center gap-1.5 rounded-full bg-primary px-3 text-[13px] font-semibold text-white shadow-ios transition-transform active:scale-95 sm:px-3.5"
        >
          <Plus className="h-4 w-4" strokeWidth={3} />
          <span className="hidden sm:inline">{t('newGroup')}</span>
        </button>
      </div>
    </motion.nav>
  );
}
