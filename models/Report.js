// ========================================
// CIVICSOS - REPORT MODEL (MongoDB / Mongoose)
// Aligned with updated frontend:
//   - Multiple photos (up to 5) stored in Supabase Storage or local /uploads
//   - 100% AI-detected emergency type & generated description + optional citizen note
//   - GPS current location OR manual address
//   - Post-upload reporter contact details (name, phone, optional email)
// ========================================

const mongoose = require("mongoose");

const STATUSES = [
    "Report Submitted",
    "AI Analysed",
    "Notification Sent",
    "Awaiting Acknowledgement",
    "Acknowledged",
    "Assigned",
    "In Progress",
    "Resolved",
    "Rejected"
];

const CATEGORIES = [
    "accident",
    "fire",
    "medical",
    "electrical",
    "pothole",
    "fallen_tree",
    "water",
    "sanitation",
    "other"
];

const historySchema = new mongoose.Schema({
    status: { type: String, required: true },
    note: { type: String, default: "" },
    by: { type: String, default: "system" },
    at: { type: Date, default: Date.now }
}, { _id: false });

const notificationSchema = new mongoose.Schema({
    department: { type: String, required: true },
    channel: { type: String, default: "dashboard" },
    delivery: { type: String, default: "simulated" },
    message: { type: String, default: "" },
    createdAt: { type: Date, default: Date.now }
}, { _id: false });

const breakdownSchema = new mongoose.Schema({
    factor: String,
    points: Number
}, { _id: false });

const reportSchema = new mongoose.Schema({

    trackingCode: { type: String, required: true, unique: true, index: true },

    // Reporter details entered/confirmed in Section 3 of Report Emergency tab
    reporter: {
        name: { type: String, required: true, maxlength: 100 },
        phone: { type: String, required: true, maxlength: 20 },
        email: { type: String, default: "", maxlength: 200 },
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }
    },

    // Multi-photo URLs (Supabase public URLs or /uploads/... paths)
    imagePath: { type: String, required: true },
    imagePaths: { type: [String], default: [] },

    // AI-generated description + optional citizen note
    description: { type: String, default: "", maxlength: 2000 },
    notes: { type: String, default: "", maxlength: 2000 },
    feedback: { type: String, default: "", maxlength: 2000 },

    // Location (GPS coordinates OR manual entry)
    locationMode: { type: String, enum: ["gps", "manual"], default: "manual" },
    area: { type: String, default: "", maxlength: 80 },
    street: { type: String, default: "", maxlength: 120 },
    pincode: { type: String, default: "", maxlength: 6 },
    landmark: { type: String, default: "", maxlength: 120 },
    location: { type: String, default: "", maxlength: 300 },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },

    // Emergency type is no longer entered manually by citizens; AI sets category
    userReported: {
        emergencyType: { type: String, enum: [...CATEGORIES, ""], default: "" },
        injuries: { type: String, enum: ["yes", "no", "unsure"], default: "unsure" },
        roadBlocked: { type: Boolean, default: false }
    },

    // AI results (always populated via FastAPI or built-in heuristic fallback)
    ai: {
        used: { type: Boolean, default: true },
        category: { type: String, default: "other" },
        confidence: { type: Number, default: 0.85 },
        summary: { type: String, default: "" },
        analysedAt: { type: Date, default: Date.now },
        error: { type: String, default: "" }
    },

    // Final category used for routing and priority
    category: { type: String, enum: CATEGORIES, default: "other" },
    categorySource: { type: String, enum: ["ai", "authority", "none"], default: "ai" },

    // Human verification
    needsVerification: { type: Boolean, default: false },
    verificationReasons: { type: [String], default: [] },

    // Priority engine output
    severity: { type: String, enum: ["Critical", "High", "Medium", "Low"], default: "Medium" },
    priorityScore: { type: Number, default: 0, index: true },
    priorityBreakdown: { type: [breakdownSchema], default: [] },

    // Routing to the 4 departments: BBMP, BESCOM, BWSSB, Fire Department
    departments: { type: [String], default: [] },
    notifications: { type: [notificationSchema], default: [] },

    // Status tracking
    status: { type: String, enum: STATUSES, default: "Report Submitted", index: true },
    statusHistory: { type: [historySchema], default: [] },
    acknowledgedAt: { type: Date, default: null },
    assignedTo: { type: String, default: "" },
    rejectionReason: { type: String, default: "" },

    // Delayed response flag
    isDelayed: { type: Boolean, default: false },
    delayedAt: { type: Date, default: null },

    // Duplicate detection
    possibleDuplicate: { type: Boolean, default: false },
    duplicateOf: { type: mongoose.Schema.Types.ObjectId, ref: "Report", default: null },
    relatedReports: { type: [mongoose.Schema.Types.ObjectId], default: [] },
    reportCount: { type: Number, default: 1 },

    // Resolution proof
    resolution: {
        photoPath: { type: String, default: "" },
        note: { type: String, default: "" },
        resolvedAt: { type: Date, default: null }
    }

}, { timestamps: true });

reportSchema.methods.setStatus = function (status, note = "", by = "system") {
    this.status = status;
    this.statusHistory.push({ status, note, by, at: new Date() });
};

const Report = mongoose.model("Report", reportSchema);

module.exports = { Report, STATUSES, CATEGORIES };