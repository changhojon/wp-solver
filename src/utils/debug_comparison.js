
import { calculateMercator, solveIntermediate } from './navUtils.js';

const toRad = (deg) => deg * Math.PI / 180;
const toDeg = (rad) => rad * 180 / Math.PI;

const wp1 = { lat: 32.147, lon: -66.289 };
const wp2 = { lat: 36.587, lon: -75.422 };
const targetLat = 33.0;

// 1. WGS-84 Calculation (Current)
console.log("=== WGS-84 Calculation ===");
const mercData = calculateMercator(wp1.lat, wp1.lon, wp2.lat, wp2.lon);
console.log("Course:", mercData.course);
const result = solveIntermediate(wp1, wp2, 'lat', targetLat);
console.log("Result Lon:", result.lon);


// 2. Spherical Calculation (for comparison)
console.log("\n=== Spherical Calculation ===");
const spherePsi = (lat) => Math.log(Math.tan(Math.PI / 4 + toRad(lat) / 2));
const psi1 = spherePsi(wp1.lat);
const psi2 = spherePsi(wp2.lat);
const dPsi = psi2 - psi1;
const dLonRad = toRad(wp2.lon - wp1.lon);
const courseRad = Math.atan2(dLonRad, dPsi);
console.log("Spherical Course:", toDeg(courseRad));

const psiTarget = spherePsi(targetLat);
const dPsiTarget = psiTarget - psi1;
const dLonTarget = dPsiTarget * Math.tan(courseRad);
const targetLonSphere = wp1.lon + toDeg(dLonTarget);

console.log("Spherical Result Lon:", targetLonSphere);
console.log("User Expected:", -67.5508);
