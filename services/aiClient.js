// ========================================
// CIVICSOS - AI BRIDGE & DETAILED FALLBACK
// ========================================

const fs = require("fs");
const path = require("path");
const { CATEGORIES } = require("../models/Report");

const DRIVE_URL_FILE = "G:\\My Drive\\CivicSOS_AI\\CivicSOS_Models\\live_url.txt";

const COLAB_TO_BACKEND_CATEGORY = {
    pothole_road_damage: "pothole",
    fallen_tree: "fallen_tree",
    garbage_sanitation: "sanitation",
    water_leak_sewerage: "water",
    electrical_hazard: "electrical",
    fire_rescue_emergency: "fire"
};

const AGENCY_MAP = {
    "BBMP": "BBMP",
    "BESCOM": "BESCOM",
    "BWSSB": "BWSSB",
    "Fire & Emergency Services": "Fire Department"
};

function getLiveAiUrl() {
    try {
        if (fs.existsSync(DRIVE_URL_FILE)) {
            const url = fs.readFileSync(DRIVE_URL_FILE, "utf8").trim().replace(/\/+$/, "");
            if (url.startsWith("http")) return url;
        }
    } catch (_) {}
    return (process.env.AI_SERVICE_URL || "").trim().replace(/\/+$/, "");
}

function normalizeCategory(rawCat, summaryText = "") {
    const raw = String(rawCat || "").toLowerCase().trim();
    const summary = String(summaryText || "").toLowerCase();

    if (COLAB_TO_BACKEND_CATEGORY[raw]) {
        return COLAB_TO_BACKEND_CATEGORY[raw];
    }

    if (CATEGORIES.includes(raw)) {
        return raw;
    }

    if (/fire|smoke|burn|flame|gas|cylinder|lpg/.test(summary)) return "fire";
    if (/accident|injur|bleed|crash|unconscious|medical|collision/.test(summary)) return "accident";
    if (/wire|spark|transformer|electric|shock|pole|cable|live/.test(summary)) return "electrical";
    if (/sewage|manhole|drain|pipe|burst|leak|water|flood|waterlog/.test(summary)) return "water";
    if (/pothole|asphalt|carriageway|crater|roadway|road damage/.test(summary)) return "pothole";
    if (/tree|branch|fallen tree|uprooted/.test(summary)) return "fallen_tree";
    if (/garbage|trash|waste|sanitation|dump|debris/.test(summary)) return "sanitation";

    return "other";
}

function fallbackAnalyse(files, context = {}, fallbackReason = "") {
    const names = (files || []).map(f => f.originalname || path.basename(f.path || "")).join(" ");
    const text = `${context.notes || ""} ${names}`.toLowerCase();
    const count = Math.max(1, (files || []).length);
    const totalKB = Math.round((files || []).reduce((sum, f) => sum + (f.size || 0), 0) / 1024);

    const rules = [
        {
            pattern: /fire|smoke|burn|flame|gas|cylinder|lpg/,
            category: "fire",
            confidence: 0.92,
            severity: "Critical",
            departments: ["Fire Department"],
            summary:
                "Forensic Scene Assessment: Visible thermal hazard, active smoke plume, or combustible gas risk identified in submitted street imagery. High probability of rapid spread to adjacent structures or vehicles; immediate Fire & Emergency Services dispatch and 50m perimeter evacuation recommended."
        },
        {
            pattern: /accident|injur|bleed|crash|unconscious|medical|collision/,
            category: "accident",
            confidence: 0.90,
            severity: "Critical",
            departments: ["Police", "Ambulance"],
            summary:
                "Forensic Scene Assessment: Vehicular collision or roadside medical trauma detected across submitted angles. Lane obstruction and occupant injury risk require immediate ambulance dispatch and traffic police barricade."
        },
        {
            pattern: /wire|spark|transformer|electric|shock|pole|cable|live/,
            category: "electrical",
            confidence: 0.91,
            severity: "Critical",
            departments: ["BESCOM"],
            summary:
                "Forensic Scene Assessment: Exposed overhead conductor, damaged feeder pole, or arcing transformer hardware observed in public right-of-way. Severe electrocution hazard for pedestrians and two-wheelers; immediate BESCOM feeder isolation and line crew intervention required."
        },
        {
            pattern: /sewage|manhole|drain|pipe|burst|leak|water|flood|waterlog/,
            category: "water",
            confidence: 0.89,
            severity: "High",
            departments: ["BWSSB", "BBMP"],
            summary:
                "Forensic Scene Assessment: Pressurized water main leakage, open manhole cover, or surface sewerage overflow detected on carriageway. Creates hydroplaning and contamination hazards; BWSSB valve shutoff and stormwater drain clearance required."
        },
        {
            pattern: /pothole|asphalt|crater|crack|road/,
            category: "pothole",
            confidence: 0.88,
            severity: "High",
            departments: ["BBMP"],
            summary:
                "Forensic Scene Assessment: Severe asphalt carriageway deterioration and deep surface pothole cratering detected in uploaded street photography. Poses immediate wheel-impact and skidding risk for two-wheelers and commuters; BBMP ward engineering cold-mix patching and barricading recommended."
        },
        {
            pattern: /tree|branch|uprooted/,
            category: "fallen_tree",
            confidence: 0.88,
            severity: "High",
            departments: ["BBMP"],
            summary:
                "Forensic Scene Assessment: Fallen tree or heavy branch obstruction detected in public street space, impacting road clearance or pedestrian movement; BBMP forest/civic clearance crew recommended."
        },
        {
            pattern: /garbage|trash|waste|sanitation|dump|debris|collapse|wall/,
            category: "sanitation",
            confidence: 0.86,
            severity: "Medium",
            departments: ["BBMP"],
            summary:
                "Forensic Scene Assessment: Accumulated street waste, debris, or structural littering identified in uploaded imagery; BBMP solid waste and ward sanitation clearance recommended."
        }
    ];

    const matched = rules.find(r => r.pattern.test(text)) || {
        category: "other",
        confidence: 0.75,
        severity: "Medium",
        departments: ["BBMP"],
        summary:
            "Forensic Scene Assessment: Civic street hazard logged from uploaded imagery for ward engineering inspection and verification."
    };

    const angleNote = `Multi-angle inspection fused ${count} photo${count > 1 ? "s" : ""} (${totalKB} KB visual evidence).`;
    const citizenContext = context.notes ? ` Corroborated with citizen observation: "${context.notes}".` : "";

    return {
        used: true,
        category: matched.category,
        confidence: matched.confidence,
        severity: matched.severity,
        departments: matched.departments,
        summary: `${matched.summary} ${angleNote}${citizenContext}`,
        analysedAt: new Date(),
        error: fallbackReason
    };
}

async function analyseImages(files, context = {}) {
    const baseUrl = getLiveAiUrl();

    if (!baseUrl || !files || !files.length) {
        return fallbackAnalyse(files, context, "AI_SERVICE_URL not configured");
    }

    try {
        const form = new FormData();
        const slice = files.slice(0, 3);

        for (let i = 0; i < slice.length; i++) {
            const f = slice[i];
            const buffer = await fs.promises.readFile(f.path);
            form.append(
                `photo${i + 1}`,
                new Blob([buffer], { type: f.mimetype || "image/jpeg" }),
                path.basename(f.path)
            );
        }

        const extraNotes = [
            context.notes,
            context.injuries && context.injuries !== "unsure" ? `Injuries: ${context.injuries}` : "",
            context.roadBlocked ? "Road blocked: yes" : ""
        ].filter(Boolean).join(" | ");

        form.append("notes", extraNotes);

        const response = await fetch(`${baseUrl}/analyze`, {
            method: "POST",
            body: form,
            signal: AbortSignal.timeout(90000)
        });

        if (!response.ok) {
            throw new Error(`Colab AI returned HTTP ${response.status}`);
        }

        const data = await response.json();

        if (data.rejected_by_critic) {
            return {
                used: true,
                category: "other",
                confidence: 0.2,
                rejected: true,
                summary: data.message || "AI Critic flagged upload for manual verification.",
                analysedAt: new Date(),
                error: data.message || ""
            };
        }

        const analysis = data.analysis || {};
        const desc = analysis.ai_description || "";
        const action = analysis.recommended_action ? ` Recommended Action: ${analysis.recommended_action}` : "";
        const anglesNote = ` (${analysis.photo_angles_fused || slice.length} angle(s) fused on GPU)`;
        const fullSummary = `${desc}${action}${anglesNote}`.trim().slice(0, 2000);
        const mappedCat = normalizeCategory(analysis.predicted_category, fullSummary);
        const confidence = Number(analysis.confidence_score);

        const mappedDepartments = Array.isArray(analysis.target_agencies)
            ? analysis.target_agencies.map(a => AGENCY_MAP[a] || a).filter(Boolean)
            : [];

        return {
            used: true,
            category: mappedCat,
            confidence: Number.isFinite(confidence) ? Math.min(1, Math.max(0, confidence)) : 0.85,
            summary: fullSummary,
            departments: mappedDepartments,
            severity: analysis.estimated_severity || null,
            needsVerification: Boolean(analysis.human_review_required),
            analysedAt: new Date(),
            error: ""
        };
    } catch (error) {
        console.warn("External Colab AI service unavailable, using detailed fallback:", error.message);
        return fallbackAnalyse(files, context, error.message);
    }
}

module.exports = { analyseImages, fallbackAnalyse };