"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n";
import { goBack } from "@/lib/navHistory";

/** The standard round page-header back button. Pops history after an in-app
 *  navigation, otherwise goes to `fallback` (see lib/navHistory) — a visitor
 *  who landed here from search has no history to pop. `onClick` overrides
 *  (e.g. sheet variants that close instead of navigating). */
export default function BackButton({
  onClick,
  fallback = "/",
}: {
  onClick?: () => void;
  fallback?: string;
}) {
  const router = useRouter();
  const t = useT();
  return (
    <button
      // Without an explicit type, a button inside a <form> is type="submit" —
      // on LogSessionPage that made "back" log the swim instead of leaving.
      type="button"
      onClick={onClick ?? (() => goBack(router, fallback))}
      className="paper-press rounded-full border border-ink/20 bg-paper p-2 shadow-[1px_2px_0_0_rgb(12_47_74/0.12)]"
      aria-label={t("common.back")}
    >
      <ArrowLeft className="h-4 w-4" />
    </button>
  );
}
