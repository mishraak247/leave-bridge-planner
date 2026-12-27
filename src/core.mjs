// Leave Bridge Planner core — exact optimum, no greedy guessing.
// DP over days x leave-budget x restricted-budget x current-run-length.
// Objective: maximise total days that fall inside breaks of >= minBreak days.
// A day only starts counting once its run reaches minBreak (retroactive credit),
// so scattered single leave days earn nothing — exactly how a break feels.

export const INDIA_CENTRAL_2027 = [
  ["2027-01-26", "Republic Day"], ["2027-03-10", "Id-ul-Fitr"],
  ["2027-03-23", "Holi"], ["2027-03-26", "Good Friday"],
  ["2027-04-15", "Ram Navami"], ["2027-04-19", "Mahavir Jayanti"],
  ["2027-05-17", "Id-ul-Zuha (Bakrid)"], ["2027-05-20", "Budha Purnima"],
  ["2027-06-16", "Muharram"], ["2027-08-15", "Independence Day"],
  ["2027-08-15", "Milad-un-Nabi"], ["2027-08-25", "Janmashtami (Vaishnav)"],
  ["2027-10-02", "Mahatma Gandhi's Birthday"], ["2027-10-09", "Dussehra (Vijaya Dashmi)"],
  ["2027-10-29", "Diwali (Deepavali)"], ["2027-11-14", "Guru Nanak's Birthday"],
  ["2027-12-25", "Christmas Day"],
].map(([date, name]) => ({ date, name }));

export const INDIA_RESTRICTED_2027_EXAMPLES = [
  ["2027-01-14", "Makar Sankranti"], ["2027-03-22", "Holika Dahan"],
  ["2027-04-14", "Vaisakhi / Vishu"], ["2027-04-16", "— example bridge day —"],
].filter(([, n]) => !n.startsWith("—")).map(([date, name]) => ({ date, name }));

const DAY = 86400000;
export const iso = (t) => new Date(t).toISOString().slice(0, 10);
export const parseDate = (s) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error(`Bad date "${s}", want YYYY-MM-DD`);
  const t = Date.parse(s + "T00:00:00Z");
  if (Number.isNaN(t) || iso(t) !== s) throw new Error(`Bad date "${s}"`);
  return t;
};

/** Parse "YYYY-MM-DD Name" lines (also comma/tab separated). */
export function parseHolidayLines(text) {
  const out = [];
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const m = line.match(/^(\d{4}-\d{2}-\d{2})[\s,\t]+(.+)$/) || line.match(/^(\d{4}-\d{2}-\d{2})$/);
    if (!m) throw new Error(`Cannot parse line: "${line}" (want: YYYY-MM-DD Name)`);
    parseDate(m[1]);
    out.push({ date: m[1], name: (m[2] || "Holiday").trim() });
  }
  return out;
}

/**
 * planLeave({start, end, holidays, restricted, weekend=[0,6], leaveBudget,
 *            restrictedBudget=0, minBreak=3})
 * weekend: JS UTC weekday numbers (0=Sun..6=Sat). Returns exact optimum.
 */
export function planLeave(opts) {
  const { holidays = [], restricted = [], weekend = [0, 6],
    leaveBudget, restrictedBudget = 0, minBreak = 3 } = opts;
  const start = parseDate(opts.start), end = parseDate(opts.end);
  if (end < start) throw new Error("end is before start");
  if (!Number.isInteger(leaveBudget) || leaveBudget < 0 || leaveBudget > 60)
    throw new Error("leaveBudget must be an integer 0..60");
  if (!Number.isInteger(restrictedBudget) || restrictedBudget < 0 || restrictedBudget > 20)
    throw new Error("restrictedBudget must be an integer 0..20");
  if (!Number.isInteger(minBreak) || minBreak < 2 || minBreak > 14)
    throw new Error("minBreak must be an integer 2..14");
  const n = Math.round((end - start) / DAY) + 1;
  if (n > 1100) throw new Error("range too large (max ~3 years)");

  const hol = new Map(), res = new Map();
  for (const h of holidays) hol.set(h.date, [...(hol.get(h.date) || []), h.name]);
  for (const h of restricted) res.set(h.date, [...(res.get(h.date) || []), h.name]);

  // kind: 0 working, 1 free (weekend/holiday), 2 restricted candidate
  const days = [];
  for (let i = 0; i < n; i++) {
    const t = start + i * DAY, date = iso(t), wd = new Date(t).getUTCDay();
    const isHol = hol.has(date), isWk = weekend.includes(wd);
    days.push({ date, weekday: wd, names: hol.get(date) || [],
      restrictedNames: res.get(date) || [],
      kind: (isHol || isWk) ? 1 : (res.has(date) ? 2 : 0) });
  }

  // dp[i][l][r][run][hasHoliday] — a break only counts if it contains a
  // holiday or taken restricted day (a plain weekend is not a bridge).
  const L = leaveBudget, R = restrictedBudget, M = minBreak;
  const CAP = M + L + 2 * Math.ceil((L + 2) / 5) + 7;
  const W = (CAP + 1) * 2;
  if ((n + 1) * (L + 1) * (R + 1) * W > 30000000)
    throw new Error("budgets too large for this range; reduce leave/restricted budget");
  const idx = (i, l, r, run, has) => ((i * (L + 1) + l) * (R + 1) + r) * W + run * 2 + has;
  const dp = new Float64Array((n + 1) * (L + 1) * (R + 1) * W).fill(-Infinity);
  const choice = new Int8Array(dp.length).fill(-1); // 0 work, 1 off-free, 2 leave, 3 restricted
  const parentRun = new Int8Array(dp.length).fill(-1);
  const parentHas = new Int8Array(dp.length).fill(-1);
  dp[idx(0, 0, 0, 0, 0)] = 0;
  for (let i = 0; i < n; i++) {
    for (let l = 0; l <= L; l++) for (let r = 0; r <= R; r++) for (let run = 0; run <= CAP; run++) for (let has = 0; has <= 1; has++) {
      const cur = dp[idx(i, l, r, run, has)];
      if (cur === -Infinity) continue;
      const d = days[i];
      const moves = [];
      if (d.kind === 1) moves.push([1, l, r]);
      else {
        moves.push([0, l, r]);                       // work it
        if (l < L) moves.push([2, l + 1, r]);        // spend leave
        if (d.kind === 2 && r < R) moves.push([3, l, r + 1]); // take restricted
      }
      for (const [mv, nl, nr] of moves) {
        let nrun, nhas, gain = 0;
        if (mv === 0) { nrun = 0; nhas = 0; }
        else {
          nrun = Math.min(CAP, run + 1);
          nhas = (has || d.names.length > 0 || mv === 3 || (mv === 2 && d.kind === 2)) ? 1 : 0;
          const wasCounted = run >= M && has;
          const nowCounted = nrun >= M && nhas;
          if (!wasCounted && nowCounted) gain = nrun;  // run just became a break
          else if (wasCounted) gain = 1;               // extending a break
        }
        const k = idx(i + 1, nl, nr, nrun, nhas);
        if (cur + gain > dp[k]) { dp[k] = cur + gain; choice[k] = mv; parentRun[k] = run; parentHas[k] = has; }
      }
    }
  }
  // Best final state: max break-days, then least leave, then least restricted.
  let best = null;
  for (let l = 0; l <= L; l++) for (let r = 0; r <= R; r++) for (let run = 0; run <= CAP; run++) for (let has = 0; has <= 1; has++) {
    const v = dp[idx(n, l, r, run, has)];
    if (v === -Infinity) continue;
    if (!best || v > best.v || (v === best.v && (l < best.l || (l === best.l && r < best.r))))
      best = { v, l, r, run, has };
  }
  // Reconstruct via stored parent runs.
  const taken = new Array(n).fill(0);
  let { l, r, run, has } = best;
  for (let i = n; i > 0; i--) {
    const k = idx(i, l, r, run, has);
    const mv = choice[k];
    taken[i - 1] = mv;
    run = parentRun[k]; has = parentHas[k];
    if (mv === 2) l--; else if (mv === 3) r--;
  }
  const breaks = buildBreaks(days, taken, M);
  const totalBreakDays = breaks.reduce((s, b) => s + b.length, 0);
  return {
    breaks, totalBreakDays,
    leaveUsed: taken.filter((x) => x === 2).length,
    restrictedUsed: taken.filter((x) => x === 3).length,
    leaveDates: days.filter((_, i) => taken[i] === 2).map((d) => d.date),
    restrictedDates: days.filter((_, i) => taken[i] === 3).map((d) => d.date),
    optimal: totalBreakDays === best.v,
    days, taken,
  };
}

function buildBreaks(days, taken, M) {
  const breaks = []; let s = -1;
  for (let i = 0; i <= days.length; i++) {
    const off = i < days.length && taken[i] !== 0;
    if (off && s < 0) s = i;
    if (!off && s >= 0) {
      const anchored = days.slice(s, i).some((d, j) => d.names.length || taken[s + j] === 3 || (taken[s + j] === 2 && d.restrictedNames.length));
      if (i - s >= M && anchored) breaks.push({
        start: days[s].date, end: days[i - 1].date, length: i - s,
        leaveDates: days.slice(s, i).filter((_, j) => taken[s + j] === 2).map((d) => d.date),
        restrictedDates: days.slice(s, i).filter((_, j) => taken[s + j] === 3).map((d) => d.date),
        holidays: days.slice(s, i).flatMap((d) => d.names),
      });
      s = -1;
    }
  }
  return breaks;
}

/** RFC 5545 calendar with one all-day event per break + reminder 14d before leave. */
export function toICS(plan, { name = "Leave plan", dtstamp = "20261227T000000Z" } = {}) {
  const esc = (s) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,");
  const basic = (d) => d.replace(/-/g, "");
  const plus1 = (d) => iso(parseDate(d) + DAY);
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//leave-bridge-planner//EN",
    `X-WR-CALNAME:${esc(name)}`];
  plan.breaks.forEach((b, i) => {
    lines.push("BEGIN:VEVENT", `UID:break-${i}-${basic(b.start)}@leave-bridge-planner`,
      `DTSTAMP:${dtstamp}`, `DTSTART;VALUE=DATE:${basic(b.start)}`,
      `DTEND;VALUE=DATE:${basic(plus1(b.end))}`,
      `SUMMARY:${esc(`Break: ${b.length} days off${b.holidays.length ? " — " + b.holidays.join(", ") : ""}`)}`,
      `DESCRIPTION:${esc(`Leave: ${b.leaveDates.join(", ") || "none"}. Restricted: ${b.restrictedDates.join(", ") || "none"}.`)}`);
    if (b.leaveDates.length) lines.push("BEGIN:VALARM", "ACTION:DISPLAY",
      `DESCRIPTION:${esc("Apply for leave: " + b.leaveDates.join(", "))}`,
      "TRIGGER:-P14D", "END:VALARM");
    lines.push("END:VEVENT");
  });
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}
