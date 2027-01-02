import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "xs" | "sm" | "md" | "lg" | "icon" | "icon-sm";

// Solid buttons are "paper" too: an ink outline and a hard shadow they sink
// into when pressed (see .paper-press in index.css for the card version).
const PRESS =
  "border border-ink/25 shadow-[0_2px_0_0_rgb(12_47_74/0.22)] active:translate-y-[2px] active:shadow-none disabled:translate-y-0 disabled:shadow-[0_2px_0_0_rgb(12_47_74/0.22)]";

// Solid buttons also get a water ripple from the tap point (`tap-ripple-on`,
// picked up by fx/TapRipples); ghost buttons are chrome and stay quiet. It's
// a class rather than a prop so links styled with buttonClasses get it too.
const RIPPLE = "tap-ripple-on";

const variantStyles: Record<ButtonVariant, string> = {
  primary: `bg-wave-500 text-white hover:bg-wave-400 ${PRESS} ${RIPPLE}`,
  secondary: `bg-paper text-ink hover:bg-sand-100 ${PRESS} ${RIPPLE}`,
  ghost: "bg-transparent text-slate-700 hover:bg-slate-100",
  danger: `bg-buoy-500 text-white hover:bg-buoy-700 ${PRESS} ${RIPPLE}`,
};

const sizeStyles: Record<ButtonSize, string> = {
  xs: "h-7 px-3 text-xs",
  sm: "h-8 px-3 text-sm",
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-6 text-base",
  icon: "h-10 w-10 p-0",
  "icon-sm": "h-8 w-8 p-0",
};

export function buttonClasses(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  className?: string,
): string {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-[background-color,translate,box-shadow] duration-100",
    "focus-visible:ring-2 focus-visible:ring-wave-500 focus-visible:ring-offset-2 focus-visible:outline-none",
    "disabled:cursor-not-allowed disabled:opacity-60",
    variantStyles[variant],
    sizeStyles[size],
    className,
  );
}
