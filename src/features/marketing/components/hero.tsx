'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';

import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import { DemoBookingDialog } from './demo-booking-dialog';

export function Hero() {
  return (
    <section className="mx-auto max-w-4xl px-6 pt-20 pb-16 text-center sm:pt-28 sm:pb-24">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="border-border text-muted-foreground mx-auto mb-6 inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium"
      >
        One platform for hotels, restaurants & multi-property groups
      </motion.div>

      <motion.h1
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.05 }}
        className="text-4xl font-semibold tracking-tight text-balance sm:text-6xl"
      >
        The enterprise operating system for hospitality
      </motion.h1>

      <motion.p
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="text-muted-foreground mx-auto mt-6 max-w-2xl text-balance sm:text-lg"
      >
        PMS, POS, inventory, finance, and CRM in one system — built for hotels, resorts,
        restaurants, cloud kitchens, and franchise groups that have outgrown spreadsheets.
      </motion.p>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.15 }}
        className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row"
      >
        <DemoBookingDialog
          trigger={
            <Button size="lg">
              Book a demo
              <ArrowRight />
            </Button>
          }
        />
        <Link href="/pricing" className={cn(buttonVariants({ variant: 'outline', size: 'lg' }))}>
          View pricing
        </Link>
      </motion.div>
    </section>
  );
}
