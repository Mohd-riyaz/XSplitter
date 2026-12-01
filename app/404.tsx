'use client';

import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { Home, SearchX } from 'lucide-react';
import Image from 'next/image';
import { Navbar } from '@/components/navbar';
import { StatusBar } from '@/components/liquid/status-bar';
import { IosIcon } from '@/components/liquid/ios-icon';

export default function NotFound() {
  const router = useRouter();
  return (
    <div className="flex min-h-dvh flex-col">
      <StatusBar />
      <Navbar />
      <main className="flex flex-1 flex-col items-center justify-center px-5 pt-36 text-center">
        <motion.div
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 18 }}
          className="flex flex-col items-center gap-5"
        >
          <Image src="/logo.png" alt="XSplitter" width={56} height={56} className="squircle h-14 w-14 shadow-ios" />
          <IosIcon icon={SearchX} gradient="from-gray-400 to-gray-600" size={72} />
        </motion.div>
        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.5 }}
          className="mt-6 text-6xl font-extrabold tracking-tight text-foreground"
        >
          404
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25, duration: 0.5 }}
          className="mt-2 max-w-sm text-muted-foreground"
        >
          This page drifted off like a misplaced receipt. Let&apos;s get you back home.
        </motion.p>
        <motion.button
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35, duration: 0.5 }}
          onClick={() => router.push('/')}
          className="mt-8 flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-[15px] font-semibold text-white shadow-ios-lg transition-transform hover:scale-[1.03] active:scale-95"
        >
          <Home className="h-4 w-4" />
          Back to home
        </motion.button>
      </main>
    </div>
  );
}
