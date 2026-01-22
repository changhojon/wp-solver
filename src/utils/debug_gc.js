
const toRad = (deg) => deg * Math.PI / 180;
const toDeg = (rad) => rad * 180 / Math.PI;

const wp1 = { lat: 32.147, lon: -66.289 };
const wp2 = { lat: 36.587, lon: -75.422 };
const targetLat = 33.0;

// Spherical Great Circle Intersection
// Find Lon where GC crosses Lat 33.
// Clairaut's Formula not straightforward for segment.
// Vector approach: Normal vector N = P1 x P2.
// Point P on GC must satisfy N . P = 0.
// P = (cosLat cosLon, cosLat sinLon, sinLat).

// 1. Convert WP1, WP2 to Cartesian
const lat1 = toRad(wp1.lat);
const lon1 = toRad(wp1.lon);
const lat2 = toRad(wp2.lat);
const lon2 = toRad(wp2.lon);

const x1 = Math.cos(lat1) * Math.cos(lon1);
const y1 = Math.cos(lat1) * Math.sin(lon1);
const z1 = Math.sin(lat1);

const x2 = Math.cos(lat2) * Math.cos(lon2);
const y2 = Math.cos(lat2) * Math.sin(lon2);
const z2 = Math.sin(lat2);

// 2. Cross Product for Normal N (nx, ny, nz)
const nx = y1 * z2 - z1 * y2;
const ny = z1 * x2 - x1 * z2;
const nz = x1 * y2 - y1 * x2;

// 3. Solve for Lon at Lat 33
// P = (cos(tLat)cos(Lon), cos(tLat)sin(Lon), sin(tLat))
// nx * x + ny * y + nz * z = 0
// nx * cLat * cLon + ny * cLat * sLon + nz * sLat = 0
// cLat * (nx * cLon + ny * sLon) = -nz * sLat
// nx * cLon + ny * sLon = -nz * tan(tLat)

const latT = toRad(targetLat);
const rhs = -nz * Math.tan(latT);

// Solve A cos(Lon) + B sin(Lon) = C
// A = nx, B = ny, C = rhs
// sqrt(A^2 + B^2) sin(Lon + alpha) = C, where tan(alpha) = A/B
// Lon = asin(C / ...) - alpha

const Amp = Math.sqrt(nx * nx + ny * ny);
const phase = Math.atan2(nx, ny); // note: atan2(x, y) is atan(x/y) -> usually atan2(y, x) for angle?
// wait, A c theta + B s theta.
// Let A = R sin alpha, B = R cos alpha.
// R sin(alpha + theta) = R (sin alpha cos theta + cos alpha sin theta) = A cos theta + B sin theta.
// So R = sqrt(A^2 + B^2). tan alpha = A/B. alpha = atan2(A, B).
// theta = asin(C/R) - alpha.

const alpha = Math.atan2(nx, ny);
const val = rhs / Amp;

if (Math.abs(val) > 1) {
    console.log("No intersection with Lat 33");
} else {
    const theta1 = Math.asin(val) - alpha;
    const theta2 = Math.PI - Math.asin(val) - alpha;

    const lonDeg1 = toDeg(theta1);
    const lonDeg2 = toDeg(theta2);

    console.log("GC Lon 1:", lonDeg1);
    console.log("GC Lon 2:", lonDeg2);

    // Normalize to -180 to 180
    const norm = (deg) => (deg + 540) % 360 - 180;
    console.log("Normalized 1:", norm(lonDeg1));
    console.log("Normalized 2:", norm(lonDeg2));

    console.log("User Expected:", -67.5508);
}
