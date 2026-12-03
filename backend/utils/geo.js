function calculateDistanceKm(lat1, lng1, lat2, lng2) {
  if (
    lat1 === null || lat1 === undefined ||
    lng1 === null || lng1 === undefined ||
    lat2 === null || lat2 === undefined ||
    lng2 === null || lng2 === undefined
  ) {
    return null;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const r = 6371.0;
  const rLat1 = toRad(Number(lat1));
  const rLon1 = toRad(Number(lng1));
  const rLat2 = toRad(Number(lat2));
  const rLon2 = toRad(Number(lng2));

  const dLat = rLat2 - rLat1;
  const dLon = rLon2 - rLon1;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rLat1) * Math.cos(rLat2) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(r * c * 100) / 100;
}

const HUB_COORDS = {
  'khandwa road': { lat: 22.6806, lng: 75.8778 },
  'iet-davv': { lat: 22.6806, lng: 75.8778 },
  bhawarkua: { lat: 22.6923, lng: 75.8672 },
  'vijay nagar': { lat: 22.7533, lng: 75.8937 },
  'vijay-nagar': { lat: 22.7533, lng: 75.8937 },
  rau: { lat: 22.6324, lng: 75.8085 },
  'vallabh nagar': { lat: 22.7244, lng: 75.8711 },
  sgsits: { lat: 22.7244, lng: 75.8711 },
};

function resolveHubCoords(areaName) {
  if (!areaName) return HUB_COORDS['iet-davv'];
  const lower = String(areaName).trim().toLowerCase();
  for (const [key, coords] of Object.entries(HUB_COORDS)) {
    if (lower.includes(key)) return coords;
  }
  return HUB_COORDS['iet-davv'];
}

module.exports = {
  calculateDistanceKm,
  HUB_COORDS,
  resolveHubCoords,
};
