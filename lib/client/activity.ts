"use client";

// Whether the person at this tab has done anything lately. Polling and
// heartbeats stop while nobody is there: a tab left open overnight used to
// keep calling the server every minute, which kept the database awake, and
// Replit bills the database for every hour it is awake.

let last = Date.now();
let wired = false;

function wire() {
  if (wired || typeof window === "undefined") return;
  wired = true;
  const mark = () => {
    last = Date.now();
  };
  for (const e of ["pointerdown", "pointermove", "keydown", "scroll", "touchstart", "wheel"]) {
    window.addEventListener(e, mark, { passive: true, capture: true });
  }
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) mark();
  });
}

/** True when the tab is hidden or nobody has touched it for `idleMs`. */
export function isAway(idleMs = 10 * 60_000): boolean {
  wire();
  if (typeof document !== "undefined" && document.hidden) return true;
  return Date.now() - last > idleMs;
}

/** Start listening now (call once from a component's effect). */
export function watchActivity(): void {
  wire();
}
