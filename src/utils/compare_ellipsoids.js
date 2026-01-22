
// WGS-84 Constants
const wgs84 = {
    a: 6378137.0,
    f: 1 / 298.257223563,
    name: "WGS-84"
};

// Clarke 1866 Constants
const clarke1866 = {
    a: 6378206.4,
    b: 6356583.8,
    name: "Clarke 1866"
};
// Calculate flattening for Clarke
clarke1866.f = (clarke1866.a - clarke1866.b) / clarke1866.a;

function calculateMeridianArc(latDeg, ellipsoid) {
    const a = ellipsoid.a;
    const f = ellipsoid.f;
    const e = Math.sqrt(2 * f - f * f);
    const e2 = e * e;
    const e4 = e2 * e2;
    const e6 = e4 * e2;

    const A = 1 - e2 / 4 - 3 * e4 / 64 - 5 * e6 / 256;
    const B = 3 * e2 / 8 + 3 * e4 / 32 + 45 * e6 / 1024;
    const C = 15 * e4 / 256 + 45 * e6 / 1024;
    const D = 35 * e6 / 3072;

    const latRad = latDeg * Math.PI / 180;
    return a * (1 - e2) * (A * latRad - B * Math.sin(2 * latRad) + C * Math.sin(4 * latRad) - D * Math.sin(6 * latRad));
    // Wait, wait. I removed (1-e2) in the previous fix for WGS-84 navUtils.js?
    // Let me double check standard formula.
    // Snyder: M = a * [ (1 - e^2/4 - ...) * phi - ... ]  <-- No, Snyder has a leading factor depending on how A, B, C are defined.
    // Let's use the exact formula structure I validated previously.
}

// Re-verified formula structure from previous successful validation:
// return a * (A * latRad - ...)  <-- This was the "fixed" version that gave 59.9 NM.
// But wait, the previous fix REMOVED (1-e2). 
// Let's stick to the ONE that gave the correct 60.0 NM result in the test.
// My previous test showed that REMOVING (1-e2) gave ~60NM.
// WITH (1-e2), it gave ~59.5NM.
// Theoretical 1 deg lat is ~111km.
// 111km / 1.852 = 59.93 NM.
// So the version WITHOUT (1-e2) is correct.
// Actually, standard formula often has a(1-e^2) * integral...
// But the series expansion coefficients A, B, C can be defined differently.
// Let's use the exact code from navUtils.js which is currently "Working" and apply different a/f.

function calculateMeridianArcValidated(latDeg, ellipsoid) {
    const a = ellipsoid.a;
    const f = ellipsoid.f;
    const e = Math.sqrt(2 * f - f * f);
    const e2 = e * e;
    const e4 = e2 * e2;
    const e6 = e4 * e2;

    // Coefficients as per my current validated navUtils.js
    const A = 1 - e2 / 4 - 3 * e4 / 64 - 5 * e6 / 256;
    const B = 3 * e2 / 8 + 3 * e4 / 32 + 45 * e6 / 1024;
    const C = 15 * e4 / 256 + 45 * e6 / 1024;
    const D = 35 * e6 / 3072;

    const latRad = latDeg * Math.PI / 180;
    // Validated formula from navUtils.js
    return a * (A * latRad - B * Math.sin(2 * latRad) + C * Math.sin(4 * latRad) - D * Math.sin(6 * latRad));
}

// Compare 1 Degree Meridian Arc at 35N (35 -> 36)
const M_wgs_35 = calculateMeridianArcValidated(35, wgs84);
const M_wgs_36 = calculateMeridianArcValidated(36, wgs84);
const dist_wgs = M_wgs_36 - M_wgs_35;

const M_clk_35 = calculateMeridianArcValidated(35, clarke1866);
const M_clk_36 = calculateMeridianArcValidated(36, clarke1866);
const dist_clk = M_clk_36 - M_clk_35;

console.log('--- 1 Degree Meridian Arc (35N to 36N) ---');
console.log(`WGS-84:      ${dist_wgs.toFixed(3)} meters`);
console.log(`Clarke 1866: ${dist_clk.toFixed(3)} meters`);
console.log(`Difference:  ${(dist_clk - dist_wgs).toFixed(3)} meters`);

// Compare Parallel Radius at 35N (1 deg lon)
function parallelDist(latDeg, ellipsoid) {
    const a = ellipsoid.a;
    const f = ellipsoid.f;
    const e = Math.sqrt(2 * f - f * f);
    const latRad = latDeg * Math.PI / 180;
    const sinLat = Math.sin(latRad);

    const R = (a * Math.cos(latRad)) / Math.sqrt(1 - e * e * sinLat * sinLat);
    // 1 degree longitude distance
    return R * (Math.PI / 180);
}

const p_wgs = parallelDist(35, wgs84);
const p_clk = parallelDist(35, clarke1866);

console.log('\n--- 1 Degree Parallel Arc (at 35N) ---');
console.log(`WGS-84:      ${p_wgs.toFixed(3)} meters`);
console.log(`Clarke 1866: ${p_clk.toFixed(3)} meters`);
console.log(`Difference:  ${(p_clk - p_wgs).toFixed(3)} meters`);
