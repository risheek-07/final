// ========================================
// CIVICSOS - RESPONSE COORDINATOR ("agent")
// Orchestrates:
//   AI Auto-Classification -> Category Decision -> Duplicate Check ->
//   Priority Engine -> Department Routing -> MongoDB Save + Supabase Sync
// ========================================

const { Report } = require("../models/Report");
const priority = require("./priority");
const duplicates = require("./duplicates");
const { analyseImages } = require("./aiClient");
const supabaseService = require("./supabaseClient");

const BEFORE_ACK_STATUSES = [
    "Report Submitted",
    "AI Analysed",
    "Notification Sent",
    "Awaiting Acknowledgement"
];

const OPEN_STATUSES = [
    ...BEFORE_ACK_STATUSES,
    "Acknowledged",
    "Assigned",
    "In Progress"
];

function applyCategory(report) {
    const decision = priority.decideCategory(report);
    report.category = decision.category;
    report.categorySource = decision.source;
    report.needsVerification = decision.needsVerification;
    report.verificationReasons = decision.reasons;

    if (report.possibleDuplicate) {
        report.needsVerification = true;
        report.verificationReasons.push("Possible duplicate of an earlier report");
    }
}

function applyPriority(report, now = new Date()) {
    const result = priority.calculatePriority(report, now);
    report.priorityScore = result.score;
    report.severity = result.severity;
    report.priorityBreakdown = result.breakdown;
}

function notifyDepartments(report) {
    const already = new Set(report.notifications.map(n => n.department));
    const added = [];

    for (const department of report.departments) {
        if (already.has(department)) continue;
        report.notifications.push({
            department,
            channel: "dashboard",
            delivery: "simulated",
            message:
                `${report.severity} ${report.category} emergency at ` +
                `${report.location || "shared GPS coordinates"}. ` +
                `Tracking code ${report.trackingCode}.`,
            createdAt: new Date()
        });
        added.push(department);
    }
    return added;
}

async function processNewReport(report, files) {
    report.setStatus("Report Submitted", "Citizen submitted the report", "citizen");

    // 1. AI automatic classification & description generation
    const ai = await analyseImages(files, {
        notes: [report.description, report.notes].filter(Boolean).join("\n"),
        injuries: report.userReported.injuries,
        roadBlocked: report.userReported.roadBlocked
    });

    report.ai = ai;
    if (!report.description && ai.summary) {
        report.description = ai.summary;
    }

    if (ai.used) {
        report.setStatus(
            "AI Analysed",
            `AI auto-classified as ${ai.category} (${Math.round(ai.confidence * 100)}% confidence)`,
            "agent"
        );
    }

    // 2. Decide category
    applyCategory(report);

    // 3. Duplicate check
    const since = new Date(Date.now() - duplicates.DUPLICATE_WINDOW_MINUTES * 60000);
    const candidates = await Report.find({
        category: report.category,
        status: { $in: OPEN_STATUSES },
        createdAt: { $gte: since },
        duplicateOf: null
    })
        .select("trackingCode latitude longitude location")
        .lean();

    const duplicate = duplicates.findDuplicate(report, candidates);

    if (duplicate) {
        report.possibleDuplicate = true;
        report.duplicateOf = duplicate.match._id;
        report.needsVerification = true;
        report.verificationReasons.push(
            `Possible duplicate of ${duplicate.match.trackingCode}` +
            (duplicate.distance !== null ? ` (${duplicate.distance} m away)` : " (same address)")
        );
    }

    // 4. Priority score
    applyPriority(report);

    // 5. Department routing (BBMP, BESCOM, BWSSB, Fire Department)
    report.departments = priority.selectDepartments(report);
    const notified = notifyDepartments(report);

    report.setStatus(
        "Notification Sent",
        `Dispatched to ${notified.join(", ")} priority queue.`,
        "agent"
    );
    report.setStatus("Awaiting Acknowledgement", "", "agent");

    await report.save();

    // 6. Sync public status to Supabase
    await supabaseService.syncPublicReport(report);

    // 7. Strengthen original report if duplicate
    if (duplicate) {
        const original = await Report.findById(duplicate.match._id);
        if (original) {
            original.relatedReports.push(report._id);
            original.reportCount += 1;
            original.statusHistory.push({
                status: original.status,
                note: `Another citizen reported this incident (${report.trackingCode})`,
                by: "agent",
                at: new Date()
            });
            applyPriority(original);
            await original.save();
            await supabaseService.syncPublicReport(original);
        }
    }

    return report;
}

function reapplyAfterVerification(report) {
    applyCategory(report);
    applyPriority(report);

    report.departments = priority.selectDepartments(report);
    const added = notifyDepartments(report);

    if (added.length > 0) {
        report.statusHistory.push({
            status: report.status,
            note: `Routed to department(s): ${added.join(", ")}`,
            by: "agent",
            at: new Date()
        });
    }
}

let monitorRunning = false;

async function checkDelays() {
    if (monitorRunning) return;
    monitorRunning = true;

    try {
        const now = new Date();
        const waiting = await Report.find({
            status: { $in: BEFORE_ACK_STATUSES },
            acknowledgedAt: null
        });

        for (const report of waiting) {
            const oldScore = report.priorityScore;
            const wasDelayed = report.isDelayed;

            if (!report.isDelayed && priority.isOverdue(report, now)) {
                const limit = priority.ACK_LIMIT_MINUTES[report.severity];
                report.isDelayed = true;
                report.delayedAt = now;
                report.statusHistory.push({
                    status: report.status,
                    note: `Delayed Response: not acknowledged within ${limit} min (${report.severity}).`,
                    by: "agent",
                    at: now
                });
            }

            applyPriority(report, now);

            if (report.priorityScore !== oldScore || report.isDelayed !== wasDelayed) {
                await report.save();
                await supabaseService.syncPublicReport(report);
            }
        }
    } catch (error) {
        console.error("Delay monitor error:", error.message);
    } finally {
        monitorRunning = false;
    }
}

function startDelayMonitor(intervalMs = 60000) {
    checkDelays();
    return setInterval(checkDelays, intervalMs);
}

module.exports = {
    processNewReport,
    reapplyAfterVerification,
    applyPriority,
    startDelayMonitor,
    checkDelays,
    BEFORE_ACK_STATUSES,
    OPEN_STATUSES
};
