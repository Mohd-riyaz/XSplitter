'use client';

import { motion } from 'motion/react';
import { Navbar } from '@/components/navbar';
import { StatusBar } from '@/components/liquid/status-bar';
import { FlatIcon, type FlatTint } from '@/components/liquid/flat-icon';
import { Heart, Code2, Coffee } from 'lucide-react';

const values = [
  { icon: Heart, tint: 'pink' as FlatTint, title: 'Made with care', text: 'Every pixel and every spring animation is tuned by hand for the people using it.' },
  { icon: Code2, tint: 'blue' as FlatTint, title: 'Modern stack', text: 'Next.js 16, React 19, Tailwind v4 and Supabase Postgres under the hood.' },
  { icon: Coffee, tint: 'amber' as FlatTint, title: 'Built between chai breaks', text: 'XSplitter started as a weekend project to stop arguing about shared bills.' },
];

export default function AboutPage() {
  return (
    <div className="min-h-dvh">
      <StatusBar />
      <Navbar />
      <main className="mx-auto max-w-3xl px-5 pt-36 pb-24 sm:pt-40">
        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl"
        >
          About XSplitter
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.18 }}
          className="mt-5 text-lg leading-relaxed text-muted-foreground"
        >
          We believe splitting bills should feel as good as paying them. XSplitter
          turns the awkward math of shared expenses into a calm, beautiful flow —
          create a group, add expenses, and let the balances settle themselves.
        </motion.p>

        <div className="mt-12 grid gap-4 sm:grid-cols-3">
          {values.map((v, i) => (
            <motion.div
              key={v.title}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.25 + i * 0.08 }}
              whileHover={{ y: -4 }}
              className="card-ios p-5"
            >
              <FlatIcon icon={v.icon} tint={v.tint} size={44} className="mb-3" />
              <h3 className="font-bold tracking-tight">{v.title}</h3>
              <p className="mt-1.5 text-sm leading-snug text-muted-foreground">{v.text}</p>
            </motion.div>
          ))}
        </div>
      </main>
    </div>
  );
}
