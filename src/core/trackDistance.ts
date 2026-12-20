export function trackDistanceBand(distance: number): number {
  if (distance >= 10000) return 2;
  if (distance >= 5000) return 1;
  if (distance >= 3000) return 0;
  return -1;
}

export function trackDistanceColor(distance: number): string {
  const band = trackDistanceBand(distance);
  return band === 2 ? '#ef4444' : band === 1 ? '#eab308' : '#4dd2ff';
}
