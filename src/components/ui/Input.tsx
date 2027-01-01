import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "h-11 w-full rounded-xl border-2 border-ink/15 bg-paper px-3.5 text-sm",
      "placeholder:text-slate-400",
      "focus:border-ink focus:ring-2 focus:ring-sun-300 focus:outline-none",
      "disabled:cursor-not-allowed disabled:opacity-60",
      className,
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "w-full rounded-xl border-2 border-ink/15 bg-paper px-3.5 py-2.5 text-sm",
      "placeholder:text-slate-400",
      "focus:border-ink focus:ring-2 focus:ring-sun-300 focus:outline-none",
      className,
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export function Label({
  className,
  children,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn(
        "font-display text-base leading-none text-ink/80",
        className,
      )}
      {...props}
    >
      {children}
    </label>
  );
}
