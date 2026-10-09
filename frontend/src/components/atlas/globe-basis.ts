/** Camera axes for an orthographic view, in degrees. Compute once per frame. */
export function globeBasis(longitude: number, latitude: number) {
  const lon = longitude * Math.PI / 180, lat = latitude * Math.PI / 180;
  const cosLon = Math.cos(lon), sinLon = Math.sin(lon);
  const cosLat = Math.cos(lat), sinLat = Math.sin(lat);
  return {
    east: [-sinLon, cosLon, 0] as const,
    north: [-sinLat * cosLon, -sinLat * sinLon, cosLat] as const,
    forward: [cosLat * cosLon, cosLat * sinLon, sinLat] as const,
  };
}
