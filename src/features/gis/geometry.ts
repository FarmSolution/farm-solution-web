import type { Boundary } from "@/lib/api";

const EARTH_RADIUS = 6378137;
const rad = (degrees: number) => (degrees * Math.PI) / 180;

export function polygons(boundary: Boundary): number[][][][] {
  return boundary.type === "Polygon" ? [boundary.coordinates] : boundary.coordinates;
}

export function fromPolygons(parts: number[][][][]): Boundary | null {
  if (parts.length === 0) return null;
  return parts.length === 1 ? { type: "Polygon", coordinates: parts[0] } : { type: "MultiPolygon", coordinates: parts };
}

/**
 * Drops a vertex that repeats the one before it. Editing tools read the zero-length edge as the
 * outline crossing itself, and refuse every vertex move on it.
 */
export function withoutRepeatedPoints(ring: number[][]) {
  return ring.filter((point, i) => i === 0 || point[0] !== ring[i - 1][0] || point[1] !== ring[i - 1][1]);
}

function ringArea(ring: number[][]) {
  let area = 0;
  for (let i = 0; i < ring.length; i++) {
    const [lon1, lat1] = ring[i];
    const [lon2, lat2] = ring[(i + 1) % ring.length];
    area += rad(lon2 - lon1) * (2 + Math.sin(rad(lat1)) + Math.sin(rad(lat2)));
  }
  return Math.abs((area * EARTH_RADIUS * EARTH_RADIUS) / 2);
}

function distance([lon1, lat1]: number[], [lon2, lat2]: number[]) {
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.sqrt(a));
}

// Spherical approximations for live feedback; the API's geodesic area is the stored value.
export function approximateHectares(boundary: Boundary) {
  const squareMetres = polygons(boundary).reduce(
    (total, [outer, ...holes]) => total + ringArea(outer) - holes.reduce((sum, hole) => sum + ringArea(hole), 0),
    0,
  );
  return squareMetres / 10_000;
}

export function perimeterMetres(boundary: Boundary) {
  return polygons(boundary).reduce(
    (total, [outer]) => total + outer.slice(1).reduce((sum, point, i) => sum + distance(outer[i], point), 0),
    0,
  );
}

export function vertexCount(boundary: Boundary) {
  // GeoJSON rings repeat their first point at the end.
  return polygons(boundary).reduce((total, [outer]) => total + Math.max(outer.length - 1, 0), 0);
}

export function formatHectares(value: number | string) {
  return Number(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatDistance(metres: number) {
  return metres >= 1000 ? `${(metres / 1000).toFixed(2)} km` : `${Math.round(metres)} m`;
}
