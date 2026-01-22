
import { calculateMercator, solveIntermediate, parseCoordinate } from './navUtils.js';

const targetLatVal = 33.0;
const expectedLon = -67.5508;

// Helper to convert "DMM-like float" to Real Decimal Degrees (App Logic)
const dmmToDD = (val) => {
    const p = parseCoordinate(val);
    return p ? p.decimalDegrees : NaN;
};

// SCENARIO 1: Treating inputs as pure Decimal Degrees (DD) (User might think this way)
const wp1_DD = { lat: 32.147, lon: -66.289 };
const wp2_DD = { lat: 36.587, lon: -75.422 };
console.log("=== Scenario 1: Decimal Degrees ===");
const res1 = solveIntermediate(wp1_DD, wp2_DD, 'lat', targetLatVal);
console.log("Result (DD):", res1 ? res1.lon : 'null');
console.log("Diff:", res1 ? res1.lon - expectedLon : '-');

// SCENARIO 2: Treating inputs as DMM (App Logic)
// 32.147 -> 32d 14.7m
const wp1_DMM = { lat: dmmToDD(32.147), lon: dmmToDD(-66.289) };
const wp2_DMM = { lat: dmmToDD(36.587), lon: dmmToDD(-75.422) }; // Note: -75.422 -> -75d 42.2m
console.log("\n=== Scenario 2: DMM Inputs ===");
console.log("WP1 (Real DD):", wp1_DMM);
console.log("WP2 (Real DD):", wp2_DMM);
const res2 = solveIntermediate(wp1_DMM, wp2_DMM, 'lat', targetLatVal); // Target 33 is 33d 00m
console.log("Result (DD output from App):", res2 ? res2.lon : 'null');

console.log("App Reported Result:", -67.9179);
console.log("User Expected:", expectedLon);

// SCENARIO 3: Maybe Latitude 33 was DMM too? 33.0 -> 33d 00m = 33.0 DD. Same.

// SCENARIO 4: Check Great Circle for DMM inputs
const toRad = (deg) => deg * Math.PI / 180;
const toDeg = (rad) => rad * 180 / Math.PI;

console.log("\n=== Great Circle Check (DMM Inputs) ===");
// Rough Vector Calc again
const gcCalc = (w1, w2, tLat) => {
    const lat1 = toRad(w1.lat), lon1 = toRad(w1.lon);
    const lat2 = toRad(w2.lat), lon2 = toRad(w2.lon);
    const latT = toRad(tLat);

    // Normal
    const x1 = Math.cos(lat1) * Math.cos(lon1), y1 = Math.cos(lat1) * Math.sin(lon1), z1 = Math.sin(lat1);
    const x2 = Math.cos(lat2) * Math.cos(lon2), y2 = Math.cos(lat2) * Math.sin(lon2), z2 = Math.sin(lat2);
    const nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2;

    const rhs = -nz * Math.tan(latT);
    const Amp = Math.sqrt(nx * nx + ny * ny);
    const alpha = Math.atan2(nx, ny);
    const val = rhs / Amp;

    if (Math.abs(val) <= 1) {
        const t1 = Math.asin(val) - alpha;
        const deg1 = (toDeg(t1) + 540) % 360 - 180;
        return deg1;
    }
    return null;
}

const gcRes = gcCalc(wp1_DMM, wp2_DMM, 33.0);
console.log("GC Result (DMM):", gcRes);
