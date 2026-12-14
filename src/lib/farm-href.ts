/** A page of one farm; every farm page lives under its id so links can be shared. */
export function farmHref(farmId: number | string, path = "/map") {
  return `/farms/${farmId}${path}`;
}
