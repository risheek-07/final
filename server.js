// ========================================
// CIVICSOS - BACKEND SERVER (Node.js + Express + MongoDB Atlas + Supabase)
//
// Accounts:
//   POST  /api/auth/civilian                { name, email?, phone?, password }
//   POST  /api/auth/authority               { department, authorityId?, email?, password? } -> token
//
// Citizen / Public API:
//   GET   /api/health
//   POST  /api/analyze                      AI preview: photos[] (+ optional notes)
//   POST  /api/reports                      Submit report: photos[] (1..5), GPS or manual location, reporter details
//   GET   /api/reports/:trackingCode        Track single report
//   GET   /api/public/reports               Public live board (all reports with images, location, status)
//
// 4 Separate Authority Dashboards API (BBMP, BESCOM, BWSSB, Fire Department):
//   GET   /api/admin/reports                Ranked priority list (?department=bbmp|bescom|bwssb|fire&view=open)
//   GET   /api/admin/reports/:id            Full report details
//   PATCH /api/admin/reports/:id/status     Unified status updater (front-end dropdown compatible)
//   PATCH /api/admin/reports/:id/acknowledge
//   PATCH /api/admin/reports/:id/assign     { assignedTo }
//   PATCH /api/admin/reports/:id/progress   { note }
//   PATCH /api/admin/reports/:id/verify     { category }
//   PATCH /api/admin/reports/:id/duplicate  { isDuplicate }
//   PATCH /api/admin/reports/:id/reject     { reason }
//   POST  /api/admin/reports/:id/resolve    form-data: proof (image), note
// ========================================

require("dotenv").config();

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const { Report, CATEGORIES, STATUSES } = require("./models/Report");
const { User, DEPARTMENTS, ID_PREFIX } = require("./models/User");
const agent = require("./services/agent");
const { minutesWaiting } = require("./services/priority");
const { analyseImages } = require("./services/aiClient");
const supabaseService = require("./services/supabaseClient");

const PORT = process.env.PORT || 5000;
const UPLOAD_DIR = path.join(__dirname, "uploads");
const MAX_IMAGE_MB = 5;
const MAX_PHOTOS = 5;

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const app = express();

app.use(cors({
  origin: "*",
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));
app.use(express.json({ limit: "250kb" }));
app.use("/uploads", express.static(UPLOAD_DIR));

// ========================================
// HELPERS
// ========================================

class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

const asyncHandler = fn => (req, res, next) =>
    Promise.resolve(fn(req, res, next)).catch(next);

function cleanText(value, maxLength) {
    return String(value ?? "").trim().slice(0, maxLength);
}

function parseCoordinate(value, min, max, label) {
    const text = String(value ?? "").trim();
    if (text === "") return null;

    const number = Number(text);
    if (!Number.isFinite(number) || number < min || number > max) {
        throw new HttpError(400, `${label} must be a number between ${min} and ${max}.`);
    }
    return number;
}

async function generateTrackingCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    for (let attempt = 0; attempt < 5; attempt++) {
        const bytes = crypto.randomBytes(8);
        let code = "SOS-";
        for (const b of bytes) code += chars[b % chars.length];
        if (!(await Report.exists({ trackingCode: code }))) return code;
    }
    throw new Error("Could not generate a unique tracking code");
}

function fileUrl(req, storedPath) {
    if (!storedPath) return "";
    if (/^https?:\/\//i.test(storedPath)) return storedPath; // Already a Supabase public URL
    const base = (process.env.PUBLIC_BASE_URL || `${req.protocol}://${req.get("host")}`)
        .replace(/\/+$/, "");
    return base + storedPath;
}

function uploadedFiles(req) {
    if (req.file) return [req.file];
    if (Array.isArray(req.files)) return req.files;
    if (req.files) return Object.values(req.files).flat();
    return [];
}

function removeUploadedFiles(req) {
    for (const file of uploadedFiles(req)) {
        fs.promises.unlink(file.path).catch(() => {});
    }
}

async function loadReport(id) {
    if (!mongoose.isValidObjectId(id)) {
        throw new HttpError(400, "Invalid report id.");
    }
    const report = await Report.findById(id);
    if (!report) throw new HttpError(404, "Report not found.");
    return report;
}

function requireStatus(report, allowed, action) {
    if (!allowed.includes(report.status)) {
        throw new HttpError(409, `Cannot ${action} a report with status "${report.status}".`);
    }
}

function officerName(req) {
    if (req.authority) {
        return `${req.authority.department.toUpperCase()} officer ${req.authority.authorityId || req.authority.name}`;
    }
    return cleanText(req.body && req.body.officer, 60) || "authority";
}

function normalizeDeptParam(raw) {
    const val = cleanText(raw, 40).toLowerCase();
    if (val === "fire department" || val === "fire") return "fire";
    if (DEPARTMENTS.includes(val)) return val;
    return "";
}

// ---------- Audience Views ----------

function imageUrls(req, r) {
    const paths = r.imagePaths && r.imagePaths.length ? r.imagePaths : [r.imagePath];
    return paths.filter(Boolean).map(p => fileUrl(req, p));
}

function citizenView(req, r) {
    return {
        trackingCode: r.trackingCode,
        imageUrl: fileUrl(req, r.imagePath),
        imageUrls: imageUrls(req, r),
        name: r.reporter.name,
        locationMode: r.locationMode,
        location: r.location,
        area: r.area,
        street: r.street,
        pincode: r.pincode,
        landmark: r.landmark,
        latitude: r.latitude,
        longitude: r.longitude,
        description: r.description,
        notes: r.notes,
        category: r.category,
        severity: r.severity,
        departments: r.departments,
        aiSummary: r.ai.summary,
        status: r.status,
        statusHistory: r.statusHistory.map(h => ({ status: h.status, note: h.note, at: h.at })),
        acknowledgedAt: r.acknowledgedAt,
        assignedTo: r.assignedTo,
        rejectionReason: r.rejectionReason,
        resolution: {
            photoUrl: fileUrl(req, r.resolution.photoPath),
            note: r.resolution.note,
            resolvedAt: r.resolution.resolvedAt
        },
        submittedAt: r.createdAt,
        updatedAt: r.updatedAt
    };
}

// Public Track Section view: images, location, status, AI summary (no phone/email)
function publicView(req, r) {
    const view = citizenView(req, r);
    delete view.name;
    delete view.notes;
    return view;
}

// Authority Dashboard view: includes reporter name, phone, email, priority rank details
function adminView(req, r) {
    return {
        ...citizenView(req, r),
        id: r._id,
        reporter: r.reporter,
        feedback: r.feedback,
        userReported: r.userReported,
        ai: r.ai,
        categorySource: r.categorySource,
        needsVerification: r.needsVerification,
        verificationReasons: r.verificationReasons,
        priorityScore: r.priorityScore,
        priorityBreakdown: r.priorityBreakdown,
        departments: r.departments,
        notifications: r.notifications,
        isDelayed: r.isDelayed,
        delayedAt: r.delayedAt,
        minutesWaiting: minutesWaiting(r),
        possibleDuplicate: r.possibleDuplicate,
        duplicateOf: r.duplicateOf,
        relatedReports: r.relatedReports,
        reportCount: r.reportCount,
        statusHistory: r.statusHistory
    };
}

// ---------- Image Upload Settings ----------

const ALLOWED_IMAGE_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp"
};

const upload = multer({
    storage: multer.diskStorage({
        destination: UPLOAD_DIR,
        filename: (req, file, cb) => {
            const name = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}`;
            cb(null, name + ALLOWED_IMAGE_TYPES[file.mimetype]);
        }
    }),
    limits: { fileSize: MAX_IMAGE_MB * 1024 * 1024, files: MAX_PHOTOS },
    fileFilter: (req, file, cb) => {
        if (ALLOWED_IMAGE_TYPES[file.mimetype]) cb(null, true);
        else cb(new HttpError(400, "Only JPG, PNG or WEBP images are allowed."));
    }
});

// ---------- Authority Auth Middleware ----------

async function requireAdmin(req, res, next) {
    try {
        const header = req.get("authorization") || "";
        const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";

        if (token) {
            const user = await User.findOne({ role: "authority", tokenHash: User.hashToken(token) });
            if (user) {
                req.authority = user;
                return next();
            }
            return res.status(401).json({ success: false, message: "Session expired. Please log in again." });
        }

        const expected = process.env.ADMIN_KEY || "";
        const given = Buffer.from(req.get("x-admin-key") || "");
        const wanted = Buffer.from(expected);

        if (expected.length >= 12 && given.length === wanted.length && crypto.timingSafeEqual(given, wanted)) {
            return next();
        }
        return res.status(401).json({ success: false, message: "Authority login required." });
    } catch (error) {
        next(error);
    }
}

// ========================================
// ACCOUNT ROUTES
// ========================================

const DEMO_AUTHORITY_IDS = ["BBMP-BLR-8421", "BWSSB-WTR-5190", "KFD-FIR-3074", "BESCOM-PWR-9628"];
const DEMO_AUTHORITY_EMAILS = {
    "officer@city.gov": { dept: "bbmp", oid: "BBMP-BLR-8421", name: "Officer Meera" },
    "bescom@city.gov": { dept: "bescom", oid: "BESCOM-PWR-9628", name: "Officer Ravi" },
    "bwssb@city.gov": { dept: "bwssb", oid: "BWSSB-WTR-5190", name: "Officer Anita" },
    "fire@city.gov": { dept: "fire", oid: "KFD-FIR-3074", name: "Officer Kiran" }
};

function allowedAuthorityIds() {
    const fromEnv = (process.env.AUTHORITY_IDS || "")
        .split(",")
        .map(id => id.trim().toUpperCase())
        .filter(Boolean);
    return new Set(fromEnv.length ? fromEnv : DEMO_AUTHORITY_IDS);
}

app.post("/api/auth/civilian", asyncHandler(async (req, res) => {
    const name = cleanText(req.body.name, 100);
    const email = cleanText(req.body.email, 200).toLowerCase();
    const phone = cleanText(req.body.phone, 20);
    const password = String(req.body.password || "");
    const mode = cleanText(req.body.mode, 20).toLowerCase() || "register";

    if (password.length < 6 || password.length > 128) {
        throw new HttpError(400, "Password must be 6 to 128 characters.");
    }

    if (mode === "login" && email) {
        const existing = await User.findOne({ role: "civilian", email });
        if (!existing || !existing.checkPassword(password)) {
            throw new HttpError(401, "Invalid email or password.");
        }
        return res.json({ success: true, user: existing.toPublic() });
    }

    if (name.length < 2) throw new HttpError(400, "Please enter your full name.");
    if (email && await User.exists({ role: "civilian", email })) {
        throw new HttpError(409, "This email is already registered. Please log in.");
    }

    const user = new User({ role: "civilian", name, email, phone });
    user.setPassword(password);
    await user.save();

    res.status(201).json({ success: true, user: user.toPublic() });
}));

app.post("/api/auth/authority", asyncHandler(async (req, res) => {
    const department = normalizeDeptParam(req.body.department);
    const email = cleanText(req.body.email, 200).toLowerCase();
    let authorityId = cleanText(req.body.authorityId, 30).toUpperCase();

    if (!department) throw new HttpError(400, "Unknown department.");

    // Support both frontend demo email logins AND official authority ID logins
    if (!authorityId && email && DEMO_AUTHORITY_EMAILS[email]) {
        const demo = DEMO_AUTHORITY_EMAILS[email];
        if (demo.dept !== department) {
            throw new HttpError(409, "This email belongs to a different department.");
        }
        authorityId = demo.oid;
    }

    const pattern = new RegExp(`^${ID_PREFIX[department]}-[A-Z]{3}-\\d{4}$`);
    if (!pattern.test(authorityId)) {
        throw new HttpError(400, `Authority IDs for this department look like ${ID_PREFIX[department]}-ABC-1234.`);
    }

    if (!allowedAuthorityIds().has(authorityId)) {
        throw new HttpError(403, "This authority ID is not on the approved list.");
    }

    let user = await User.findOne({ authorityId });
    if (user && user.department !== department) {
        throw new HttpError(409, "This ID belongs to a different department.");
    }
    if (!user) {
        const demoInfo = Object.values(DEMO_AUTHORITY_EMAILS).find(d => d.oid === authorityId);
        user = new User({
            role: "authority",
            department,
            authorityId,
            email: email || "",
            name: cleanText(req.body.name, 100) || (demoInfo ? demoInfo.name : `${department.toUpperCase()} Officer`)
        });
    }

    const token = user.issueToken();
    await user.save();

    res.status(201).json({ success: true, user: user.toPublic(), token });
}));

// ========================================
// CITIZEN & PUBLIC ROUTES
// ========================================

app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        status: "ok",
        mongodb: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
        supabaseStorage: supabaseService.isConfigured() ? "connected" : "local-fallback",
        aiService: process.env.AI_SERVICE_URL ? "external-fastapi" : "built-in-auto-classifier"
    });
});

// AI preview before submitting (supports multiple photos + optional note)
app.post("/api/analyze", upload.array("photos", MAX_PHOTOS), asyncHandler(async (req, res) => {
    const files = uploadedFiles(req);
    if (!files.length) throw new HttpError(400, "Please upload at least one photo.");

    try {
        const ai = await analyseImages(files, {
            notes: cleanText(req.body.notes, 1000),
            injuries: cleanText(req.body.injuries, 10),
            roadBlocked: ["yes", "true"].includes(cleanText(req.body.roadBlocked, 10).toLowerCase())
        });

        res.json({
            success: true,
            available: true,
            category: ai.category,
            confidence: ai.confidence,
            description: ai.summary
        });
    } finally {
        removeUploadedFiles(req);
    }
}));

// Public Track Section: returns all reported incidents to date with photos, location, and live status
app.get("/api/public/reports", asyncHandler(async (req, res) => {
    const limit = Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 100));
    const reports = await Report.find({}).sort({ createdAt: -1 }).limit(limit);
    res.json({ success: true, reports: reports.map(r => publicView(req, r)) });
}));

// Submit new emergency report (multi-photo + GPS/manual location + post-upload reporter details)
app.post("/api/reports", upload.fields([
    { name: "photos", maxCount: MAX_PHOTOS },
    { name: "photo", maxCount: 1 }
]), asyncHandler(async (req, res) => {
    const body = req.body;
    const files = uploadedFiles(req).slice(0, MAX_PHOTOS);

    if (!files.length) throw new HttpError(400, "Please upload at least one incident photo.");

    // Reporter details (Section 3 of frontend)
    const name = cleanText(body.name, 100);
    const phone = cleanText(body.phone, 20);
    const email = cleanText(body.email, 200);

    if (!name) throw new HttpError(400, "Reporter full name is required.");
    if (!/^[0-9+\-\s]{7,20}$/.test(phone)) {
        throw new HttpError(400, "Please enter a valid 10-digit mobile number.");
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new HttpError(400, "Please enter a valid email address.");
    }

    // Location choice: GPS current location OR manual address
    const latitude = parseCoordinate(body.latitude, -90, 90, "Latitude");
    const longitude = parseCoordinate(body.longitude, -180, 180, "Longitude");

    if ((latitude === null) !== (longitude === null)) {
        throw new HttpError(400, "Please provide both latitude and longitude, or neither.");
    }

    const area = cleanText(body.area, 80);
    const street = cleanText(body.street, 120);
    const pincode = cleanText(body.pincode, 6);
    const landmark = cleanText(body.landmark, 120);

    if (pincode && !/^[1-9]\d{5}$/.test(pincode)) {
        throw new HttpError(400, "Pincode must be 6 digits.");
    }

    const locationMode = latitude !== null ? "gps" : "manual";
    const location = cleanText(body.location, 300) ||
        [landmark, street, area, pincode].filter(Boolean).join(", ");

    if (!location && latitude === null) {
        throw new HttpError(400, "Please fetch your GPS location or enter area, street, and pincode.");
    }

    // Upload photos to Supabase Storage if configured; otherwise keep local /uploads path
    const storedPaths = [];
    for (const file of files) {
        const supaUrl = await supabaseService.uploadIncidentPhoto(file.path, file.mimetype, "incidents");
        if (supaUrl) {
            storedPaths.push(supaUrl);
            fs.promises.unlink(file.path).catch(() => {}); // clean local temp file once in Supabase
        } else {
            storedPaths.push(`/uploads/${file.filename}`);
        }
    }

    const userId = mongoose.isValidObjectId(body.userId) ? body.userId : null;
    const injuriesInput = cleanText(body.injuries, 10).toLowerCase();
    const injuries = ["yes", "no", "unsure"].includes(injuriesInput) ? injuriesInput : "unsure";
    const roadBlocked = ["yes", "true", "on", "1"].includes(
        cleanText(body.roadBlocked, 10).toLowerCase()
    );

    const report = new Report({
        trackingCode: await generateTrackingCode(),
        reporter: { name, phone, email, userId },
        imagePath: storedPaths[0],
        imagePaths: storedPaths,
        description: cleanText(body.description, 2000),
        notes: cleanText(body.notes, 2000), // optional manual note
        feedback: cleanText(body.feedback, 2000),
        locationMode,
        area,
        street,
        pincode,
        landmark,
        location: location || `GPS (${latitude}, ${longitude})`,
        latitude,
        longitude,
        // Emergency type is no longer entered manually — AI classifies automatically
        userReported: { emergencyType: "", injuries, roadBlocked }
    });

    await agent.processNewReport(report, files);

    res.status(201).json({
        success: true,
        message: "Report submitted successfully.",
        report: citizenView(req, report)
    });
}));

app.get("/api/reports/:trackingCode", asyncHandler(async (req, res) => {
    const code = cleanText(req.params.trackingCode, 30).toUpperCase();
    const report = await Report.findOne({ trackingCode: code });
    if (!report) throw new HttpError(404, "No report found for this tracking code.");
    res.json({ success: true, report: citizenView(req, report) });
}));

// ========================================
// 4 SEPARATE AUTHORITY DASHBOARDS ROUTES
// ========================================

const admin = express.Router();
admin.use(requireAdmin);

// Priority list for each of the 4 departments:
// ?department=bbmp | bescom | bwssb | fire | all
admin.get("/reports", asyncHandler(async (req, res) => {
    const view = req.query.view || "open";
    const filter = {};

    if (view === "open") filter.status = { $in: agent.OPEN_STATUSES };
    else if (view === "resolved") filter.status = "Resolved";
    else if (view === "rejected") filter.status = "Rejected";

    const DEPARTMENT_PATTERNS = {
        bbmp: /^BBMP/i,
        bwssb: /^BWSSB/i,
        fire: /^Fire/i,
        bescom: /^BESCOM/i
    };

    const deptKey = normalizeDeptParam(req.query.department);
    if (deptKey && DEPARTMENT_PATTERNS[deptKey]) {
        filter.departments = DEPARTMENT_PATTERNS[deptKey];
    }

    if (req.query.delayed === "true") filter.isDelayed = true;
    if (req.query.verify === "true") filter.needsVerification = true;

    const reports = await Report.find(filter)
        .sort({ priorityScore: -1, createdAt: 1 })
        .limit(200);

    const openReports = await Report.find({ status: { $in: agent.OPEN_STATUSES } })
        .select("severity isDelayed needsVerification acknowledgedAt departments");

    res.json({
        success: true,
        summary: {
            open: openReports.length,
            critical: openReports.filter(r => r.severity === "Critical").length,
            delayed: openReports.filter(r => r.isDelayed && !r.acknowledgedAt).length,
            needsVerification: openReports.filter(r => r.needsVerification).length,
            byDepartment: {
                BBMP: openReports.filter(r => (r.departments || []).some(d => /^BBMP/i.test(d))).length,
                BESCOM: openReports.filter(r => (r.departments || []).some(d => /^BESCOM/i.test(d))).length,
                BWSSB: openReports.filter(r => (r.departments || []).some(d => /^BWSSB/i.test(d))).length,
                "Fire Department": openReports.filter(r => (r.departments || []).some(d => /^Fire/i.test(d))).length
            }
        },
        reports: reports.map((r, index) => ({ rank: index + 1, ...adminView(req, r) }))
    });
}));

admin.get("/reports/:id", asyncHandler(async (req, res) => {
    const report = await loadReport(req.params.id);
    res.json({ success: true, report: adminView(req, report) });
}));

// Unified status update endpoint matching frontend status selector
admin.patch("/reports/:id/status", asyncHandler(async (req, res) => {
    const report = await loadReport(req.params.id);
    const nextStatus = cleanText(req.body.status, 40);
    const note = cleanText(req.body.note, 500);

    if (!STATUSES.includes(nextStatus)) {
        throw new HttpError(400, `Invalid status. Allowed: ${STATUSES.join(", ")}`);
    }

    if (nextStatus === "Acknowledged" && !report.acknowledgedAt) {
        report.acknowledgedAt = new Date();
        agent.applyPriority(report);
    }
    if (nextStatus === "Resolved" && !report.resolution.resolvedAt) {
        report.resolution.resolvedAt = new Date();
    }

    report.setStatus(nextStatus, note || `Status updated to ${nextStatus}`, officerName(req));
    await report.save();
    await supabaseService.syncPublicReport(report);

    res.json({ success: true, report: adminView(req, report) });
}));

admin.patch("/reports/:id/acknowledge", asyncHandler(async (req, res) => {
    const report = await loadReport(req.params.id);
    requireStatus(report, agent.BEFORE_ACK_STATUSES, "acknowledge");

    report.acknowledgedAt = new Date();
    report.setStatus("Acknowledged", "Authority acknowledged the report", officerName(req));
    agent.applyPriority(report);

    await report.save();
    await supabaseService.syncPublicReport(report);
    res.json({ success: true, report: adminView(req, report) });
}));

admin.patch("/reports/:id/assign", asyncHandler(async (req, res) => {
    const report = await loadReport(req.params.id);
    requireStatus(report, ["Acknowledged", "Assigned", "In Progress"], "assign");

    const assignedTo = cleanText(req.body.assignedTo, 100);
    if (!assignedTo) throw new HttpError(400, "Please enter who is assigned.");

    report.assignedTo = assignedTo;
    report.setStatus("Assigned", `Assigned to ${assignedTo}`, officerName(req));

    await report.save();
    await supabaseService.syncPublicReport(report);
    res.json({ success: true, report: adminView(req, report) });
}));

admin.patch("/reports/:id/progress", asyncHandler(async (req, res) => {
    const report = await loadReport(req.params.id);
    requireStatus(report, ["Assigned", "In Progress"], "mark in progress");

    const note = cleanText(req.body.note, 500) || "Work in progress";
    report.setStatus("In Progress", note, officerName(req));

    await report.save();
    await supabaseService.syncPublicReport(report);
    res.json({ success: true, report: adminView(req, report) });
}));

admin.patch("/reports/:id/verify", asyncHandler(async (req, res) => {
    const report = await loadReport(req.params.id);
    requireStatus(report, agent.OPEN_STATUSES, "verify");

    const category = cleanText(req.body.category, 30).toLowerCase();
    if (!CATEGORIES.includes(category)) {
        throw new HttpError(400, `Category must be one of: ${CATEGORIES.join(", ")}`);
    }

    const previous = report.category;
    report.category = category;
    report.categorySource = "authority";
    agent.reapplyAfterVerification(report);

    report.statusHistory.push({
        status: report.status,
        note: previous === category
            ? `Category "${category}" verified by authority`
            : `Category corrected from "${previous}" to "${category}" by authority`,
        by: officerName(req),
        at: new Date()
    });

    await report.save();
    await supabaseService.syncPublicReport(report);
    res.json({ success: true, report: adminView(req, report) });
}));

admin.patch("/reports/:id/duplicate", asyncHandler(async (req, res) => {
    const report = await loadReport(req.params.id);
    if (!report.possibleDuplicate || !report.duplicateOf) {
        throw new HttpError(409, "This report is not flagged as a possible duplicate.");
    }

    const original = await Report.findById(report.duplicateOf);
    const isDuplicate = req.body.isDuplicate === true || req.body.isDuplicate === "true";

    if (isDuplicate) {
        requireStatus(report, agent.OPEN_STATUSES, "close");
        const code = original ? original.trackingCode : "an earlier report";
        report.rejectionReason = `Duplicate of ${code}. That report is being handled.`;
        report.setStatus("Rejected", report.rejectionReason, officerName(req));
    } else {
        report.possibleDuplicate = false;
        report.duplicateOf = null;
        report.verificationReasons = report.verificationReasons
            .filter(reason => !reason.toLowerCase().includes("duplicate"));
        report.needsVerification = report.verificationReasons.length > 0;
        report.statusHistory.push({
            status: report.status,
            note: "Not a duplicate - confirmed as a separate incident",
            by: officerName(req),
            at: new Date()
        });

        if (original) {
            original.relatedReports = original.relatedReports
                .filter(id => !id.equals(report._id));
            original.reportCount = Math.max(1, original.reportCount - 1);
            agent.applyPriority(original);
            await original.save();
        }
    }

    await report.save();
    await supabaseService.syncPublicReport(report);
    res.json({ success: true, report: adminView(req, report) });
}));

admin.patch("/reports/:id/reject", asyncHandler(async (req, res) => {
    const report = await loadReport(req.params.id);
    requireStatus(report, agent.OPEN_STATUSES, "reject");

    const reason = cleanText(req.body.reason, 500);
    if (reason.length < 5) throw new HttpError(400, "Please give a reason (at least 5 characters).");

    report.rejectionReason = reason;
    report.setStatus("Rejected", reason, officerName(req));

    await report.save();
    await supabaseService.syncPublicReport(report);
    res.json({ success: true, report: adminView(req, report) });
}));

admin.post("/reports/:id/resolve", upload.single("proof"), asyncHandler(async (req, res) => {
    const report = await loadReport(req.params.id);
    requireStatus(report, ["Acknowledged", "Assigned", "In Progress"], "resolve");

    if (!req.file) throw new HttpError(400, "Please upload a resolution proof photo.");

    let proofUrl = await supabaseService.uploadIncidentPhoto(req.file.path, req.file.mimetype, "resolutions");
    if (proofUrl) {
        fs.promises.unlink(req.file.path).catch(() => {});
    } else {
        proofUrl = `/uploads/${req.file.filename}`;
    }

    report.resolution = {
        photoPath: proofUrl,
        note: cleanText(req.body.note, 1000),
        resolvedAt: new Date()
    };
    report.setStatus("Resolved", report.resolution.note || "Incident resolved", officerName(req));

    await report.save();
    await supabaseService.syncPublicReport(report);
    res.json({ success: true, report: adminView(req, report) });
}));

app.use("/api/admin", admin);

// ========================================
// ERRORS
// ========================================

app.use("/api", (req, res) => {
    res.status(404).json({ success: false, message: "API route not found." });
});

app.use((error, req, res, next) => {
    removeUploadedFiles(req);

    if (error instanceof multer.MulterError) {
        const message = error.code === "LIMIT_FILE_SIZE"
            ? `Image must be ${MAX_IMAGE_MB} MB or smaller.`
            : error.message;
        return res.status(400).json({ success: false, message });
    }

    if (error instanceof HttpError) {
        return res.status(error.status).json({ success: false, message: error.message });
    }

    if (error.name === "ValidationError") {
        return res.status(400).json({ success: false, message: error.message });
    }

    console.error("Server error:", error);
    res.status(500).json({ success: false, message: "Something went wrong on the server." });
});

// ========================================
// START
// ========================================

async function start() {
    if (!process.env.MONGODB_URI) {
        console.error("❌ MONGODB_URI is missing in .env");
        process.exit(1);
    }

    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log("✅ Connected to MongoDB Atlas");
    } catch (error) {
        console.error("❌ Could not connect to MongoDB:", error.message);
        process.exit(1);
    }

    app.listen(PORT, () => {
        console.log(`🚨 CivicSOS backend running on http://localhost:${PORT}`);
        console.log(`   Supabase Storage: ${supabaseService.isConfigured() ? "enabled" : "not set (using local /uploads)"}`);
        console.log(`   AI service: ${process.env.AI_SERVICE_URL || "built-in automatic classifier"}`);
    });

    agent.startDelayMonitor(60 * 1000);
}

start();
