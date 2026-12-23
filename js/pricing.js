// Happy Campers subscription pricing: one flat fee per campsite.
// The fee depends only on a campsite's maximum occupancy (how many people it can
// hold), not on booked guests. Up to FREE_CAMPERS is free; above that every
// campsite pays FEE_ZAR a month, billed in advance (decided by Jason, 2026-12-23).
// Plain ES module, no dependencies, works in the browser (GitHub Pages) and Node.

export const FREE_CAMPERS = 20;
export const FEE_ZAR = 300;

/**
 * Maximum occupancy of a campsite: the sum of each unit's max people
 * (pitches, chalets, rooms), or a single maxOccupancy figure if given.
 * site: { maxOccupancy?, units?: [{ name, maxPeople, count? }] }
 */
export function maxOccupancy(site) {
  if (Number.isFinite(site.maxOccupancy)) return site.maxOccupancy;
  return (site.units || []).reduce((sum, u) => sum + (u.maxPeople || 0) * (u.count ?? 1), 0);
}

/** Monthly fee in rand for a campsite that can hold this many campers. */
export const monthlyFee = (campers) => (campers > FREE_CAMPERS ? FEE_ZAR : 0);

export const formatZAR = (n) => "R" + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
