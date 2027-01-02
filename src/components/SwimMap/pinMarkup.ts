// Pure HTML/SVG builders for the map's water-drop pins and cluster badges.
// Kept free of Leaflet (which touches `window` on import) so the markup can
// be unit-tested in the node test environment; pinUtils.ts wraps these in
// cached L.divIcons.

// Ink shade (wave-900) for shadows and outlines, matching the paper-and-ink
// styling elsewhere in the app.
const INK = "11,72,109";

/** Escapes text for use inside HTML/attribute markup. The own-spot emoji is
 *  user-chosen profile data, so it must never be injected raw. */
export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const f = (n: number) => Number(n.toFixed(2));

/**
 * SVG path of a water drop: a circle of radius `r` centred at (`cx`, `cy`)
 * whose two tangent lines meet in a point at (`cx`, `tipY`). Using the exact
 * tangent points keeps the sides flush with the round head at any size.
 */
export function dropPath(
  cx: number,
  cy: number,
  r: number,
  tipY: number,
): string {
  const d = tipY - cy;
  const ty = (r * r) / d;
  const tx = r * Math.sqrt(1 - (r / d) ** 2);
  return `M${f(cx)} ${f(tipY)}L${f(cx + tx)} ${f(cy + ty)}A${f(r)} ${f(r)} 0 1 0 ${f(cx - tx)} ${f(cy + ty)}Z`;
}

export type DropPinOptions = {
  /** Width of the drop's round head (and of the icon box). */
  size: number;
  /** Extra height below the head for the drop's point. */
  tail: number;
  /** Gradient stops, top-left → bottom-right. */
  top: string;
  bottom: string;
  /** Unique per distinct look: used for the SVG gradient id. Pins with the
   *  same look may share an id safely since their definitions are identical. */
  gradientId: string;
  /** rgba() drop shadow under the pin. */
  shadow: string;
  /** White outline width. */
  border: number;
  /** Text drawn in the head (e.g. the water temperature). Must be safe HTML. */
  content?: string;
  contentSize?: number;
  /** The last swimmer's border, drawn as a coloured ring plus glow. */
  ring?: { ring: string; glow: string } | null;
  /** The current user's emoji, shown as a small badge on their own spots. */
  badge?: string | null;
  /** Plays the drop-in + splash ripples when the element mounts. */
  splash?: boolean;
};

/**
 * A water-drop pin. The drop's point sits at the bottom-centre of the icon box
 * (iconAnchor = [size/2, size + tail]) so it lands exactly on the lat/lng; the
 * ring, badge and ripples overflow the box visually without moving the anchor.
 */
export function dropPinHtml(o: DropPinOptions): string {
  const total = o.size + o.tail;
  const cx = o.size / 2;
  // Inset the head so the white outline (and the wider ring behind it) fit.
  const r = o.size / 2 - o.border / 2 - 1;
  const cy = cx;
  const path = dropPath(cx, cy, r, total - 1.5);
  const ringStroke = o.ring
    ? `<path d="${path}" fill="none" stroke="${o.ring.ring}" stroke-width="${o.border + 5}" stroke-linejoin="round"/>`
    : "";
  const glow = o.ring ? `drop-shadow(0 0 5px ${o.ring.glow}) ` : "";
  // Plain drops get a highlight and a little wave so they read as water; a
  // drop with a label (temperature, "+") stays clean behind the text.
  const sx = f(cx - r * 0.38);
  const sy = f(cy - r * 0.42);
  const wy = cy + r * 0.32;
  const ww = r * 0.32;
  const wx = cx - ww * 1.5;
  const decor = o.content
    ? ""
    : `<ellipse cx="${sx}" cy="${sy}" rx="${f(r * 0.3)}" ry="${f(r * 0.17)}" transform="rotate(-35 ${sx} ${sy})" fill="white" opacity="0.5"/>` +
      `<path d="M${f(wx)} ${f(wy)}q${f(ww / 2)} ${f(-ww / 2)} ${f(ww)} 0t${f(ww)} 0t${f(ww)} 0" fill="none" stroke="white" stroke-width="1.6" stroke-linecap="round" opacity="0.75"/>`;
  const content = o.content
    ? `<div style="position:absolute;left:0;top:0;width:${o.size}px;height:${o.size}px;display:flex;align-items:center;justify-content:center;color:white;font-weight:900;font-size:${o.contentSize ?? 14}px;line-height:1;text-shadow:0 1px 1px rgba(${INK},0.45);">${o.content}</div>`
    : "";
  const badge = o.badge
    ? `<div class="swim-pin-badge" style="position:absolute;top:-5px;right:-8px;width:17px;height:17px;border-radius:50%;background:#fffdf7;display:flex;align-items:center;justify-content:center;font-size:11px;line-height:1;box-shadow:0 0 0 1.5px rgba(${INK},0.8),0 1px 3px rgba(${INK},0.35);">${escapeHtml(o.badge)}</div>`
    : "";
  const splash = o.splash
    ? `<div class="swim-pin-splash" style="position:absolute;left:50%;bottom:0;width:0;height:0;">
        <span></span><span></span>
      </div>`
    : "";
  return `<div class="swim-drop${o.splash ? " swim-drop-splash" : ""}" style="position:relative;width:${o.size}px;height:${total}px;font-family:var(--font-display);">
    ${splash}
    <div class="swim-drop-body" style="position:absolute;inset:0;">
      <svg width="${o.size}" height="${total}" viewBox="0 0 ${o.size} ${total}" style="position:absolute;left:0;top:0;overflow:visible;filter:${glow}drop-shadow(0 3px 4px ${o.shadow});">
        <defs><linearGradient id="${o.gradientId}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${o.top}"/><stop offset="1" stop-color="${o.bottom}"/></linearGradient></defs>
        ${ringStroke}
        <path d="${path}" fill="url(#${o.gradientId})" stroke="white" stroke-width="${o.border}" stroke-linejoin="round"/>
        ${decor}
      </svg>
      ${content}
      ${badge}
    </div>
  </div>`;
}

// Cluster badge: a round "puddle" with a faint ripple ring, the child count,
// plus the average of any fresh temps below it.
export function clusterHtml(
  count: number,
  avgTemp: number | null,
  bg: string,
): string {
  const size = 40;
  const tempPill =
    avgTemp != null
      ? `<div style="position:absolute;bottom:-7px;left:50%;transform:translateX(-50%);
           background:#0284c7;color:white;font-size:11px;font-weight:700;line-height:1;
           padding:2px 6px;border-radius:8px;border:1.5px solid white;white-space:nowrap;
           box-shadow:0 1px 3px rgba(${INK},0.5);">💧 ${Math.round(avgTemp)}°</div>`
      : "";
  return `<div style="position:relative;width:${size}px;height:${size}px;font-family:var(--font-display);">
    <div style="width:${size}px;height:${size}px;border-radius:50%;
      display:flex;align-items:center;justify-content:center;
      background:${bg};color:white;
      font-weight:900;font-size:20px;border:2px solid white;
      text-shadow:0 1px 1px rgba(${INK},0.45);
      box-shadow:0 0 0 4px rgba(255,255,255,0.45),0 0 0 5.5px rgba(1,158,234,0.35),0 3px 8px rgba(${INK},0.45);">${count}</div>
    ${tempPill}
  </div>`;
}
