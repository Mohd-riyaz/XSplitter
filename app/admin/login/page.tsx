'use client';

import Image from 'next/image';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { User, Lock, ArrowRight, Loader2, ShieldCheck } from 'lucide-react';
import { StatusBar } from '@/components/liquid/status-bar';
import { ThemeToggle } from '@/components/liquid/theme-toggle';
import { IosIcon } from '@/components/liquid/ios-icon';

export default function AdminLogin() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Login failed');
      toast.success('Welcome back, Admin');
      router.push('/admin/dashboard');
    } catch {
      toast.error('Invalid credentials');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-5">
      <StatusBar />
      <ThemeToggle className="fixed top-[calc(env(safe-area-inset-top)+1.25rem)] right-5 z-50 sm:top-4" />
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-sm"
      >
        <div className="glass-strong rounded-[2rem] p-7 shadow-ios-lg">
          <div className="mb-6 flex flex-col items-center gap-4">
            <Image src="/logo.png" alt="XSplitter" width={56} height={56} className="squircle h-14 w-14 shadow-ios" />
            <IosIcon icon={ShieldCheck} gradient="from-gray-500 to-gray-700" size={44} />
          </div>
          <h1 className="text-center text-2xl font-extrabold tracking-tight">Admin sign in</h1>
          <p className="mt-1 text-center text-sm text-muted-foreground">
            Restricted area — authorized administrators only.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-3.5">
            <div className="relative">
              <User className="absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder="Username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoComplete="username"
                className="w-full rounded-2xl border border-border bg-foreground/[0.04] py-3.5 pr-4 pl-11 text-[16px] outline-none transition-shadow placeholder:text-foreground/35 focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
              />
            </div>
            <div className="relative">
              <Lock className="absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="w-full rounded-2xl border border-border bg-foreground/[0.04] py-3.5 pr-4 pl-11 text-[16px] outline-none transition-shadow placeholder:text-foreground/35 focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
              />
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="group flex w-full items-center justify-center gap-2 rounded-full bg-primary py-4 text-[17px] font-bold text-white shadow-ios-lg transition-transform hover:scale-[1.01] active:scale-95 disabled:opacity-60"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" /> Signing in…
                </>
              ) : (
                <>
                  Sign in
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </>
              )}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          All sign-in attempts are monitored and logged.
        </p>
      </motion.div>
    </div>
  );
}
