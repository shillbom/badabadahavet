import type { Metadata } from "next";
import { publicPage } from "@/lib/seo";
import PrivacyPage from "@/views/PrivacyPage";

export const metadata: Metadata = publicPage("/privacy", {
  title: "Integritetspolicy – Badligan",
  description:
    "Hur Badligan hanterar dina uppgifter: vad som sparas, varför och hur du tar bort ditt konto.",
});

export default function Page() {
  return <PrivacyPage />;
}
