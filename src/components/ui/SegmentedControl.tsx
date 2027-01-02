"use client";

import { useId, type ReactNode } from "react";
import { m } from "framer-motion";
import { cn } from "@/lib/utils";

/**
 * The one switcher used everywhere: a soft water-tinted track with a white
 * pill that slides to the active tab. `size="md"` stretches to full width with
 * equal tabs; `size="sm"` is the inline variant (pass `grow` to make its tabs
 * equal width too). Both look the same otherwise — on purpose, so every tab
 * strip in the app reads as the same control.
 */
export default function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  size = "md",
  grow,
  className,
}: {
  value: T;
  onChange: (next: T) => void;
  options: { value: T; label: ReactNode }[];
  size?: "md" | "sm";
  /** Stretch small-variant tabs to equal widths (md tabs always stretch). */
  grow?: boolean;
  className?: string;
}) {
  // Each instance needs its own layoutId, or two controls on one screen
  // would animate their pills into each other.
  const pillId = useId();
  const stretch = size === "md" || grow;
  return (
    <div
      className={cn(
        "rounded-full bg-wave-100/70 p-1 text-xs font-semibold",
        size === "md" ? "flex" : "inline-flex",
        className,
      )}
    >
      {options.map((o) => {
        const active = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "relative isolate flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 transition-colors",
              stretch && "flex-1",
              active ? "text-ink" : "text-slate-500 hover:text-slate-700",
            )}
          >
            {active ? (
              <m.span
                layoutId={pillId}
                aria-hidden
                className="absolute inset-0 -z-10 rounded-full bg-white shadow-[0_1px_3px_rgb(12_47_74/0.14)]"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            ) : null}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
