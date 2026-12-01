'use client';

import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import Image from "next/image";

export function Loader({ className }: { className?: string }) {
  return (
    <div className={cn(
      "h-screen w-screen fixed inset-0 z-50 flex items-center justify-center bg-background",
      className
    )}>
      <motion.div
        className="flex flex-col items-center gap-4"
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      >
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 2.4, repeat: Infinity, ease: "linear" }}
          className="rounded-full p-1 glass"
        >
          <Image src="/logo.png" alt="XSplitter" width={56} height={56} className="squircle h-14 w-14 shadow-ios" />
        </motion.div>
        <motion.p
          className="text-sm font-medium text-muted-foreground"
          animate={{ opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
        >
          Loading…
        </motion.p>
      </motion.div>
    </div>
  );
}
