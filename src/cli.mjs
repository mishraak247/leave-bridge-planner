#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { planLeave, parseHolidayLines, toICS, INDIA_CENTRAL_2027, INDIA_RESTRICTED_2027_EXAMPLES } from "./core.mjs";

const args = process.argv.slice(2);
const get = (flag, dflt) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : dflt; };
if (args.includes("--help") || args.includes("-h")) {
  console.log(`leave-bridge-planner — exact best breaks your leave can buy

Usage:
  leave-bridge-planner [--leave 8] [--restricted 2] [--min-break 3]
                       [--year 2027] [--holidays file.txt] [--restricted-file file.txt]
                       [--weekend sat,sun] [--ics out.ics] [--json]

Default holidays: India Central Government 2027 preset (check your office list).
Holiday files: one per line, "YYYY-MM-DD Name".`);
  process.exit(0);
}
const year = get("--year", "2027");
const holidays = get("--holidays") ? parseHolidayLines(readFileSync(get("--holidays"), "utf8")) : INDIA_CENTRAL_2027;
const restricted = get("--restricted-file") ? parseHolidayLines(readFileSync(get("--restricted-file"), "utf8")) : INDIA_RESTRICTED_2027_EXAMPLES;
const wdMap = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
const weekend = get("--weekend", "sat,sun").split(",").map((s) => wdMap[s.trim().toLowerCase()]);
if (weekend.some((x) => x === undefined)) { console.error("Bad --weekend, use e.g. sat,sun"); process.exit(2); }

try {
  const plan = planLeave({
    start: `${year}-01-01`, end: `${year}-12-31`, holidays, restricted, weekend,
    leaveBudget: Number(get("--leave", "8")),
    restrictedBudget: Number(get("--restricted", "2")),
    minBreak: Number(get("--min-break", "3")),
  });
  if (get("--ics")) writeFileSync(get("--ics"), toICS(plan));
  if (args.includes("--json")) {
    const { days, taken, ...rest } = plan;
    console.log(JSON.stringify(rest, null, 2));
  } else {
    console.log(`Best plan: ${plan.breaks.length} breaks, ${plan.totalBreakDays} days off, ` +
      `${plan.leaveUsed} leave + ${plan.restrictedUsed} restricted used (optimal: ${plan.optimal})`);
    for (const b of plan.breaks)
      console.log(`  ${b.start} → ${b.end}  ${b.length} days` +
        (b.holidays.length ? `  [${b.holidays.join(", ")}]` : "") +
        (b.leaveDates.length ? `  leave: ${b.leaveDates.join(", ")}` : "  no leave needed") +
        (b.restrictedDates.length ? `  restricted: ${b.restrictedDates.join(", ")}` : ""));
  }
} catch (e) { console.error("Error:", e.message); process.exit(2); }
