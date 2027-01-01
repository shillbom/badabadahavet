"use client";

import { m, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

/**
 * Hand-drawn pen marks that draw themselves in — the "someone scribbled on
 * this" touch that keeps the UI from looking generated.
 *
 * - `circle`: a loose ring that overshoots its start, laid over its (relative)
 *   parent. Use it to call out one number.
 * - `underline`: a single wobbly stroke under its parent.
 *
 * Purely decorative (aria-hidden, no pointer events). The paths are fixed, not
 * random, so server and client render the same markup.
 */
export default function Scribble({
  kind,
  className,
  delay = 0.5,
}: {
  kind: "circle" | "underline";
  className?: string;
  delay?: number;
}) {
  const reduce = useReducedMotion();
  const draw = {
    initial: { pathLength: reduce ? 1 : 0, opacity: reduce ? 1 : 0 },
    animate: { pathLength: 1, opacity: 1 },
    transition: {
      pathLength: { delay, duration: 0.7, ease: [0.4, 0, 0.2, 1] as const },
      opacity: { delay, duration: 0.01 },
    },
  };

  if (kind === "underline") {
    return (
      <svg
        aria-hidden
        viewBox="0 0 120 12"
        preserveAspectRatio="none"
        className={cn(
          "pointer-events-none absolute -bottom-2 left-0 h-3 w-full text-buoy-500",
          className,
        )}
      >
        <m.path
          d="M3 8 C 25 3, 45 10, 65 6 S 100 3, 117 7"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          {...draw}
        />
      </svg>
    );
  }

  return (
    <svg
      aria-hidden
      viewBox="0 0 100 60"
      preserveAspectRatio="none"
      className={cn(
        "pointer-events-none absolute -inset-x-3 -inset-y-2 h-[calc(100%+1rem)] w-[calc(100%+1.5rem)] text-buoy-500",
        className,
      )}
    >
      <m.path
        d="M62 6 C 30 2, 4 12, 5 31 C 6 50, 40 57, 66 53 C 90 49, 98 33, 92 18 C 86 6, 60 1, 38 6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        {...draw}
      />
    </svg>
  );
}
