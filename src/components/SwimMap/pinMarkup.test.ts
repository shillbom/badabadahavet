import { describe, expect, it } from "vitest";
import { dropPath, dropPinHtml, escapeHtml } from "./pinMarkup";

const base = {
  size: 28,
  tail: 12,
  top: "#019eea",
  bottom: "#065684",
  gradientId: "g",
  shadow: "rgba(0,0,0,0.4)",
  border: 2,
};

describe("dropPath", () => {
  it("starts at the tip and meets the circle at its tangent points", () => {
    const d = dropPath(14, 14, 12, 38);
    expect(d.startsWith("M14 38L")).toBe(true);
    const nums = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
    // [tipX, tipY, rightX, rightY, r, r, 0, 1, 0, leftX, leftY]
    const [, , rx, ry, , , , , , lx, ly] = nums;
    // Both tangent points lie on the circle and mirror each other.
    expect(Math.hypot(rx - 14, ry - 14)).toBeCloseTo(12, 1);
    expect(lx).toBeCloseTo(28 - rx, 1);
    expect(ly).toBeCloseTo(ry, 5);
    // The tip-to-tangent line is perpendicular to the radius there.
    const dot = (rx - 14) * (14 - rx) + (ry - 14) * (38 - ry);
    expect(Math.abs(dot)).toBeLessThan(0.1);
  });
});

describe("dropPinHtml", () => {
  it("escapes the own-spot emoji badge", () => {
    const html = dropPinHtml({ ...base, badge: '<img src=x onerror="1">' });
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
  });

  it("only draws the ring, badge and splash when asked", () => {
    const plain = dropPinHtml(base);
    expect(plain).not.toContain("swim-pin-badge");
    expect(plain).not.toContain("swim-pin-splash");
    // Drop body + wave decoration.
    expect(plain.match(/<path /g)).toHaveLength(2);
    expect(plain).toContain("<ellipse");

    const full = dropPinHtml({
      ...base,
      badge: "🐳",
      splash: true,
      ring: { ring: "#f59e0b", glow: "rgba(245,158,11,0.6)" },
    });
    expect(full).toContain("🐳");
    expect(full).toContain("swim-pin-splash");
    // Ring + drop body + wave.
    expect(full.match(/<path /g)).toHaveLength(3);
  });

  it("keeps labelled drops clean behind the text", () => {
    const html = dropPinHtml({ ...base, content: "18°" });
    expect(html).toContain("18°");
    expect(html).not.toContain("<ellipse");
    expect(html.match(/<path /g)).toHaveLength(1);
  });
});

describe("escapeHtml", () => {
  it("leaves emoji alone", () => {
    expect(escapeHtml("🌊")).toBe("🌊");
  });
});
