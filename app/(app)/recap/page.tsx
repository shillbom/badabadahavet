import type { Metadata } from "next";
import { NOINDEX } from "@/lib/seo";
import RequireAuth from "@/components/RequireAuth";
import RecapPage from "@/views/RecapPage";

export const metadata: Metadata = NOINDEX;

export default function Page() {
  return (
    <RequireAuth>
      <RecapPage />
    </RequireAuth>
  );
}
