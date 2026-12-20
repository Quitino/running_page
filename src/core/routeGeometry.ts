export type Coordinate = [number, number];

export const MAX_ROUTE_GAP_METERS = 500;

export function haversine(a: Coordinate, b: Coordinate): number {
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const v =
    sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;
  return 6371000 * 2 * Math.atan2(Math.sqrt(v), Math.sqrt(1 - v));
}

export function splitRouteAtGaps(points: Coordinate[]): Coordinate[][] {
  const segments: Coordinate[][] = [];
  let segment: Coordinate[] = [];
  for (const point of points) {
    if (
      segment.length &&
      haversine(segment[segment.length - 1], point) > MAX_ROUTE_GAP_METERS
    ) {
      segments.push(segment);
      segment = [];
    }
    segment.push(point);
  }
  if (segment.length) segments.push(segment);
  return segments;
}
