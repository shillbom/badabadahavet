"use client";

import { useEffect } from "react";

/** What gets a ripple: the solid button variants (`tap-ripple-on`, added by
 *  buttonClasses), tappable list rows opting in with `data-ripple`, and the
 *  interactive paper cards. */
const RIPPLE_TARGET = ".tap-ripple-on, [data-ripple], .paper-press";

/**
 * Water ripples from the tap point on buttons and list rows.
 *
 * One delegated `pointerdown` listener for the whole app, mounted once in
 * AppBoot: no per-component state, no re-renders, and nothing on the
 * navigation path — the ripple is plain DOM that removes itself when its
 * animation ends. Skipped entirely under `prefers-reduced-motion`.
 */
export default function TapRipples() {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onDown = (e: PointerEvent) => {
      if (reduce.matches || e.button !== 0) return;
      const el = (e.target as Element | null)?.closest<HTMLElement>(
        RIPPLE_TARGET,
      );
      if (!el || el.matches(":disabled, [aria-disabled='true']")) return;
      spawnRipple(el, e.clientX, e.clientY);
    };
    document.addEventListener("pointerdown", onDown, { passive: true });
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);
  return null;
}

function spawnRipple(el: HTMLElement, x: number, y: number) {
  const rect = el.getBoundingClientRect();
  // The ripple needs a positioned parent to sit in. Promoting a static
  // element to `relative` doesn't move it, so it's safe to leave in place.
  if (getComputedStyle(el).position === "static") {
    el.style.position = "relative";
  }
  // A clipping layer that follows the element's rounded corners, so the
  // element itself never needs `overflow: hidden` (which would clip badges
  // or shadows that deliberately poke out).
  const clip = document.createElement("span");
  clip.className = "tap-ripple-clip";
  clip.setAttribute("aria-hidden", "true");
  const dot = document.createElement("span");
  dot.className = "tap-ripple";
  // Big enough to reach the farthest corner from the tap point.
  const size =
    2 *
    Math.hypot(
      Math.max(x - rect.left, rect.right - x),
      Math.max(y - rect.top, rect.bottom - y),
    );
  dot.style.width = dot.style.height = `${size}px`;
  dot.style.left = `${x - rect.left - size / 2}px`;
  dot.style.top = `${y - rect.top - size / 2}px`;
  clip.appendChild(dot);
  el.appendChild(clip);
  dot.addEventListener("animationend", () => clip.remove(), { once: true });
  // Belt and braces: if the animation never runs (element hidden mid-tap),
  // don't leave the layer behind.
  window.setTimeout(() => clip.remove(), 1000);
}
