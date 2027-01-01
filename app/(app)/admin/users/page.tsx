import type { Metadata } from "next";
import { NOINDEX } from "@/lib/seo";
import RequireAuth from "@/components/RequireAuth";
import AdminUsersPage from "@/views/AdminUsersPage";

export const metadata: Metadata = NOINDEX;

export default function Page() {
  return (
    <RequireAuth>
      <AdminUsersPage />
    </RequireAuth>
  );
}
