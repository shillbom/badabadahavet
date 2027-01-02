/**
 * "Is there somewhere in *this app* to go back to?"
 *
 * `router.back()` pops the browser history, which for a visitor who landed
 * straight on a page — from a Google result, a shared link, a fresh PWA
 * launch — is either nothing (new tab: the button silently does nothing) or
 * the search page they came from (it throws them out of the app). So back
 * buttons only pop history after an in-app navigation has happened, and
 * otherwise go to a sensible parent route instead.
 *
 * Tracked in memory from AppBoot's pathname effect: a reload starts fresh,
 * which is the safe direction (the fallback route is always valid).
 */

let lastPath: string | null = null;
let depth = 0;
let popping = false;

/**
 * Record the current pathname (called on every route change). A change
 * caused by our own goBack() pops a level; any other change pushes one.
 * (The browser's own back button also reads as a push — it can only make us
 * over-count, and the worst case is then the old router.back() behaviour.)
 */
export function notePathname(pathname: string): void {
  if (lastPath !== null && pathname !== lastPath) {
    if (popping) depth = Math.max(0, depth - 1);
    else depth++;
    popping = false;
  }
  lastPath = pathname;
}

export function hasInAppHistory(): boolean {
  return depth > 0;
}

type BackRouter = { back: () => void; replace: (href: string) => void };

/** Back if we navigated here inside the app, else replace with `fallback`. */
export function goBack(router: BackRouter, fallback = "/"): void {
  if (depth > 0) {
    popping = true;
    router.back();
  } else {
    router.replace(fallback);
  }
}

/** Test hook. */
export function _resetNavHistory(): void {
  lastPath = null;
  depth = 0;
  popping = false;
}
