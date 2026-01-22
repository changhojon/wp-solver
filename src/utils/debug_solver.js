
const toRad = deg => deg * Math.PI / 180;
const toDeg = rad => rad * 180 / Math.PI;

// WGS-84 Constants
const a = 6378137.0;
const f = 1 / 298.257223563;
const e = Math.sqrt(2 * f - f * f);

// From navUtils.js
const calculatedMeridionalParts = (latRad) => {
    const sinLat = Math.sin(latRad);
    return Math.log(
        Math.tan(Math.PI / 4 + latRad / 2) *
        Math.pow((1 - e * sinLat) / (1 + e * sinLat), e / 2)
    );
};

const calculateInverseMeridionalParts = (meridionalParts) => {
    // Initial Guess (Spherical)
    // The previous implementation used 'a' in the exponent? 
    // const ts = Math.exp(meridionalParts / a);  <-- This was in my code.
    // BUT calculatedMeridionalParts returns a value WITHOUT 'a' multiplication?
    // Let's check calculatedMeridionalParts. It returns log(...).
    // This value is 'Isometric Latitude' (psi), roughly radians.
    // It is NOT distance (meters or minutes).
    // So 'meridionalParts' passed here is likely 'psi'.

    // IF the input is psi, then ts = exp(psi).
    // NOT exp(psi / a).
    // If I passed 'a' in the code, that might be the bug if M was already unitless psi.

    const ts = Math.exp(meridionalParts); // Try removing / a
    let phi = 2 * Math.atan(ts) - Math.PI / 2;

    // Newton-Raphson Iteration
    const tolerance = 1e-10;
    for (let i = 0; i < 10; i++) {
        const sinPhi = Math.sin(phi);
        const con = e * sinPhi;
        const tsNext = Math.pow((1 - con) / (1 + con), e / 2);
        const nextPhi = 2 * Math.atan(ts / tsNext) - Math.PI / 2;

        if (Math.abs(nextPhi - phi) < tolerance) {
            phi = nextPhi;
            break;
        }
        phi = nextPhi;
    }
    return phi;
};

// Test Round Trip
const testLat = 35.5; // Degrees
const testLatRad = toRad(testLat);
const M = calculatedMeridionalParts(testLatRad);
console.log(`Lat: ${testLat}`);
console.log(`M (Psi): ${M}`);

// Inverse
const invLatRad = calculateInverseMeridionalParts(M);
const invLat = toDeg(invLatRad);
console.log(`Inverse Lat: ${invLat}`);
console.log(`Diff: ${invLat - testLat}`);

// Check logic from solveIntermediate
// dM = dLon / tan(C)
// If dLon is Radians, and C is Radians...
// tan(C) = dLon / dPsi
// So dPsi = dLon / tan(C). This arithmetic is correct.
// So the unit of dPsi is same as M (unitless isometric lat).

// So the bug is likely the '/ a' in the exp() function in my implementation.
// navUtils.js had: const ts = Math.exp(meridionalParts / a);
