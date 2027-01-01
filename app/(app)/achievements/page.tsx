import type { Metadata } from "next";
import { NOINDEX } from "@/lib/seo";
import RequireAuth from "@/components/RequireAuth";
import AchievementsPage from "@/views/AchievementsPage";

export const metadata: Metadata = NOINDEX;

export default function Page() {
  return (
    <RequireAuth>
      <AchievementsPage />
    </RequireAuth>
  );
}
