import L from "leaflet";
import type { PlaceWithTemp } from "@/lib/types";
import type { PinRing } from "./types";
import { clusterHtml, dropPinHtml } from "./pinMarkup";

// ── Recency tint ──────────────────────────────────────────────────────────
// A place's pin fades from full blue (swum within the last week) toward grey
// (no swim for ~two months, or never), so the map reads activity at a glance.
// The white temperature label stays legible across the whole range. Pins are
// water drops (see pinMarkup.ts); the tint is the drop's gradient.
const FRESH_MS = 7 * 24 * 60 * 60 * 1000; // ≤ 1 week → full colour
const STALE_MS = 60 * 24 * 60 * 60 * 1000; // ≥ ~2 months → fully grey

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export const PIN_SIZE = 28;
export const PIN_TAIL = 12;
export const PIN_TOTAL = PIN_SIZE + PIN_TAIL;

const ACTIVE_SIZE = 32;
const ACTIVE_TAIL = 14;
const ACTIVE_TOTAL = ACTIVE_SIZE + ACTIVE_TAIL;

/** 1 = swum recently (full colour) … 0 = long stale / never swum (grey). */
export function recencyFactor(lastSwimAt?: number): number {
  if (!lastSwimAt) return 0;
  const age = Date.now() - lastSwimAt;
  if (age <= FRESH_MS) return 1;
  if (age >= STALE_MS) return 0;
  return 1 - (age - FRESH_MS) / (STALE_MS - FRESH_MS);
}

type RGB = [number, number, number];
const GREY_TOP: RGB = [0x6b, 0x72, 0x80]; // grey-500
const GREY_BOTTOM: RGB = [0x37, 0x41, 0x51]; // grey-700
const BLUE_TEMP_TOP: RGB = [0x02, 0x84, 0xc7];
const BLUE_TEMP_BOTTOM: RGB = [0x07, 0x59, 0x85];
const BLUE_PLAIN_TOP: RGB = [0x01, 0x9e, 0xea];
const BLUE_PLAIN_BOTTOM: RGB = [0x06, 0x56, 0x84];

/** Channel-wise blend from grey `a` to blue `b` at freshness `t` (0..1). */
function mix(a: RGB, b: RGB, t: number): string {
  const c = (i: number) => Math.round(a[i] + (b[i] - a[i]) * t);
  return `rgb(${c(0)},${c(1)},${c(2)})`;
}

/** Pin/cluster gradient stops for a given freshness (0..1). */
export function recencyColours(hasTemp: boolean, factor: number) {
  const top = mix(GREY_TOP, hasTemp ? BLUE_TEMP_TOP : BLUE_PLAIN_TOP, factor);
  const bottom = mix(
    GREY_BOTTOM,
    hasTemp ? BLUE_TEMP_BOTTOM : BLUE_PLAIN_BOTTOM,
    factor,
  );
  return { top, bottom, bg: `linear-gradient(135deg,${top},${bottom})` };
}

const PIN_SHADOW = "rgba(11,72,109,0.4)";
const ACTIVE_SHADOW = "rgba(194,65,12,0.45)";

// Cache pins keyed by temp, ring, freshness bucket and own-spot badge so we
// don't rebuild an icon for every marker on every render. Every part of the
// key is bounded (rounded temps, a handful of borders, 9 buckets, the one
// signed-in user's emoji), so the cache stays small.
const pinIconCache = new Map<string, L.DivIcon>();

export function pinIcon(
  temp: number | null,
  ring: PinRing | null,
  factor = 1,
  badge: string | null = null,
): L.DivIcon {
  // Bucket freshness into 9 steps so the icon cache stays bounded (and pins
  // don't churn an icon for every millisecond of age).
  const bucket = Math.round(factor * 8);
  const hasTemp = temp != null;
  const key = `${hasTemp ? Math.round(temp) : "plain"}|${ring?.id ?? "none"}|${bucket}|${badge ?? ""}`;
  const cached = pinIconCache.get(key);
  if (cached) return cached;
  const { top, bottom } = recencyColours(hasTemp, bucket / 8);
  const icon = L.divIcon({
    className: hasTemp ? "swim-pin-temp" : "swim-pin",
    iconSize: [PIN_SIZE, PIN_TOTAL],
    iconAnchor: [PIN_SIZE / 2, PIN_TOTAL],
    popupAnchor: [0, -PIN_SIZE],
    html: dropPinHtml({
      size: PIN_SIZE,
      tail: PIN_TAIL,
      top,
      bottom,
      // The gradient only varies with temp-vs-plain and the bucket.
      gradientId: `swim-drop-${hasTemp ? "t" : "p"}${bucket}`,
      shadow: PIN_SHADOW,
      border: 2,
      ring,
      badge,
      content: hasTemp ? `${Math.round(temp)}°` : undefined,
    }),
  });
  pinIconCache.set(key, icon);
  return icon;
}

// `factor` is the freshness of the most-recently-swum child, so a cluster
// greys out only once *all* its places are stale.
export function clusterIconHtml(
  count: number,
  avgTemp: number | null,
  factor: number,
): string {
  return clusterHtml(count, avgTemp, recencyColours(false, factor).bg);
}

// The focused / being-picked place: an orange drop that plops in and splashes
// when it mounts. Focused pins are pulled out of the cluster group, so the
// element is created fresh on every focus and the animation replays.
export const activePlaceIcon = L.divIcon({
  className: "swim-pin-active",
  iconSize: [ACTIVE_SIZE, ACTIVE_TOTAL],
  iconAnchor: [ACTIVE_SIZE / 2, ACTIVE_TOTAL],
  popupAnchor: [0, -ACTIVE_SIZE],
  html: dropPinHtml({
    size: ACTIVE_SIZE,
    tail: ACTIVE_TAIL,
    top: "#fbbf24",
    bottom: "#f97316",
    gradientId: "swim-drop-active",
    shadow: ACTIVE_SHADOW,
    border: 3,
    splash: true,
  }),
});

export const newSwimIcon = L.divIcon({
  className: "swim-pin-new",
  iconSize: [ACTIVE_SIZE, ACTIVE_TOTAL],
  iconAnchor: [ACTIVE_SIZE / 2, ACTIVE_TOTAL],
  popupAnchor: [0, -ACTIVE_SIZE],
  html: dropPinHtml({
    size: ACTIVE_SIZE,
    tail: ACTIVE_TAIL,
    top: "#fbbf24",
    bottom: "#f97316",
    gradientId: "swim-drop-active",
    shadow: ACTIVE_SHADOW,
    border: 3,
    content: "+",
    contentSize: 22,
    splash: true,
  }),
});

export const userLocationIcon = L.divIcon({
  className: "swim-me",
  iconSize: [18, 18],
  iconAnchor: [9, 9],
  html: `<div style="
    position: relative; width: 18px; height: 18px;
  ">
    <div style="
      position: absolute; inset: 0; border-radius: 50%;
      background: #2563eb; border: 3px solid white;
      box-shadow: 0 0 0 2px rgba(37,99,235,0.35), 0 4px 10px rgba(37,99,235,0.4);
    "></div>
  </div>`,
});

/** Same dot with an expanding pulse ring — shown while a fresh GPS fix is
 *  in flight so the map signals "locating" without a toast. */
export const userLocationIconLocating = L.divIcon({
  className: "swim-me swim-me-locating",
  iconSize: [18, 18],
  iconAnchor: [9, 9],
  html: `<div style="
    position: relative; width: 18px; height: 18px;
  ">
    <div style="
      position: absolute; inset: -6px; border-radius: 50%;
      border: 2px solid rgba(37,99,235,0.6);
      animation: swim-me-pulse 1.4s ease-out infinite;
    "></div>
    <div style="
      position: absolute; inset: 0; border-radius: 50%;
      background: #2563eb; border: 3px solid white;
      box-shadow: 0 0 0 2px rgba(37,99,235,0.35), 0 4px 10px rgba(37,99,235,0.4);
    "></div>
  </div>`,
});

/** Returns true only when a place has a numeric temp that is ≤ 7 days old. */
export function hasFreshTemp(
  p: PlaceWithTemp,
): p is PlaceWithTemp & { waterTemp: number; waterTempAt: number } {
  if (typeof p.waterTemp !== "number") return false;
  if (!p.waterTempAt) return false;
  return Date.now() - p.waterTempAt <= WEEK_MS;
}
