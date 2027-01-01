/**
 * The year recap — the pure half of src/views/RecapPage.tsx.
 *
 * Everything the story slides show is computed here in one pass from the
 * user's own swims, so the view stays presentation-only and the picking rules
 * (which photos make the highlight reel, which year opens by default) are
 * unit-tested. Nothing here reads the community feed: a recap is about *you*.
 */

import { longestStreakInYear } from "./streak";
import type { SessionDoc } from "./types";

export type YearRecap = {
  year: number;
  /** The year's swims, oldest first. */
  sessions: SessionDoc[];
  totalSwims: number;
  totalPoints: number;
  /** Distinct calendar days with at least one swim. */
  swimDays: number;
  uniquePlaces: number;
  /** Swims that were the user's first ever at that spot. */
  newPlaces: number;
  winterSwims: number;
  /** Distinct country codes swum in (abroad and home). */
  countries: string[];
  photoCount: number;
  /** Swim count per month, Jan..Dec. */
  monthCounts: number[];
  bestMonth: { month: number; count: number } | null;
  favourite: {
    placeId: string;
    name: string;
    count: number;
    /** A photo taken there, if any — the slide's backdrop. */
    photo: SessionDoc | null;
  } | null;
  first: SessionDoc | null;
  last: SessionDoc | null;
  /** The swim with the lowest recorded water temperature. */
  coldest: SessionDoc | null;
  longestStreak: number;
  /** Most common weekday (0 = Sunday, JS convention). */
  weekday: { day: number; count: number } | null;
  /** The photo reel: up to HIGHLIGHT_COUNT photo swims, oldest first. */
  highlights: SessionDoc[];
  /** Photos for the closing mosaic, oldest first. */
  mosaic: SessionDoc[];
};

export const HIGHLIGHT_COUNT = 6;
export const MOSAIC_COUNT = 9;

function inYear(ts: number, year: number): boolean {
  return new Date(ts).getFullYear() === year;
}

function reactionCount(s: SessionDoc): number {
  let n = 0;
  for (const v of Object.values(s.reactions ?? {})) {
    n += Array.isArray(v) ? v.length : Object.keys(v ?? {}).length;
  }
  return n;
}

/**
 * How "highlight-worthy" a photo swim is. Reactions say friends loved it; a
 * note, a brand-new spot or a winter dip usually means a story behind it.
 */
export function highlightScore(s: SessionDoc): number {
  return (
    reactionCount(s) +
    (s.note?.trim() ? 0.6 : 0) +
    (s.isUniqueForUser ? 0.5 : 0) +
    (s.isWinter ? 0.5 : 0)
  );
}

/**
 * Pick up to `n` photo swims for a highlight reel.
 *
 * Best-scored first, but spread out: a first pass takes at most one photo
 * per month *and* per spot, a second relaxes the spot rule, a third takes
 * anything left. So a summer of daily dips at the same jetty still yields a
 * reel that walks through the year instead of six shots of one pier. The
 * result is chronological — the reel plays as a story.
 */
export function pickHighlights(
  sessions: SessionDoc[],
  n: number,
): SessionDoc[] {
  const withPhoto = sessions.filter((s) => s.photoUrl);
  const ranked = withPhoto.toSorted(
    (a, b) =>
      highlightScore(b) - highlightScore(a) ||
      a.date - b.date ||
      a.id.localeCompare(b.id),
  );
  const picked: SessionDoc[] = [];
  const taken = new Set<string>();
  const months = new Set<number>();
  const places = new Set<string>();

  const pass = (ok: (s: SessionDoc) => boolean) => {
    for (const s of ranked) {
      if (picked.length >= n) return;
      if (taken.has(s.id) || !ok(s)) continue;
      picked.push(s);
      taken.add(s.id);
      months.add(new Date(s.date).getMonth());
      places.add(s.placeId);
    }
  };
  pass(
    (s) => !months.has(new Date(s.date).getMonth()) && !places.has(s.placeId),
  );
  pass((s) => !months.has(new Date(s.date).getMonth()));
  pass(() => true);

  return picked.toSorted((a, b) => a.date - b.date);
}

/** Index and value of the first maximum of a count array, or null if all 0. */
function argMax<K extends string>(
  counts: number[],
  key: K,
): ({ count: number } & Record<K, number>) | null {
  let best = -1;
  counts.forEach((c, i) => {
    if (c > 0 && (best < 0 || c > counts[best])) best = i;
  });
  if (best < 0) return null;
  return { [key]: best, count: counts[best] } as { count: number } & Record<
    K,
    number
  >;
}

/** Build the whole recap for `year` from the user's own swims (any years). */
export function buildYearRecap(all: SessionDoc[], year: number): YearRecap {
  const sessions = all
    .filter((s) => inYear(s.date, year))
    .toSorted((a, b) => a.date - b.date);

  let totalPoints = 0;
  let winterSwims = 0;
  let newPlaces = 0;
  let photoCount = 0;
  let coldest: SessionDoc | null = null;
  const days = new Set<string>();
  const countries = new Set<string>();
  const monthCounts = Array.from({ length: 12 }, () => 0);
  const weekdayCounts = Array.from({ length: 7 }, () => 0);
  const placeCounts = new Map<string, { name: string; count: number }>();

  for (const s of sessions) {
    const d = new Date(s.date);
    totalPoints += s.points;
    if (s.isWinter) winterSwims++;
    if (s.isUniqueForUser) newPlaces++;
    if (s.photoUrl) photoCount++;
    if (s.country) countries.add(s.country);
    if (
      typeof s.waterTemp === "number" &&
      Number.isFinite(s.waterTemp) &&
      (coldest === null || s.waterTemp < (coldest.waterTemp ?? Infinity))
    ) {
      coldest = s;
    }
    days.add(`${d.getMonth()}-${d.getDate()}`);
    monthCounts[d.getMonth()]++;
    weekdayCounts[d.getDay()]++;
    const cur = placeCounts.get(s.placeId) ?? { name: s.placeName, count: 0 };
    cur.count++;
    cur.name = s.placeName; // newest name wins (sessions are oldest-first)
    placeCounts.set(s.placeId, cur);
  }

  const bestMonth = argMax(monthCounts, "month");
  const weekday = argMax(weekdayCounts, "day");

  let favourite: YearRecap["favourite"] = null;
  for (const [placeId, { name, count }] of placeCounts) {
    if (!favourite || count > favourite.count) {
      favourite = { placeId, name, count, photo: null };
    }
  }
  if (favourite) {
    const id = favourite.placeId;
    favourite.photo =
      pickHighlights(
        sessions.filter((s) => s.placeId === id),
        1,
      )[0] ?? null;
  }

  return {
    year,
    sessions,
    totalSwims: sessions.length,
    totalPoints,
    swimDays: days.size,
    uniquePlaces: placeCounts.size,
    newPlaces,
    winterSwims,
    countries: [...countries].toSorted(),
    photoCount,
    monthCounts,
    bestMonth,
    favourite,
    first: sessions[0] ?? null,
    last: sessions.at(-1) ?? null,
    coldest,
    longestStreak: longestStreakInYear(
      sessions.map((s) => s.date),
      year,
    ),
    weekday,
    highlights: pickHighlights(sessions, HIGHLIGHT_COUNT),
    mosaic: pickHighlights(sessions, MOSAIC_COUNT),
  };
}

/**
 * Which year the recap opens on. Early in a year (Jan–Feb) — recap season —
 * the year that just ended is the interesting one, as long as there are
 * swims in it; so is it whenever the current year has none yet.
 */
export function defaultRecapYear(dates: number[], now = Date.now()): number {
  const current = new Date(now).getFullYear();
  const hasPrev = dates.some((d) => inYear(d, current - 1));
  if (!hasPrev) return current;
  const early = new Date(now).getMonth() <= 1;
  const hasCurrent = dates.some((d) => inYear(d, current));
  return early || !hasCurrent ? current - 1 : current;
}
