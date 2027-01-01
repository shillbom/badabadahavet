import type { Metadata } from "next";
import { publicPage } from "@/lib/seo";
import MapPage from "@/views/MapPage";

export const metadata: Metadata = publicPage("/");

export default function Page() {
  return <MapPage />;
}
