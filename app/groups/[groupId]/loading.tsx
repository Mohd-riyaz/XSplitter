'use client';

import { motion } from 'motion/react';
import { Receipt } from 'lucide-react';

export default function Loading() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4">
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 1.4, repeat: Infinity, ease: 'linear' }}
        className="glass rounded-full p-3"
      >
        <Receipt className="h-8 w-8 text-primary" />
      </motion.div>
      <motion.p
        animate={{ opacity: [0.4, 1, 0.4] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        className="text-sm font-medium text-muted-foreground"
      >
        Loading group…
      </motion.p>
    </div>
  );
}
