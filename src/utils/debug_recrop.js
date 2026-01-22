import { calculateMercator, solveIntermediate } from './navUtils.js';

const wp1 = { lat: 32.147, lon: -66.289 };
const wp2 = { lat: 36.587, lon: -75.422 };

console.log("WP1:", wp1);
console.log("WP2:", wp2);

const mercData = calculateMercator(wp1.lat, wp1.lon, wp2.lat, wp2.lon);
console.log("Course:", mercData.course);
console.log("Distance:", mercData.distance);

const targetLat = 33.0;
console.log(`\nSolving for Lat: ${targetLat}...`);

const result = solveIntermediate(wp1, wp2, 'lat', targetLat);
console.log("Result:", result);

const expectedLon = -67.5508;
console.log("Expected Lon:", expectedLon);

if (result) {
    console.log("Diff:", result.lon - expectedLon);
}
