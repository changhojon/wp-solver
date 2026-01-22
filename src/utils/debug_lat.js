
const wgs84 = { a: 6378137.0, f: 1 / 298.257223563 };
const e = Math.sqrt(2 * wgs84.f - wgs84.f * wgs84.f);
const e2 = e * e;
// Radius of curvature in meridian (M) at lat
// M = a(1-e^2) / (1-e^2 sin^2 lat)^(3/2)
const lat = 19;
const latRad = lat * Math.PI / 180;
const sinLat = Math.sin(latRad);
const M = wgs84.a * (1 - e2) / Math.pow(1 - e2 * sinLat * sinLat, 1.5);
const dist1DegMeters = M * (Math.PI / 180);
const dist1DegNM = dist1DegMeters / 1852;

console.log(`WGS-84 Length of 1 degree Latitude at 19N: ${dist1DegNM.toFixed(4)} NM`);
console.log(`Sphere Length of 1 degree Latitude: 60.0000 NM`);
