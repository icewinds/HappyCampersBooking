// Happy Campers per-head subscription pricing.
// Campsites with FREE_HEADS or fewer heads in a month pay nothing.
// Above that they pay RATE_ZAR per head per month.
// Plain ES module, no dependencies, works in the browser (GitHub Pages) and Node.

export const FREE_HEADS = 15;
export const RATE_ZAR = 1;
// "all": once over the limit, every head is charged (16 heads = R16).
// "excess": only heads above the limit are charged (16 heads = R1).
export const CHARGE_MODE = "all";
// Small bills are carried forward until the balance reaches this, or 3 months pass.
export const MIN_COLLECT_ZAR = 50;
export const MAX_CARRY_MONTHS = 3;

const DAY = 86400000;
const toDate = (d) => (d instanceof Date ? d : new Date(d + "T00:00:00Z"));

// Billing month as [start, endExclusive) in UTC. month is 1-12.
function monthRange(year, month) {
  return [Date.UTC(year, month - 1, 1), Date.UTC(year, month, 1)];
}

// A stay overlaps the month if any night falls inside it.
// checkIn is the first night; checkOut is the departure day (not a night).
function overlaps(booking, start, end) {
  const inT = toDate(booking.checkIn).getTime();
  const outT = toDate(booking.checkOut).getTime();
  return inT < end && outT > start && outT > inT;
}

function guestKey(g) {
  if (g.idNumber) return "id:" + String(g.idNumber).replace(/\s+/g, "").toUpperCase();
  return "np:" + String(g.name || "").trim().toLowerCase() + "|" + String(g.phone || "").replace(/\D/g, "");
}

/**
 * Count billable heads for one campsite in one month.
 * bookings: [{ status, checkIn:"YYYY-MM-DD", checkOut:"YYYY-MM-DD", partySize, guests:[{name, phone, idNumber}] }]
 * Each named guest counts once per month across bookings; unnamed party members count per booking.
 */
export function countHeads(bookings, year, month) {
  const [start, end] = monthRange(year, month);
  const named = new Set();
  let anonymous = 0;
  for (const b of bookings) {
    if (b.status === "cancelled" || b.status === "no-show") continue;
    if (!overlaps(b, start, end)) continue;
    const guests = b.guests || [];
    for (const g of guests) named.add(guestKey(g));
    anonymous += Math.max(0, (b.partySize || guests.length) - guests.length);
  }
  return named.size + anonymous;
}

/** Monthly fee in rand for a head count. */
export function monthlyFee(heads, { freeHeads = FREE_HEADS, rate = RATE_ZAR, mode = CHARGE_MODE } = {}) {
  if (heads <= freeHeads) return 0;
  const billable = mode === "excess" ? heads - freeHeads : heads;
  return Math.round(billable * rate * 100) / 100;
}

/** Statement for one campsite and month. carried = unpaid balance brought forward, carriedMonths = how many months it has been carried. */
export function statement(bookings, year, month, { carried = 0, carriedMonths = 0, ...opts } = {}) {
  const heads = countHeads(bookings, year, month);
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
