"use client";

import type { ReactNode } from "react";
import { m } from "framer-motion";
import Link from "next/link";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { cn } from "@/lib/utils";
import Scribble from "@/components/ui/Scribble";

export type StatTone = "paper" | "sun" | "seaweed" | "buoy" | "wave";

const TONES: Record<StatTone, { card: string; label: string }> = {
  paper: { card: "", label: "" },
  sun: { card: "bg-sun-100", label: "text-sun-700" },
  seaweed: { card: "bg-seaweed-100", label: "text-seaweed-700" },
  buoy: { card: "bg-buoy-100", label: "text-buoy-700" },
  wave: { card: "bg-wave-100", label: "text-wave-700" },
};

/**
 * The standard paper stat card: a hand-lettered label (with optional icon),
 * a big display number/value, and an optional sub line. `tone` gives each
 * kind of stat its own colour from the swim-club palette (points = sun,
 * spots = seaweed, streak = buoy…), and `circled` scribbles a hand-drawn
 * ring around the number to call it out. Interactive when
 * given `to` (link) or `onClick` (button); plain card otherwise.
 *
 * `size="lg"` + `animate` is the front-page look (rolling digits); the
 * default is the compact static card used in detail views.
 */
export default function Stat({
  label,
  value,
  icon,
  sub,
  to,
  onClick,
  size = "md",
  animate,
  tone = "paper",
  circled,
}: {
  label: string;
  value: number | string;
  icon?: ReactNode;
  sub?: string;
  to?: string;
  onClick?: () => void;
  size?: "md" | "lg";
  /** Roll the digits with AnimatedNumber — numeric values only. */
  animate?: boolean;
  tone?: StatTone;
  /** Draw a hand-drawn circle around the value. */
  circled?: boolean;
}) {
  const valueClass = cn(
    "font-display font-black text-wave-900",
    size === "lg" ? "text-2xl" : "text-xl",
  );
  const inner = (
    <>
      <div
        className={cn("stat-label flex items-center gap-1", TONES[tone].label)}
      >
        {icon}
        {label}
      </div>
      <div className="relative">
        {animate && typeof value === "number" ? (
          <AnimatedNumber value={value} className={valueClass} />
        ) : (
          <div className={valueClass}>{value}</div>
        )}
        {circled ? <Scribble kind="circle" /> : null}
      </div>
      {sub ? <div className="text-[10px] text-slate-500">{sub}</div> : null}
    </>
  );

  const interactive = to != null || onClick != null;
  const cardClass = cn(
    "glass flex h-full flex-col items-start gap-1 px-3 py-2.5",
    TONES[tone].card,
    interactive && "paper-press",
  );
  return (
    <m.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 280, damping: 24 }}
      className="h-full"
    >
      {to != null ? (
        <Link href={to} className={cardClass}>
          {inner}
        </Link>
      ) : onClick != null ? (
        <button
          type="button"
          onClick={onClick}
          className={cn(cardClass, "w-full text-left")}
        >
          {inner}
        </button>
      ) : (
        <div className={cardClass}>{inner}</div>
      )}
    </m.div>
  );
}
