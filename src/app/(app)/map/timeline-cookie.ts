/** Remembers whether the map's timeline dock was left open; it starts closed. */
export const TIMELINE_OPEN_COOKIE = "map_timeline_open";

export function rememberTimelineOpen(open: boolean) {
  document.cookie = `${TIMELINE_OPEN_COOKIE}=${open ? "1" : "0"}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
}
