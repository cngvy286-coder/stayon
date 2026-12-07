/** How close to the top / bottom edge (px) a dragged task starts scrolling the page. */
export const AUTO_SCROLL_EDGE = 80;
/** Fastest scroll (px per animation frame), reached at the very edge. */
export const AUTO_SCROLL_MAX = 18;

/**
 * Page scroll per frame while dragging a task (Task 10.4): negative = up, positive = down, 0 in the
 * middle of the screen. Grows smoothly as the pointer gets closer to the edge, so on a phone, where
 * the columns are stacked, the user can reach "Xong" without letting go.
 */
export function autoScrollSpeed(
  pointerY: number,
  viewportHeight: number,
  edge = AUTO_SCROLL_EDGE,
  max = AUTO_SCROLL_MAX,
): number {
  if (viewportHeight <= 0) return 0;
  const size = Math.min(edge, viewportHeight / 4);
  if (pointerY < size) {
    return -Math.round(max * Math.min(1, (size - pointerY) / size));
  }
  if (pointerY > viewportHeight - size) {
    return Math.round(max * Math.min(1, (pointerY - (viewportHeight - size)) / size));
  }
  return 0;
}
