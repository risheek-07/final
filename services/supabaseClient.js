// ========================================
// CIVICSOS - SUPABASE STORAGE & REALTIME FEED SYNC
//
// Uses existing Supabase Storage bucket (`incident-photos` by default)
// to store uploaded scene photos in the cloud, with automatic fallback
// to local /uploads if Supabase env vars aren't set yet.
// ========================================

const fs = require("fs");
const path = require("path");
const { createClient } = require("@supabase/supabase-js");

const SUPABASE_URL = (process.env.SUPABASE_URL || "").trim();
const SUPABASE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
const BUCKET = (process.env.SUPABASE_BUCKET || "incident-photos").trim();

let supabase = null;

if (SUPABASE_URL && SUPABASE_KEY) {
    supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: { persistSession: false }
    });
}

function isConfigured() {
    return Boolean(supabase);
}

// Uploads a local multer file into the existing `incident-photos` bucket and returns its public URL.
// If Supabase is not configured or upload fails, returns null so local /uploads is used.
async function uploadIncidentPhoto(localFilePath, mimeType, folder = "reports") {
    if (!supabase) return null;

    try {
        const buffer = await fs.promises.readFile(localFilePath);
        const fileName = `${folder}/${Date.now()}-${path.basename(localFilePath)}`;

        const { error } = await supabase.storage
            .from(BUCKET)
            .upload(fileName, buffer, {
                contentType: mimeType,
                upsert: true
            });

        if (error) {
            console.warn("Supabase Storage upload warning:", error.message);
            return null;
        }

        const { data } = supabase.storage.from(BUCKET).getPublicUrl(fileName);
        return data && data.publicUrl ? data.publicUrl : null;
    } catch (err) {
        console.warn("Supabase upload skipped:", err.message);
        return null;
    }
}

// Mirrors non-sensitive public tracking status to Supabase `public_reports` table (optional)
async function syncPublicReport(report) {
    if (!supabase) return;

    try {
        await supabase.from("public_reports").upsert({
            tracking_code: report.trackingCode,
            category: report.category,
            severity: report.severity,
            status: report.status,
            departments: report.departments,
            location: report.location,
            area: report.area,
            street: report.street,
            pincode: report.pincode,
            latitude: report.latitude,
            longitude: report.longitude,
            image_urls: report.imagePaths,
            ai_summary: report.ai && report.ai.summary ? report.ai.summary : report.description,
            updated_at: new Date().toISOString()
        }, { onConflict: "tracking_code" });
    } catch (err) {
        console.warn("Supabase public_reports sync skipped:", err.message);
    }
}

module.exports = {
    isConfigured,
    uploadIncidentPhoto,
    syncPublicReport
};
