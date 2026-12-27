// Free, self-managed geographical distance & bounding-box utilities (no paid APIs)

const EARTH_RADIUS_KM = 6371;
const KM_PER_DEG_LAT = 111.32;

/**
 * Checks whether latitude and longitude are finite valid coordinates.
 * Rejects null, undefined, NaN, out-of-range values, and uninitialized (0, 0).
 */
export const isValidCoordinates = (lat, lng) => {
  if (lat === null || lat === undefined || lng === null || lng === undefined || lat === '' || lng === '') {
    return false;
  }
  const numLat = Number(lat);
  const numLng = Number(lng);
  if (!Number.isFinite(numLat) || !Number.isFinite(numLng)) return false;
  if (numLat < -90 || numLat > 90 || numLng < -180 || numLng > 180) return false;
  if (numLat === 0 && numLng === 0) return false;
  return true;
};

/**
 * Calculates straight-line geographical distance in kilometers using the Haversine formula.
 */
export const calculateHaversineKm = (lat1, lng1, lat2, lng2) => {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const rLat1 = Number(lat1);
  const rLng1 = Number(lng1);
  const rLat2 = Number(lat2);
  const rLng2 = Number(lng2);

  const dLat = toRad(rLat2 - rLat1);
  const dLng = toRad(rLng2 - rLng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(rLat1)) *
      Math.cos(toRad(rLat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
};

/**
 * Computes an approximate lat/lng bounding box for fast MongoDB pre-filtering
 * before applying exact Haversine distance calculations.
 */
export const getBoundingBox = (lat, lng, radiusKm = 10) => {
  const numLat = Number(lat);
  const numLng = Number(lng);
  const safeRadius = Math.max(0.1, Number(radiusKm) || 10);

  const latDelta = safeRadius / KM_PER_DEG_LAT;
  const cosLat = Math.max(0.01, Math.abs(Math.cos((numLat * Math.PI) / 180)));
  const lngDelta = safeRadius / (KM_PER_DEG_LAT * cosLat);

  return {
    minLat: Math.max(-90, numLat - latDelta),
    maxLat: Math.min(90, numLat + latDelta),
    minLng: Math.max(-180, numLng - lngDelta),
    maxLng: Math.min(180, numLng + lngDelta)
  };
};

/**
 * Formats a distance in km for display (meters under 1 km, km otherwise).
 */
export const formatDistance = (km) => {
  if (km === null || km === undefined || !Number.isFinite(Number(km))) return '';
  const numKm = Number(km);
  if (numKm < 1) {
    return `${Math.round(numKm * 1000)} m`;
  }
  return `${Number(numKm.toFixed(1))} km`;
};
