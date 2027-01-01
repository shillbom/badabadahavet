import type { Metadata } from "next";
import { NOINDEX } from "@/lib/seo";
import RequireAuth from "@/components/RequireAuth";
import EditSwimPage from "@/views/EditSwimPage";

export const metadata: Metadata = NOINDEX;

export default function Page() {
  return (
    <RequireAuth>
      <EditSwimPage />
    </RequireAuth>
  );
}
