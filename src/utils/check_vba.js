
// Constants from VBA
const vba_term1 = 7915.704468;
const vba_term2 = 23.268932;

// Factor to convert Radians to Minutes of Arc
// M = (180 * 60 / PI) * ln(tan(...))
// VBA uses Log10. ln(x) = ln(10) * log10(x).
// So M = (180 * 60 / PI) * ln(10) * log10(...)
const RAD_TO_MIN = (180 * 60) / Math.PI;
const LN10 = Math.log(10);
const TERM1_THEORETICAL = RAD_TO_MIN * LN10;

console.log(`Theoretical Term 1 (Sphere): ${TERM1_THEORETICAL}`);
console.log(`VBA Term 1: ${vba_term1}`);

// Ellipsoid Constants
const ellipsoids = {
    'WGS-84': { a: 6378137.0, f: 1 / 298.257223563 },
    'Clarke 1866': { a: 6378206.4, b: 6356583.8 },
    'Bessel 1841': { a: 6377397.155, f: 1 / 299.1528128 },
    'GRS-80': { a: 6378137.0, f: 1 / 298.257222101 },
    'International 1924': { a: 6378388.0, f: 1 / 297.0 }
};

// Calculate f for Clarke
ellipsoids['Clarke 1866'].f = (ellipsoids['Clarke 1866'].a - ellipsoids['Clarke 1866'].b) / ellipsoids['Clarke 1866'].a;

console.log('\nChecking Term 2 (e^2 term)...');
// Expansion for Meridional Parts M (in minutes):
// M = (180*60/PI) * [ ln(tan(45+phi/2)) - e * ln(tan(45+arcsin(e*sin(phi))/2)) ] ? No that's exact.
// Series: M = a0 * ln(...) - (a2 * sin(phi) + a4 * sin^3(phi) ...)
// The term '23.268932 * Sin_L' looks like the first term of the subtractive part.
// The exact subtractive term in standard series (Snyder 7-7):
// - M_sub = e^2/2 + 5e^4/24 + ... ? No.

// Let's look at the standard approximation often found in Bowditch or similar.
// M = 7915.7... log tan(...) - 23.something sin(phi) ...
// The term is usually derived from e^2.
// Correction = (180*60/PI) * (e^2 * sin(phi) + ...) ???
// Actually, check equivalent: M = 7915.7 log tan(...) - R * (e^2 sin phi + ...)
// Maybe Term2 = RAD_TO_MIN * (e^2); -- Let's test this hypothesis.

// Actually more commonly:
// M = 7915.704468 * log tan(45+L/2) - (e^2 / 2 + 5e^4 / 24 + ...) * sin L ??
// Wait, VBA has Term2 * Sin_L.
// Formula: M = 7915.7... log(...) - [ e^2 + 5/24 e^4 + ... ] ??? No usually e^2 is the main factor.
// Let's calculate RAD_TO_MIN * e^2 for each ellipsoid and see if it matches 23.26.

Object.keys(ellipsoids).forEach(name => {
    const el = ellipsoids[name];
    const e2 = 2 * el.f - el.f * el.f;
    const term2_candidate = RAD_TO_MIN * e2 * Math.sin(1); // No just coeff.

    // Hypothesis 1: Term2 = RAD_TO_MIN * e^2
    const h1 = RAD_TO_MIN * e2;
    // Hypothesis 2: Term2 = RAD_TO_MIN * e^2 * sin(1)? No.
    // Hypothesis 3: Standard expansion coeff: a(1-e^2)... No units are minutes.

    // Let's check e^2
    // If Term2 = 23.268932
    // RAD_TO_MIN = 3437.74677
    // e^2 approx = 23.26 / 3437.74 ~= 0.00676

    console.log(`${name}: e^2 = ${e2.toFixed(7)},  RAD_TO_MIN * e^2 = ${(RAD_TO_MIN * e2).toFixed(6)}`);
});
