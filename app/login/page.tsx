'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'motion/react';
import Image from 'next/image';
import { toast } from 'sonner';
import { Loader2, LogIn, Mail, Lock, User, Wand2 } from 'lucide-react';
import { StatusBar } from '@/components/liquid/status-bar';

function LoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get('next') || '/groups';
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mode === 'signup' ? { email, password, fullName } : { email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      if (mode === 'signup' && data.needsConfirmation) {
        toast.success('Check your email to confirm your account');
        setMode('signin');
        return;
      }
      toast.success(mode === 'signup' ? 'Account created' : 'Welcome back');
      router.push(next);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  const magic = async () => {
    if (!email) { toast.error('Enter your email first'); return; }
    setBusy(true);
    try {
      const res = await fetch('/api/auth/magic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      toast.success('Magic link sent — check your inbox');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send link');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-5">
      <StatusBar />
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-sm"
      >
        <div className="glass-strong rounded-[2rem] p-7 shadow-ios-lg">
          <div className="mb-6 flex flex-col items-center text-center">
            <Image src="/logo.png" alt="XSplitter" width={64} height={64} className="squircle h-16 w-16 shadow-ios" />
            <h1 className="mt-4 text-2xl font-bold tracking-tight">
              {mode === 'signin' ? 'Welcome back' : 'Create your account'}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {mode === 'signin' ? 'Sign in to own your groups and get notified' : 'Free forever — own your groups, get notifications'}
            </p>
          </div>

          <form onSubmit={submit} className="space-y-3">
            {mode === 'signup' && (
              <div className="relative">
                <User className="absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full name"
                  className="w-full rounded-2xl border border-border bg-foreground/[0.04] py-3.5 pr-4 pl-11 text-[16px] outline-none placeholder:text-foreground/35 focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
                />
              </div>
            )}
            <div className="relative">
              <Mail className="absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email"
                required
                className="w-full rounded-2xl border border-border bg-foreground/[0.04] py-3.5 pr-4 pl-11 text-[16px] outline-none placeholder:text-foreground/35 focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
              />
            </div>
            <div className="relative">
              <Lock className="absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (6+ characters)"
                required
                minLength={6}
                className="w-full rounded-2xl border border-border bg-foreground/[0.04] py-3.5 pr-4 pl-11 text-[16px] outline-none placeholder:text-foreground/35 focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-4 text-[16px] font-bold text-white shadow-ios-lg transition-transform active:scale-95 disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <LogIn className="h-5 w-5" />}
              {mode === 'signin' ? 'Sign in' : 'Create account'}
            </button>
          </form>

          <button
            onClick={magic}
            disabled={busy}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-foreground/[0.06] py-3.5 text-[15px] font-bold transition-transform active:scale-95"
          >
            <Wand2 className="h-4 w-4 text-primary" />
            Email me a magic link instead
          </button>

          <p className="mt-5 text-center text-sm text-muted-foreground">
            {mode === 'signin' ? (
              <>New here?{' '}
                <button onClick={() => setMode('signup')} className="font-bold text-primary">Create an account</button>
              </>
            ) : (
              <>Already have an account?{' '}
                <button onClick={() => setMode('signin')} className="font-bold text-primary">Sign in</button>
              </>
            )}
          </p>
        </div>
      </motion.div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginInner />
    </Suspense>
  );
}
