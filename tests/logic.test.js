// Run with:  npm run test:logic
const assert = require("assert");
const p = require("../services/priority");
const d = require("../services/duplicates");
const { fallbackAnalyse } = require("../services/aiClient");

let passed = 0;
function test(name, fn) {
    fn();
    passed++;
    console.log("✓", name);
}

const now = new Date("2026-11-28T10:00:00Z");
const minutesAgo = m => new Date(now - m * 60000);

test("Fire with injuries and blocked road is Critical", () => {
    const r = {
        category: "fire",
        userReported: { injuries: "yes", roadBlocked: true },
        createdAt: now
    };
    const result = p.calculatePriority(r, now);
    assert.strictEqual(result.score, 75);
    assert.strictEqual(result.severity, "Critical");
});

test("AI fallback automatically classifies fire & generates description", () => {
    const ai = fallbackAnalyse([{ originalname: "fire_smoke.jpg" }], { notes: "" });
    assert.strictEqual(ai.used, true);
    assert.strictEqual(ai.category, "fire");
    assert.ok(ai.summary.includes("AI Scene Analysis"));
});

test("Departments map cleanly to the 4 authority dashboards", () => {
    assert.deepStrictEqual(p.selectDepartments({ category: "fire" }), ["Fire Department"]);
    assert.deepStrictEqual(p.selectDepartments({ category: "electrical" }), ["BESCOM"]);
    assert.deepStrictEqual(p.selectDepartments({ category: "water" }), ["BWSSB"]);
    assert.deepStrictEqual(p.selectDepartments({ category: "fallen_tree" }), ["BBMP"]);
});

test("Reports 100 m apart are duplicates, 1 km apart are not", () => {
    const newR = { latitude: 12.9716, longitude: 77.5946 };
    const near = { _id: 1, trackingCode: "A", latitude: 12.9725, longitude: 77.5946 };
    const far = { _id: 2, trackingCode: "B", latitude: 12.9806, longitude: 77.5946 };

    const result = d.findDuplicate(newR, [far, near]);
    assert.strictEqual(result.match.trackingCode, "A");
    assert.strictEqual(d.findDuplicate(newR, [far]), null);
});

console.log(`\nAll ${passed} tests passed.`);
