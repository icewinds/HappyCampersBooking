// Happy Campers per-head subscription pricing.
// Billing is on a campsite's maximum occupancy (how many people it can hold),
// not on booked guests. Sites with FREE_HEADS or fewer pay nothing; above that,
// every head is charged at RATE_ZAR per month (16 heads = R16).
// Plain ES module, no dependencies, works in the browser (GitHub Pages) and Node.

export const FREE_HEADS = 15;
export const RATE_ZAR = 1;
// "all": once over the limit, every head is charged (decided by Jason, 2026-12-20).
// "excess": only heads above the limit are charged.
export const CHARGE_MODE = "all";
// Small bills are carried forward until the balance reaches this, or 3 months pass.
export const MIN_COLLECT_ZAR = 50;
export const MAX_CARRY_MONTHS = 3;

/**
 * Maximum occupancy of a campsite: the sum of each unit's max people
 * (pitches, chalets, rooms), or a single maxOccupancy figure if given.
 * site: { maxOccupancy?, units?: [{ name, maxPeople, count? }] }
 */
export function maxOccupancy(site) {
  if (Number.isFinite(site.maxOccupancy)) return site.maxOccupancy;
  return (site.units || []).reduce((sum, u) => sum + (u.maxPeople || 0) * (u.count ?? 1), 0);
}

/**
 * Billable heads for a month. If the manager changed capacity during the month,
 * pass history: [{ from:"YYYY-MM-DD", maxOccupancy }] and the highest value in
 * force at any point in the month is used.
 */
export function billableHeads(site, year, month, history = []) {
  const start = Date.UTC(year, month - 1, 1);
  const end = Date.UTC(year, month, 1);
  const sorted = [...history].sort((a, b) => a.from.localeCompare(b.from));
  let inForceAtStart = null;
  let peak = 0;
  for (const h of sorted) {
    const t = Date.parse(h.from + "T00:00:00Z");
    if (t <= start) inForceAtStart = h.maxOccupancy;
    else if (t < end) peak = Math.max(peak, h.maxOccupancy);
  }
  if (!sorted.length) return maxOccupancy(site);
  return Math.max(peak, inForceAtStart ?? 0);
}

/** Monthly fee in rand for a head count. */
export function monthlyFee(heads, { freeHeads = FREE_HEADS, rate = RATE_ZAR, mode = CHARGE_MODE } = {}) {
  if (heads <= freeHeads) return 0;
  const billable = mode === "excess" ? heads - freeHeads : heads;
  return Math.round(billable * rate * 100) / 100;
}

/** Statement for one campsite and month. carried = unpaid balance brought forward. */
export function statement(site, year, month, { carried = 0, carriedMonths = 0, history = [], ...opts } = {}) {
  const heads = billableHeads(site, year, month, history);
  const fee = monthlyFee(heads, opts);
  const balance = Math.round((carried + fee) * 100) / 100;
  const months = balance > 0 ? carriedMonths + 1 : 0;
  const collect = balance > 0 && (balance >= MIN_COLLECT_ZAR || months >= MAX_CARRY_MONTHS);
  return {
    period: `${year}-${String(month).padStart(2, "0")}`,
    heads,
    freeHeads: opts.freeHeads ?? FREE_HEADS,
    fee,
    balance,
    action: balance === 0 ? "nothing due" : collect ? "collect" : "carry forward",
    carriedMonths: collect ? 0 : months,
  };
}

export const formatZAR = (n) => "R" + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
