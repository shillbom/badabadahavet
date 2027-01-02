"use client";

import type { ReactNode } from "react";
import { m } from "framer-motion";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

// Keep in step with the `empty.quip.N` keys in i18n.ts (both languages).
const QUIPS = 10;

/** Small stable string hash, so each empty state keeps its own quip. */
function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/**
 * The whale's empty state: a bobbing 🐳 spouting a hand-lettered quip, with
 * the real message in a paper speech bubble underneath. Replaces the grey
 * "nothing here" boxes.
 *
 * `seed` picks the quip (deterministically — render stays pure and server
 * and client agree); give each call site its own so screens don't all say the
 * same thing. `children` renders under the bubble (e.g. a CTA).
 */
export default function EmptyState({
  message,
  seed,
  as: Tag = "div",
  className,
  children,
}: {
  message: ReactNode;
  seed: string;
  /** Use "li" when rendered inside a list. */
  as?: "div" | "li";
  className?: string;
  children?: ReactNode;
}) {
  const t = useT();
  const quip = t(`empty.quip.${hash(seed) % QUIPS}`);
  return (
    <Tag
      className={cn(
        "flex list-none flex-col items-center px-4 py-6 text-center",
        className,
      )}
    >
      <div className="relative">
        {/* Spout droplets */}
        {[-14, 0, 14].map((x, i) => (
          <m.span
            key={x}
            aria-hidden
            className="absolute top-0 left-1/2 h-2 w-2 rounded-full bg-wave-300"
            initial={{ x, y: 8, opacity: 0, scale: 0.4 }}
            animate={{
              x: x * 1.8,
              y: [8, -18, -6],
              opacity: [0, 1, 0],
              scale: [0.4, 1, 0.6],
            }}
            transition={{
              duration: 1.6,
              delay: 0.3 + i * 0.12,
              repeat: Infinity,
              repeatDelay: 1.4,
              ease: "easeOut",
            }}
          />
        ))}
        <m.div
          aria-hidden
          className="text-6xl select-none"
          animate={{ y: [0, -6, 0], rotate: [-3, 3, -3] }}
          transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
        >
          🐳
        </m.div>
        {/* A little wave line under the whale */}
        <svg
          aria-hidden
          viewBox="0 0 80 10"
          className="mx-auto -mt-1 h-2.5 w-20 text-wave-400"
        >
          <path
            d="M0 5 Q10 0 20 5 T40 5 T60 5 T80 5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <m.p
        initial={{ opacity: 0, rotate: -4, y: 4 }}
        animate={{ opacity: 1, rotate: -2, y: 0 }}
        transition={{ delay: 0.15, type: "spring", stiffness: 220 }}
        className="mt-2 font-display text-xl leading-tight text-wave-700"
      >
        {quip}
      </m.p>
      <m.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25 }}
        className="glass relative mt-3 max-w-xs px-4 py-3 text-sm text-slate-600"
      >
        {/* Speech-bubble tail pointing up at the whale */}
        <span
          aria-hidden
          className="absolute -top-[7px] left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-t border-l border-ink/20 bg-paper"
        />
        {message}
      </m.div>
      {children ? <div className="mt-4">{children}</div> : null}
    </Tag>
  );
}
