// ========================================
// CIVICSOS - DUPLICATE DETECTION
// ========================================

const DUPLICATE_RADIUS_METERS = 200;
const DUPLICATE_WINDOW_MINUTES = 60;

function distanceMeters(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const toRad = deg => (deg * Math.PI) / 180;

    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);

    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;

    return 2 * R * Math.asin(Math.sqrt(a));
}

function hasCoordinates(r) {
    return typeof r.latitude === "number" && typeof r.longitude === "number";
}

function normaliseAddress(text) {
    return (text || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function findDuplicate(newReport, candidates) {
    let best = null;

    for (const old of candidates) {
        if (hasCoordinates(newReport) && hasCoordinates(old)) {
            const d = distanceMeters(
                newReport.latitude, newReport.longitude,
                old.latitude, old.longitude
            );
            if (d <= DUPLICATE_RADIUS_METERS && (!best || d < best.distance)) {
                best = { match: old, distance: Math.round(d) };
            }
        } else {
            const a = normaliseAddress(newReport.location);
            const b = normaliseAddress(old.location);
            if (a && a === b && a !== "gps coordinates provided" && !best) {
                best = { match: old, distance: null };
            }
        }
    }

    return best;
}

module.exports = {
    findDuplicate,
    distanceMeters,
    normaliseAddress,
    DUPLICATE_RADIUS_METERS,
    DUPLICATE_WINDOW_MINUTES
};
