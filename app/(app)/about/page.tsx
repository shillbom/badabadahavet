import type { Metadata } from "next";
import { publicPage } from "@/lib/seo";
import AboutPage from "@/views/AboutPage";

export const metadata: Metadata = publicPage("/about", {
  title: "Om Badligan",
  description:
    "Vad Badligan är, hur poängen räknas och vem som ligger bakom den lilla, vänliga badtävlingen.",
});

export default function Page() {
  return <AboutPage />;
}
