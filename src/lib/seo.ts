import type { Metadata } from "next";

/**
 * Per-route indexing metadata. Kept out of the root layout on purpose:
 * Next merges metadata down the tree, so anything URL-specific set there
 * (a canonical, og:url) silently applies to every page that doesn't override
 * it — which is how /about, /leaderboard and /privacy all ended up
 * canonicalised to "/".
 */

/** A public, indexable page: its own canonical (resolved against
 *  `metadataBase`, i.e. https://badligan.club) plus an optional title and
 *  description. Server-rendered text is Swedish by design (see i18n notes). */
export function publicPage(
  path: string,
  extra: { title?: string; description?: string } = {},
): Metadata {
  return { ...extra, alternates: { canonical: path } };
}

/**
 * The sign-in-only routes render an empty shell for a crawler (RequireAuth
 * renders nothing until Firebase Auth resolves, then client-redirects a guest
 * to /login). Googlebot follows that JS redirect and files the URL under
 * "Page with redirect"; telling it up front not to index them keeps them out
 * of Search Console's error buckets. `follow` stays on so links still count.
 */
export const NOINDEX: Metadata = { robots: { index: false, follow: true } };
