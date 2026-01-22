export const parseCoordinate = (value) => {
    if (!value) return null;
    const floatVal = parseFloat(value);
    if (isNaN(floatVal)) return null;

    const isNegative = floatVal < 0;
    const absVal = Math.abs(floatVal);

    const degrees = Math.floor(absVal);
    const minutes = (absVal - degrees) * 100; // 35.06 -> (35.06 - 35) * 100 = 6.0

    // Decimal degrees for calculation
    let decimalDegrees = degrees + (minutes / 60);
    if (isNegative) decimalDegrees = -decimalDegrees;

    return {
        degrees,
        minutes,
        decimalDegrees,
        original: value
    };
};

export const formatDMM = (decimalDegrees, isLat) => {
    if (decimalDegrees === null || decimalDegrees === undefined) return '';

    const absVal = Math.abs(decimalDegrees);
    const degrees = Math.floor(absVal);
    const minutes = (absVal - degrees) * 60;

    let suffix = '';
    if (isLat) suffix = decimalDegrees >= 0 ? 'N' : 'S';
    else suffix = decimalDegrees >= 0 ? 'E' : 'W';

    return `${degrees}° ${minutes.toFixed(1)}' ${suffix}`;
};

const toRad = (deg) => deg * Math.PI / 180;
const toDeg = (rad) => rad * 180 / Math.PI;

// WGS-84 Constants
const a = 6378137.0; // Major axis (meters)
const f = 1 / 298.257223563; // Flattening
const e = Math.sqrt(2 * f - f * f); // Eccentricity

// Calculate Meridional Parts (Psi) on Ellipsoid
const calculatedMeridionalParts = (latRad) => {
    const sinLat = Math.sin(latRad);
    return Math.log(
        Math.tan(Math.PI / 4 + latRad / 2) *
        Math.pow((1 - e * sinLat) / (1 + e * sinLat), e / 2)
    );
};

// Calculate Meridian Arc Length (M) from Equator
// Series expansion for distance along meridian
const calculateMeridianArc = (latRad) => {
    const e2 = e * e;
    const e4 = e2 * e2;
    const e6 = e4 * e2;

    const A = 1 - e2 / 4 - 3 * e4 / 64 - 5 * e6 / 256;
    const B = 3 * e2 / 8 + 3 * e4 / 32 + 45 * e6 / 1024;
    const C = 15 * e4 / 256 + 45 * e6 / 1024;
    const D = 35 * e6 / 3072;

    return a * (A * latRad - B * Math.sin(2 * latRad) + C * Math.sin(4 * latRad) - D * Math.sin(6 * latRad));
};

// Calculate Latitude from Meridional Parts (Iterative)
// M = a * ln(tan(pi/4 + phi/2) * ((1 - e sin phi)/(1 + e sin phi))^(e/2))
const calculateInverseMeridionalParts = (meridionalParts) => {
    // Initial Guess (Spherical)
    // M / a = ln(tan(45 + phi/2))  => phi = 2 atan(exp(M/a)) - 90
    const ts = Math.exp(meridionalParts);
    let phi = 2 * Math.atan(ts) - Math.PI / 2;

    // Newton-Raphson Iteration
    const tolerance = 1e-10;
    for (let i = 0; i < 10; i++) {
        const sinPhi = Math.sin(phi);
        const eSinPhi = e * sinPhi;

        // Calculate M for current phi
        // M_calc = a * ln( tan(pi/4 + phi/2) * ((1 - e sin)/(1 + e sin))^(e/2) )
        // Using existing Function calculatedMeridionalParts(phi)
        const M_calc = calculatedMeridionalParts(phi); // Note: returns natural log based * a ??
        // Wait, calculatedMeridionalParts in code returns: Math.log(tan(...) ...) 
        // IT DOES NOT MULTIPLY BY 'a' in the existing code?
        // Let's check existing code.
        // Line 49: return Math.log(...) 
        // It returns the "Radical" part. But M usually implies units?
        // In verify script I used: wgs84.a * ... ?
        // The standard definition: M is usually dimensionless or in units of 'a'? In Mercator projection, y = a * M_unitless.
        // BUT for Navigation (Minutes), M is usually in Minutes.
        // Existing calculatedMeridionalParts returns Log value (approx unitless radian-like?).
        // Let's check how it's used in calculateMercator.
        // Line 84: dPsi = psi2 - psi1.
        // Line 86: courseRad = atan2(dLon, dPsi).
        // If dLon is Radians, then dPsi must be 'isometric latitude' (radians).
        // Correct. `calculatedMeridionalParts` returns Isometric Latitude (psi).

        // So my Inverse function should target Isometric Latitude (psi).
        // Input `meridionalParts` is actually `psi` (isometric latitude).

        // So ts = exp(psi).
        // Iterate.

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

export const solveIntermediate = (wp1, wp2, inputType, inputValue) => {
    // wp1, wp2: { lat: decimal, lon: decimal }
    // inputType: 'lat' or 'lon'
    // inputValue: decimal value

    const mercData = calculateMercator(wp1.lat, wp1.lon, wp2.lat, wp2.lon);
    if (isNaN(mercData.course)) return null;

    const lat1Rad = toRad(wp1.lat);
    const lon1Rad = toRad(wp1.lon);

    if (inputType === 'lat') {
        const targetLat = parseFloat(inputValue);
        if (isNaN(targetLat)) return null;

        const targetLatRad = toRad(targetLat);
        const m1 = calculatedMeridionalParts(lat1Rad);
        const mTarget = calculatedMeridionalParts(targetLatRad);
        const dM = mTarget - m1; // Delta Isometric Lat

        const courseRad = toRad(mercData.course);

        // dLon = dM * tan(Course)
        // If course is 90/270, dM -> 0. Limit case.
        let dLonRad;
        if (Math.abs(Math.cos(courseRad)) < 1e-9) {
            // Paralell sailing
            // If Lat matches, Lon can be anything? 
            // Actually, if we are solving for Lon given Lat, and Lat != Lat1, and Course=90, impossible.
            if (Math.abs(targetLat - wp1.lat) > 1e-6) return null; // Not on line
            // If Lat matches, we can't solve for "the" Lon. It's the whole line.
            return null;
        } else {
            dLonRad = dM * Math.tan(courseRad);
        }

        let targetLonRad = lon1Rad + dLonRad;
        let targetLon = toDeg(targetLonRad);

        return { lat: targetLat, lon: targetLon };

    } else if (inputType === 'lon') {
        const targetLon = parseFloat(inputValue);
        if (isNaN(targetLon)) return null;

        const targetLonRad = toRad(targetLon);
        let dLonRad = targetLonRad - lon1Rad;

        // Dateline wrap for dLon
        if (dLonRad > Math.PI) dLonRad -= 2 * Math.PI;
        if (dLonRad < -Math.PI) dLonRad += 2 * Math.PI;

        const courseRad = toRad(mercData.course);

        if (Math.abs(Math.sin(courseRad)) < 1e-9) {
            // N-S course. Lon must match
            if (Math.abs(targetLon - wp1.lon) > 1e-6) return null;
            return null;
        }

        // dM = dLon / tan(C)
        const dM = dLonRad / Math.tan(courseRad);
        const m1 = calculatedMeridionalParts(lat1Rad);
        const mTarget = m1 + dM;

        // Inverse Iso Lat
        const targetLatRad = calculateInverseMeridionalParts(mTarget);
        const targetLat = toDeg(targetLatRad);

        return { lat: targetLat, lon: targetLon };
    }

    return null;
};

export const calculateMercator = (startLat, startLon, endLat, endLon) => {
    const lat1 = toRad(startLat);
    const lat2 = toRad(endLat);
    const lon1 = toRad(startLon);
    const lon2 = toRad(endLon);

    let dLon = lon2 - lon1;
    // Handle dateline crossing if necessary (simplest: normalized -PI to PI)
    if (dLon > Math.PI) dLon -= 2 * Math.PI;
    if (dLon < -Math.PI) dLon += 2 * Math.PI;

    // 1. Calculate Course
    const psi1 = calculatedMeridionalParts(lat1);
    const psi2 = calculatedMeridionalParts(lat2);
    const dPsi = psi2 - psi1;

    let courseRad = Math.atan2(dLon, dPsi);
    let course = toDeg(courseRad);
    course = (course + 360) % 360;

    // 2. Calculate Distance
    let distMeters;

    // Check if E-W (Rhumb Line on Parallel)
    if (Math.abs(lat1 - lat2) < 1e-9) { // Effectively same latitude
        // Distance = parallel radius * dLon
        // Parallel Radius R = a * cos(lat) / sqrt(1 - e^2 sin^2(lat))
        const sinLat = Math.sin(lat1);
        const R = (a * Math.cos(lat1)) / Math.sqrt(1 - e * e * sinLat * sinLat);
        distMeters = Math.abs(R * dLon);
    } else {
        // Standard Rhumb Line Distance formula using Meridian Arc
        // Dist = (M2 - M1) / cos(Course)
        const M1 = calculateMeridianArc(lat1);
        const M2 = calculateMeridianArc(lat2);
        const dM = Math.abs(M2 - M1);

        // Avoid division by zero for E-W/90-270 (handled above but good safety)
        if (Math.abs(Math.cos(courseRad)) < 1e-9) {
            // Should have been caught by lat check usually, but for diagonal
            // logic holds. If Cos C is 0, dLat must be 0.
            distMeters = 0; // Fallback
        } else {
            distMeters = dM / Math.abs(Math.cos(courseRad));
        }
    }

    const distNM = distMeters / 1852; // Convert meters to Nautical Miles

    return {
        course: course,
        distance: distNM
    };
};

export const calculateETA = (distance, speed, startDate) => {
    if (!speed || speed <= 0) return null;
    const hours = distance / speed;

    // Handle start Date
    const start = startDate ? new Date(startDate) : new Date();

    const arrivalTime = new Date(start.getTime() + hours * 60 * 60 * 1000);

    return arrivalTime;
};

export const ddToDmmFloat = (decimalDegrees) => {
    if (decimalDegrees === null || decimalDegrees === undefined || isNaN(decimalDegrees)) return null;
    const isNegative = decimalDegrees < 0;
    const absVal = Math.abs(decimalDegrees);
    const degrees = Math.floor(absVal);
    const minutes = (absVal - degrees) * 60;

    // Combine to DMM "float" representation: DD.MM = degrees + minutes / 100
    // Example: 35 deg 6 min -> 35.06
    let dmmVal = degrees + minutes / 100;
    if (isNegative) dmmVal = -dmmVal;

    return dmmVal;
};
