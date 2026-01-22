
const toRad = deg => deg * Math.PI / 180;
const toDeg = rad => rad * 180 / Math.PI;

// Coordinates
const lat1_dmm = "18.33";
const lon1_dmm = "120.24";
const lat2_dmm = "19.34";
const lon2_dmm = "121.11";

// Parser logic from app
const parse = (val) => {
    const float = parseFloat(val);
    const deg = Math.floor(Math.abs(float));
    const min = (Math.abs(float) - deg) * 100;
    let decimal = deg + min / 60;
    if (float < 0) decimal = -decimal;
    return decimal;
};

const lat1 = parse(lat1_dmm);
const lon1 = parse(lon1_dmm);
const lat2 = parse(lat2_dmm);
const lon2 = parse(lon2_dmm);

console.log(`P1: ${lat1.toFixed(5)} N, ${lon1.toFixed(5)} E`);
console.log(`P2: ${lat2.toFixed(5)} N, ${lon2.toFixed(5)} E`);

// 1. My Current WGS-84 Rhumb (Mercator) Logic
const wgs84 = { a: 6378137.0, f: 1 / 298.257223563 };
const e = Math.sqrt(2 * wgs84.f - wgs84.f * wgs84.f);
const e2 = e * e; const e4 = e2 * e2; const e6 = e4 * e2;
const A = 1 - e2 / 4 - 3 * e4 / 64 - 5 * e6 / 256;
const B = 3 * e2 / 8 + 3 * e4 / 32 + 45 * e6 / 1024;
const C = 15 * e4 / 256 + 45 * e6 / 1024;
const D = 35 * e6 / 3072;

const calcMeridianArc = (rad) => {
    // Current Fixed Formula
    return wgs84.a * (A * rad - B * Math.sin(2 * rad) + C * Math.sin(4 * rad) - D * Math.sin(6 * rad));
};

const calcMeridionalParts = (rad) => {
    const sinLat = Math.sin(rad);
    return Math.log(Math.tan(Math.PI / 4 + rad / 2) * Math.pow((1 - e * sinLat) / (1 + e * sinLat), e / 2));
};

const r1 = toRad(lat1); const r2 = toRad(lat2);
const o1 = toRad(lon1); const o2 = toRad(lon2);

// WGS Rhumb
const mp1 = calcMeridionalParts(r1);
const mp2 = calcMeridionalParts(r2);
const dMp = mp2 - mp1;
const dLon = o2 - o1;
const courseRad = Math.atan2(dLon, dMp);
const M1 = calcMeridianArc(r1);
const M2 = calcMeridianArc(r2);
const dM = Math.abs(M2 - M1);
const distWgsMeters = dM / Math.cos(courseRad);
const distWgsNM = distWgsMeters / 1852;

console.log(`\n1. WGS-84 Rhumb (Current App): ${distWgsNM.toFixed(4)} NM`);

// 2. Spherical Rhumb
// Dist = sqrt(dLat^2 + (dLon * cos(meanLat))^2) * 60 (Approx Mean Lat sailing)
const dLatMin = (lat2 - lat1) * 60;
const dLonMin = (lon2 - lon1) * 60;
const meanLatRad = toRad((lat1 + lat2) / 2);
const dep = dLonMin * Math.cos(meanLatRad);
const distMeanLat = Math.sqrt(dLatMin * dLatMin + dep * dep);
console.log(`2. Mean Latitude Sailing (Sphere): ${distMeanLat.toFixed(4)} NM`);

// 3. Spherical Mercator
// dLat in rads? No, dLat in minutes.
// Dist = dLat' / cos(Course)
// Course = atan2(dLon, dMp_sphere)
// dMp_sphere = ln(tan(45 + lat/2))
const mp1_s = Math.log(Math.tan(Math.PI / 4 + r1 / 2));
const mp2_s = Math.log(Math.tan(Math.PI / 4 + r2 / 2));
const dMp_s = mp2_s - mp1_s;
const crs_s = Math.atan2(dLon, dMp_s);
// Dist = 60 * (lat2-lat1) / cos(crs)
const distSphereMerc = (lat2 - lat1) * 60 / Math.cos(crs_s);
console.log(`3. Mercator Sailing (Sphere): ${distSphereMerc.toFixed(4)} NM`);

// 4. Great Circle (Sphere)
// cos D = sin(lat1)sin(lat2) + cos(lat1)cos(lat2)cos(dLon)
const cosD = Math.sin(r1) * Math.sin(r2) + Math.cos(r1) * Math.cos(r2) * Math.cos(dLon);
const D_gc = Math.acos(cosD); // rads
const distGC = toDeg(D_gc) * 60;
console.log(`4. Great Circle (Sphere): ${distGC.toFixed(4)} NM`);

// 5. WGS-84 Great Circle (Vincenty or simplified)
// Usually nice to know, but likely not the source of 75.6 vs 75.3 discrepancy if Sphere GC is 75.4?

// 6. What if User Input was Decimal Degrees?
const lat1_d = parseFloat(lat1_dmm);
const lon1_d = parseFloat(lon1_dmm);
const lat2_d = parseFloat(lat2_dmm);
const lon2_d = parseFloat(lon2_dmm);
// Quick Mean Lat
const dLat_d_min = (lat2_d - lat1_d) * 60;
const dLon_d_min = (lon2_d - lon1_d) * 60;
const meanLat_d = toRad((lat1_d + lat2_d) / 2);
const dep_d = dLon_d_min * Math.cos(meanLat_d);
const dist_dd = Math.sqrt(dLat_d_min * dLat_d_min + dep_d * dep_d);
console.log(`5. If inputs were Decimal Degrees (Mean Lat): ${dist_dd.toFixed(4)} NM`);

// 7. Middle Latitude Sailing (variation)
// Dist = dLat * sec(C)
// tan(C) = dLon * cos(Lm) / dLat
const tanC_mid = (dLonMin * Math.cos(meanLatRad)) / dLatMin;
const C_mid = Math.atan(tanC_mid);
const dist_mid = dLatMin / Math.cos(C_mid);
console.log(`6. Middle Latitude Sailing Exact: ${dist_mid.toFixed(4)} NM`);

