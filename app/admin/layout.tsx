'use client';

import { useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Image from 'next/image';
import { LayoutDashboard, BarChart3, ScrollText, LogOut, ShieldCheck, Loader2, Flag} from 'lucide-react';
import { toast } from 'sonner';
import { Dock, type DockItem } from '@/components/liquid/dock';
import { StatusBar } from '@/components/liquid/status-bar';
import { IosIcon } from '@/components/liquid/ios-icon';
import { ThemeToggle } from '@/components/liquid/theme-toggle';

/**
 * Admin shell: floating glass header + circular admin pill + iOS dock.
 * No big sidebar: a floating glass header with a perfectly circular admin
 * "doc pill" (iOS icon) and a compact iOS-style dock at the bottom.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  if (pathname === '/admin/login') {
    return <>{children}</>;
  }

  const handleLogout = async () => {
    try {
      setIsLoggingOut(true);
      const res = await fetch('/api/admin/logout', { method: 'POST' });
      if (!res.ok) throw new Error('Logout failed');
      toast.success('Logged out');
      router.push('/admin/login');
      router.refresh();
    } catch {
      toast.error('Logout failed. Please try again.');
    } finally {
      setIsLoggingOut(false);
    }
  };

  const dockItems: DockItem[] = [
    {
      label: 'Dashboard',
      icon: LayoutDashboard,
      gradient: 'from-blue-400 to-blue-600',
      href: '/admin/dashboard',
      active: pathname === '/admin/dashboard',
    },
    {
      label: 'Analytics',
      icon: BarChart3,
      gradient: 'from-purple-400 to-fuchsia-600',
      href: '/admin/analytics',
      active: pathname === '/admin/analytics',
    },
    {
      label: 'Logs',
      icon: ScrollText,
      gradient: 'from-amber-400 to-orange-600',
      href: '/admin/logs',
      active: pathname === '/admin/logs',
    },
    {
      label: 'Reports',
      icon: Flag,
      gradient: 'from-red-400 to-rose-600',
      href: '/admin/reports',
      active: pathname === '/admin/reports',
    },
    {
      label: isLoggingOut ? 'Bye…' : 'Logout',
      icon: isLoggingOut ? Loader2 : LogOut,
      gradient: 'from-red-400 to-red-600',
      danger: true,
      onClick: handleLogout,
    },
  ];

  return (
    <div className="min-h-dvh">
      <StatusBar />

      {/* Floating glass header */}
      <header className="safe-top fixed top-0 right-0 left-0 z-50 flex items-center justify-between bg-gradient-to-b from-background via-background/85 to-transparent px-4 pt-10 pb-5 sm:px-6">
        <button
          onClick={() => router.push('/admin/dashboard')}
          className="glass-strong flex items-center gap-2.5 rounded-full py-1.5 pr-4 pl-1.5 shadow-ios transition-transform active:scale-95"
        >
          <Image src="/logo.png" alt="XSplitter" width={30} height={30} className="h-[30px] w-[30px] rounded-full" />
          <span className="text-[15px] font-bold tracking-tight">XSplitter <span className="text-muted-foreground font-semibold">Admin</span></span>
        </button>

        <div className="flex items-center gap-2.5">
        <ThemeToggle />
        {/* Circular admin doc pill — iOS icon in a perfect circle */}
        <button
          onClick={() => router.push('/admin/dashboard')}
          aria-label="Admin profile"
          title="Admin"
          className="glass-strong group relative flex h-12 w-12 items-center justify-center rounded-full shadow-ios transition-transform duration-200 hover:scale-105 active:scale-95"
        >
          <span className="absolute inset-0 rounded-full bg-gradient-to-b from-blue-400/25 to-blue-600/25 opacity-0 transition-opacity group-hover:opacity-100" />
          <IosIcon icon={ShieldCheck} gradient="from-blue-400 to-blue-600" size={34} className="rounded-full shadow-none" />
          <span className="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-background bg-green-500" />
        </button>
        </div>
      </header>

      {/* Content */}
      <main className="mx-auto max-w-5xl px-4 pt-36 pb-36 sm:px-6 sm:pt-32">{children}</main>

      {/* Compact iOS dock */}
      <Dock items={dockItems} />
    </div>
  );
}
