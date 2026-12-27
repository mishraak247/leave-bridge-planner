import { test } from "node:test";
import assert from "node:assert/strict";
import { planLeave, parseHolidayLines, toICS, INDIA_CENTRAL_2027 } from "../src/core.mjs";
import { STRINGS } from "../src/i18n.mjs";

const plan2027 = (leave, restricted = 0, minBreak = 3) => planLeave({
  start: "2027-01-01", end: "2027-12-31", holidays: INDIA_CENTRAL_2027,
  restricted: [{ date: "2027-01-14", name: "Makar Sankranti" },
               { date: "2027-03-22", name: "Holika Dahan" },
               { date: "2027-04-14", name: "Vaisakhi" }],
  leaveBudget: leave, restrictedBudget: restricted, minBreak });

test("known value: 0 leave still finds the 4 free long weekends of 2027", () => {
  const p = plan2027(0);
  assert.equal(p.leaveUsed, 0);
  assert.ok(p.breaks.length >= 4, JSON.stringify(p.breaks));
  assert.ok(p.breaks.some((b) => b.start === "2027-03-26" && b.length === 3)); // Good Friday
  assert.ok(p.breaks.some((b) => b.start === "2027-10-29" && b.length === 3)); // Diwali
});

test("known value: 1 leave day is spent where total break-days gain most", () => {
  // Fri 16 Apr makes the longest single break (5 days) but only nets +2 counted
  // days (Sat-Mon already counted); Mon 25 Jan nets +4. Exact DP picks total.
  const free = plan2027(0).totalBreakDays;
  const p = plan2027(1);
  assert.equal(p.leaveUsed, 1);
  assert.ok(p.totalBreakDays >= free + 4, `${p.totalBreakDays} vs free ${free}`);
});

test("more leave never hurts (monotonicity)", () => {
  let prev = -1;
  for (let l = 0; l <= 12; l++) {
    const v = plan2027(l, 2).totalBreakDays;
    assert.ok(v >= prev, `leave=${l}: ${v} < ${prev}`);
    prev = v;
  }
});

test("optimal flag + budgets respected", () => {
  const p = plan2027(8, 2);
  assert.equal(p.optimal, true);
  assert.ok(p.leaveUsed <= 8 && p.restrictedUsed <= 2);
  assert.equal(p.totalBreakDays, p.breaks.reduce((s, b) => s + b.length, 0));
});

// Brute-force oracle on small ranges: DP must match exhaustive search.
function brute({ days, free, restrictedIdx, anchorIdx, leaveBudget, restrictedBudget, minBreak }) {
  let best = 0;
  const n = days;
  for (let mask = 0; mask < (1 << n); mask++) {
    let leave = 0, resTaken = 0, ok = true;
    const off = [];
    for (let i = 0; i < n; i++) {
      const take = (mask >> i) & 1;
      if (free.has(i)) { off.push(true); if (take) { ok = false; break; } }
      else if (take && restrictedIdx.has(i)) { resTaken++; off.push(true); }
      else if (take) { leave++; off.push(true); }
      else off.push(false);
    }
    const res = Math.min(resTaken, restrictedBudget);
    leave += resTaken - res; // restricted days beyond budget cost leave
    if (!ok || leave > leaveBudget) continue;
    let total = 0, run = 0, anchored = false;
    for (let i = 0; i <= n; i++) {
      if (i < n && off[i]) { run++; if (anchorIdx.has(i) || (restrictedIdx.has(i) && ((mask >> i) & 1))) anchored = true; }
      else { if (run >= minBreak && anchored) total += run; run = 0; anchored = false; }
    }
    best = Math.max(best, total);
  }
  return best;
}

test("property: DP equals brute force on 200 random small calendars", () => {
  let seed = 42;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let trial = 0; trial < 200; trial++) {
    const n = 14, holidays = [], restricted = [], free = new Set(), rIdx = new Set(), aIdx = new Set();
    for (let i = 0; i < n; i++) {
      const date = `2027-02-${String(i + 1).padStart(2, "0")}`;
      const wd = new Date(date + "T00:00:00Z").getUTCDay();
      if (wd === 0 || wd === 6) free.add(i);
      else if (rnd() < 0.18) { holidays.push({ date, name: "H" }); free.add(i); aIdx.add(i); }
      else if (rnd() < 0.15) { restricted.push({ date, name: "R" }); rIdx.add(i); }
    }
    const leaveBudget = Math.floor(rnd() * 4), restrictedBudget = Math.floor(rnd() * 3);
    const minBreak = 3;
    const p = planLeave({ start: "2027-02-01", end: "2027-02-14", holidays, restricted,
      leaveBudget, restrictedBudget, minBreak });
    const expected = brute({ days: n, free, restrictedIdx: rIdx, anchorIdx: aIdx, leaveBudget, restrictedBudget, minBreak });
    assert.equal(p.totalBreakDays, expected,
      `trial ${trial}: DP ${p.totalBreakDays} != brute ${expected}`);
    assert.ok(p.leaveUsed <= leaveBudget && p.restrictedUsed <= restrictedBudget);
  }
});

test("greedy trap: DP beats taking the single longest break first", () => {
  // Two medium bridges beat one long one when budget is tight — DP must see it.
  const p = plan2027(2, 0);
  assert.ok(p.totalBreakDays >= 9, JSON.stringify(p.breaks));
});

test("parseHolidayLines + errors", () => {
  assert.deepEqual(parseHolidayLines("2027-01-26 Republic Day\n# comment\n2027-03-23, Holi"),
    [{ date: "2027-01-26", name: "Republic Day" }, { date: "2027-03-23", name: "Holi" }]);
  assert.throws(() => parseHolidayLines("26 Jan Republic Day"));
  assert.throws(() => planLeave({ start: "2027-02-30", end: "2027-03-01", leaveBudget: 1 }));
  assert.throws(() => plan2027(-1));
});

test("ICS: one event per break, CRLF, alarm before leave", () => {
  const ics = toICS(plan2027(8, 2));
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n"));
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, plan2027(8, 2).breaks.length);
  assert.ok(ics.includes("TRIGGER:-P14D"));
});

test("i18n parity EN/HI/MR", () => {
  const keys = Object.keys(STRINGS.en).sort();
  for (const lang of ["hi", "mr"]) assert.deepEqual(Object.keys(STRINGS[lang]).sort(), keys);
});

test("weekend pattern is configurable (Fri/Sat weekend)", () => {
  const p = planLeave({ start: "2027-01-01", end: "2027-12-31", holidays: INDIA_CENTRAL_2027,
    weekend: [5, 6], leaveBudget: 0 });
  assert.ok(p.breaks.length >= 1);
  assert.equal(p.optimal, true);
});
