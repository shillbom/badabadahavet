import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  _resetNavHistory,
  goBack,
  hasInAppHistory,
  notePathname,
} from "./navHistory";

function router() {
  return { back: vi.fn(), replace: vi.fn() };
}

describe("goBack", () => {
  beforeEach(() => _resetNavHistory());

  it("goes to the fallback when the visitor landed directly on the page", () => {
    notePathname("/spot/abc");
    const r = router();
    goBack(r, "/");
    expect(r.back).not.toHaveBeenCalled();
    expect(r.replace).toHaveBeenCalledWith("/");
  });

  it("pops history after an in-app navigation", () => {
    notePathname("/");
    notePathname("/spot/abc");
    expect(hasInAppHistory()).toBe(true);
    const r = router();
    goBack(r);
    expect(r.back).toHaveBeenCalled();
  });

  it("falls back again once back at the landing page", () => {
    notePathname("/");
    notePathname("/spot/abc");
    goBack(router());
    notePathname("/"); // the pop lands here
    const r = router();
    goBack(r, "/");
    expect(r.replace).toHaveBeenCalledWith("/");
  });

  it("ignores re-renders of the same path", () => {
    notePathname("/about");
    notePathname("/about");
    expect(hasInAppHistory()).toBe(false);
  });
});
