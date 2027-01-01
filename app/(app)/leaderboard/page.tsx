import type { Metadata } from "next";
import { publicPage } from "@/lib/seo";
import LeaderboardPage from "@/views/LeaderboardPage";

export const metadata: Metadata = publicPage("/leaderboard", {
  title: "Topplista – Badligan",
  description:
    "Årets topplista i Badligan: vem har badat mest, samlat flest badplatser och tagit flest poäng?",
});

export default function Page() {
  return <LeaderboardPage />;
}
