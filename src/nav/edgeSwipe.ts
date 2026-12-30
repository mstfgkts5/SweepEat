// iPhone "swipe from the left edge to go back". iOS gives this to apps with native screens;
// Kaydırak's screens live inside one web view, so the gesture is recognised here (December 2026).

export const EDGE_WIDTH = 28; // px from the left edge where the swipe has to start
export const MIN_DISTANCE = 70; // px to the right before it counts

type Point = { x: number; y: number };

// A back swipe starts at the left edge and moves mostly to the right. Pure.
export const isBackSwipe = (start: Point, end: Point): boolean => {
  if (start.x > EDGE_WIDTH) return false;
  const dx = end.x - start.x;
  const dy = Math.abs(end.y - start.y);
  return dx >= MIN_DISTANCE && dy <= dx * 0.6;
};

// Calls onBack when the user swipes in from the left edge. Returns a function that stops it.
export const listenForEdgeSwipe = (onBack: () => void): (() => void) => {
  let start: Point | null = null;
  const down = (e: TouchEvent) => {
    const t = e.touches[0];
    start = e.touches.length === 1 && t.clientX <= EDGE_WIDTH ? { x: t.clientX, y: t.clientY } : null;
  };
  const up = (e: TouchEvent) => {
    const t = e.changedTouches[0];
    if (start && t && isBackSwipe(start, { x: t.clientX, y: t.clientY })) onBack();
    start = null;
  };
  const cancel = () => {
    start = null;
  };
  window.addEventListener("touchstart", down, { passive: true });
  window.addEventListener("touchend", up, { passive: true });
  window.addEventListener("touchcancel", cancel, { passive: true });
  return () => {
    window.removeEventListener("touchstart", down);
    window.removeEventListener("touchend", up);
    window.removeEventListener("touchcancel", cancel);
  };
};
