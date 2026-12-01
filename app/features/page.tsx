'use client';

import { motion } from 'motion/react';
import { Navbar } from '@/components/navbar';
import { StatusBar } from '@/components/liquid/status-bar';
import { FlatIcon, type FlatTint } from '@/components/liquid/flat-icon';
import {
  Receipt, Users, ChartPie, Globe2, ShieldCheck, Zap, BellRing, Share2, Wallet, Moon,
} from 'lucide-react';

const features = [
  { icon: Receipt, tint: 'blue' as FlatTint, title: 'One-tap expenses', text: 'Add a bill in seconds with categories, payer and split method.' },
  { icon: Users, tint: 'green' as FlatTint, title: 'Group everything', text: 'Trips, flats, dinners — each with its own members and currency.' },
  { icon: Wallet, tint: 'amber' as FlatTint, title: 'Smart balances', text: 'See who owes whom at a glance and settle up in one tap.' },
  { icon: ChartPie, tint: 'purple' as FlatTint, title: 'Live analytics', text: 'Spending trends, category breakdowns and monthly overviews.' },
  { icon: Globe2, tint: 'cyan' as FlatTint, title: 'Global currencies', text: 'Fiat and crypto with live rates refreshed every few minutes.' },
  { icon: Share2, tint: 'pink' as FlatTint, title: 'Shareable links', text: 'Invite friends with a single link — no account needed.' },
  { icon: BellRing, tint: 'rose' as FlatTint, title: 'Real-time sync', text: 'Everyone sees new expenses the moment they are added.' },
  { icon: ShieldCheck, tint: 'teal' as FlatTint, title: 'Postgres secured', text: 'Supabase row-level security keeps your data locked down.' },
  { icon: Moon, tint: 'indigo' as FlatTint, title: 'True dark mode', text: 'A pure-black dark mode that follows your system automatically.' },
];

export default function FeaturesPage() {
  return (
    <div className="min-h-dvh">
      <StatusBar />
      <Navbar />
      <main className="mx-auto max-w-5xl px-5 pt-36 pb-24 sm:pt-40">
        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl"
        >
          Features that feel native
        </motion.h1>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 24, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.05 * i, ease: [0.22, 1, 0.36, 1] }}
              whileHover={{ y: -4, scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="card-ios p-5"
            >
              <FlatIcon icon={f.icon} tint={f.tint} size={44} className="mb-3" />
              <h3 className="font-bold tracking-tight">{f.title}</h3>
              <p className="mt-1.5 text-sm leading-snug text-muted-foreground">{f.text}</p>
            </motion.div>
          ))}
        </div>
      </main>
    </div>
  );
}
