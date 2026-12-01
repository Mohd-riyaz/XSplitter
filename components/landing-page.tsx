'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { motion } from 'motion/react';
import {
  ArrowRight, Receipt, Users, ChartPie, Globe2, ShieldCheck, Zap,
  UtensilsCrossed, Home, Car, Plus, Wallet, PieChart, Check,
} from 'lucide-react';
import { Navbar } from '@/components/navbar';
import { getRecentGroupIds } from '@/lib/recent';
import { StatusBar } from '@/components/liquid/status-bar';
import { Avatar } from '@/components/liquid/avatar';
import { FlatIcon, type FlatTint } from '@/components/liquid/flat-icon';

const features: { title: string; description: string; icon: typeof Receipt; tint: FlatTint }[] = [
  { title: 'Split expenses', description: 'Divide any bill between friends in one tap — equal or custom.', icon: Receipt, tint: 'blue' },
  { title: 'Groups', description: 'Trips, roommates, dinners. One group each, its own currency.', icon: Users, tint: 'green' },
  { title: 'Live analytics', description: 'Clean charts show exactly where the money goes.', icon: ChartPie, tint: 'purple' },
  { title: 'Multi-currency', description: '40+ fiat and crypto currencies with live conversion rates.', icon: Globe2, tint: 'orange' },
  { title: 'Private by design', description: 'Your data lives on your own Supabase Postgres, locked down.', icon: ShieldCheck, tint: 'pink' },
  { title: 'Instant settle-up', description: 'See who owes whom — in each person’s own currency.', icon: Zap, tint: 'cyan' },
];

const steps = [
  { n: '1', title: 'Create a group', text: 'Name it, pick a currency, invite people with a link.' },
  { n: '2', title: 'Add expenses', text: 'One tap per bill — payer, category, split method.' },
  { n: '3', title: 'Settle up', text: 'See exactly who owes whom and in which currency.' },
] as const;

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: (i: number) => ({
    opacity: 1, y: 0,
    transition: { duration: 0.55, delay: 0.06 * i, ease: [0.22, 1, 0.36, 1] as const },
  }),
};


export function LandingPage() {
  const router = useRouter();
  const [recent, setRecent] = useState<{ _id: string; name: string }[]>([]);

  useEffect(() => {
    // Only groups opened on this device (share links) — never the full list.
    const ids = getRecentGroupIds();
    if (ids.length === 0) return;
    fetch(`/api/groups?ids=${encodeURIComponent(ids.join(','))}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setRecent((d.groups ?? []).filter((g: { archived: boolean }) => !g.archived).slice(0, 3)))
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-dvh">
      <StatusBar />
      <Navbar />

      <main className="mx-auto max-w-6xl px-5 pt-36 pb-14 sm:pt-36 lg:pt-40">
        {/* Hero — split on desktop, stacked on phone */}
        <section className="grid items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
          <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
            <motion.div custom={0} variants={fadeUp} initial="hidden" animate="show">
              <Image
                src="/logo.png"
                alt="XSplitter"
                width={56}
                height={56}
                className="squircle h-14 w-14 shadow-ios"
              />
            </motion.div>

            <motion.h1
              custom={1}
              variants={fadeUp}
              initial="hidden"
              animate="show"
              className="mt-6 max-w-xl text-[38px] leading-[1.06] font-bold tracking-tight text-foreground sm:text-6xl"
            >
              Split any bill,
              <br />
              without the math.
            </motion.h1>

            <motion.p
              custom={2}
              variants={fadeUp}
              initial="hidden"
              animate="show"
              className="mt-4 max-w-md text-balance text-[16px] leading-relaxed text-muted-foreground sm:text-[17px]"
            >
              XSplitter keeps trips, dinners and rent fair — who paid, who owes,
              and what it’s worth in anyone’s currency.
            </motion.p>

            <motion.div
              custom={3}
              variants={fadeUp}
              initial="hidden"
              animate="show"
              className="mt-7 flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row sm:gap-5"
            >
              <button
                onClick={() => router.push('/create-group')}
                className="group flex w-full items-center justify-center gap-2 rounded-full bg-primary px-7 py-3.5 text-[16px] font-semibold text-white shadow-ios transition-transform duration-200 hover:scale-[1.03] active:scale-95 sm:w-auto"
              >
                Create a group
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>
              <button
                onClick={() => router.push('/features')}
                className="text-[16px] font-semibold text-primary transition-transform active:scale-95"
              >
                See features
              </button>
            </motion.div>

            {recent.length > 0 && (
              <motion.div custom={4} variants={fadeUp} initial="hidden" animate="show" className="mt-6 flex flex-wrap items-center justify-center gap-2 lg:justify-start">
                <span className="text-[13px] font-medium text-muted-foreground">Continue:</span>
                {recent.map((g) => (
                  <button
                    key={g._id}
                    onClick={() => router.push(`/groups/${g._id}`)}
                    className="rounded-full border border-foreground/10 bg-foreground/[0.04] px-3.5 py-1.5 text-[13px] font-semibold transition-transform active:scale-95"
                  >
                    {g.name}
                  </button>
                ))}
                <button
                  onClick={() => router.push('/groups')}
                  className="text-[13px] font-semibold text-primary active:scale-95"
                >
                  All groups →
                </button>
              </motion.div>
            )}
          </div>

          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="flex justify-center lg:justify-end"
          >
            <Image
              src="/screenshots/group.png"
              alt="XSplitter group page — Goa Trip expenses"
              width={1170}
              height={2532}
              priority
              className="w-full max-w-[340px] rounded-[2.6rem] shadow-ios-lg ring-1 ring-foreground/10 sm:max-w-[400px]"
            />
          </motion.div>
        </section>

        {/* Screenshots — real product shots */}
        <section className="mt-20 lg:mt-28">
          <motion.h2
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.5 }}
            className="text-center text-2xl font-bold tracking-tight sm:text-3xl"
          >
            Made for splitting, not spreadsheets
          </motion.h2>
          <div className="no-scrollbar -mx-5 mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:snap-none sm:overflow-visible sm:px-0">
            {[
              ['/screenshots/group.png', 'Group page — every expense, tagged and pinned'],
              ['/screenshots/balances.png', 'Balances — who owes whom, with UPI pay'],
              ['/screenshots/wrapped.png', 'Wrapped — your year of splitting'],
            ].map(([src, alt], i) => (
              <motion.div
                key={src}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ duration: 0.45, delay: i * 0.08 }}
                className="w-[200px] shrink-0 snap-start sm:w-auto"
              >
                <Image
                  src={src}
                  alt={alt}
                  width={1170}
                  height={2532}
                  loading="lazy"
                  className="w-full rounded-[2rem] shadow-ios ring-1 ring-foreground/10"
                />
              </motion.div>
            ))}
          </div>
        </section>

        {/* Features — snap scroll on phones, grid on larger screens */}
        <section className="mt-20 lg:mt-28">
          <motion.h2
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.5 }}
            className="text-center text-2xl font-bold tracking-tight sm:text-3xl"
          >
            Everything you need to stay square
          </motion.h2>

          <div className="no-scrollbar -mx-5 mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:snap-none sm:overflow-visible sm:px-0 lg:grid-cols-3">
            {features.map((f, i) => (
              <motion.article
                key={f.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ duration: 0.45, delay: (i % 3) * 0.07 }}
                className="card-ios flex h-56 w-[220px] shrink-0 snap-start flex-col p-5 sm:h-auto sm:w-auto"
              >
                <FlatIcon icon={f.icon} tint={f.tint} size={44} />
                <h3 className="mt-4 text-lg font-bold tracking-tight text-foreground">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-snug text-muted-foreground">{f.description}</p>
              </motion.article>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section className="mt-20 lg:mt-28">
          <h2 className="text-center text-2xl font-bold tracking-tight sm:text-3xl">Up and running in a minute</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {steps.map((s, i) => (
              <motion.div
                key={s.n}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ duration: 0.5, delay: i * 0.08 }}
                className="card-ios p-6"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-[15px] font-bold text-white">
                  {s.n}
                </span>
                <h3 className="mt-4 text-lg font-bold tracking-tight">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-snug text-muted-foreground">{s.text}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* CTA band — solid color, no glow */}
        <motion.section
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.6 }}
          className="mt-20 lg:mt-28"
        >
          <div className="rounded-[2rem] bg-primary px-6 py-12 text-center text-white shadow-ios-lg sm:py-16">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Ready to split your first bill?
            </h2>
            <p className="mx-auto mt-3 max-w-md text-[15px] text-white/80">
              Create a group, share the link, and never argue about money again.
            </p>
            <button
              onClick={() => router.push('/create-group')}
              className="mt-7 inline-flex items-center gap-2 rounded-full bg-white px-7 py-3.5 text-[16px] font-bold text-primary shadow-ios transition-transform hover:scale-[1.03] active:scale-95"
            >
              <Check className="h-4 w-4" strokeWidth={3} />
              Create a group — free
            </button>
          </div>
        </motion.section>
      </main>

      <footer className="px-5 pb-10 text-center">
        <div className="flex flex-col items-center gap-3">
          <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <Image src="/logo.png" alt="" width={18} height={18} className="h-[18px] w-[18px] rounded-full" />
            © {new Date().getFullYear()} XSplitter
          </div>
          <div className="flex gap-6 text-[13px] font-semibold text-primary">
            <button onClick={() => router.push('/about')}>About</button>
            <button onClick={() => router.push('/features')}>Features</button>
            <button onClick={() => router.push('/create-group')}>New group</button>
          </div>
        </div>
      </footer>
    </div>
  );
}
