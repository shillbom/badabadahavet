import type { Metadata } from "next";
import { NOINDEX } from "@/lib/seo";
import RequireAuth from "@/components/RequireAuth";
import ProfilePage from "@/views/ProfilePage";

export const metadata: Metadata = NOINDEX;

export default function Page() {
  return (
    <RequireAuth>
      <ProfilePage />
    </RequireAuth>
  );
}
