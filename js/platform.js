/*
 * Data for the owners' admin section: every campsite on Happy Campers, how far each
 * one is through onboarding, and bookings and visits across all of them.
 *
 * Happy Campers, the demo campsite, comes from the real demo data in store.js. The
 * other campsites are made up, and so are their bookings and visits. Never put real
 * prospects in here: this file is public.
 *
 * Changes to onboarding are saved in this browser's localStorage.
 */
const HC_PLATFORM = (() => {
  const KEY = 'happy-campers-admin-v1';
  const STAGES = {
    contacted: 'Contacted', demo: 'Demo booked', setup: 'Setting up', pilot: 'Free pilot', live: 'Live', closed: 'Not now',
  };
  const ORDER = ['contacted', 'demo', 'setup', 'pilot', 'live'];
  const CHECKLIST = {
    details: 'Contact details and house rules added',
    units: 'Sites, capacity and rates loaded',
    map: 'Photos and site map added',
    imported: 'Existing bookings brought across',
    trained: 'Staff shown the manager console',
    tested: 'Test booking made and checked in',
  };
  const allDone = () => Object.keys(CHECKLIST);

  // name, region, max occupancy, days since each stage began, checklist items done, next step
  const SAMPLES = [
    ['Blue Heron Bend', 'Overberg', 84, { contacted: 176, demo: 168, setup: 160, pilot: 150, live: 96 }, 6, ''],
    ['Quiver Tree Rest', 'Cederberg', 48, { contacted: 150, demo: 139, setup: 131, pilot: 118, live: 61 }, 6, ''],
    ['Milkwood Cove', 'Garden Route', 120, { contacted: 128, demo: 120, setup: 104, pilot: 88, live: 33 }, 6, ''],
    ['Windpump Camp', 'Klein Karoo', 12, { contacted: 119, demo: 110, setup: 101, pilot: 90, live: 40 }, 6, 'Ask why bookings have stopped', 19],
    ['Fynbos Hollow', 'Overberg', 64, { contacted: 97, demo: 88, setup: 81, pilot: 66 }, 6, 'Agree a date to go live'],
    ['Dassie Rock', 'West Coast', 36, { contacted: 58, demo: 49, setup: 40, pilot: 21 }, 6, 'Two-week check-in call'],
    ['Old Mill Meadow', 'Winelands', 56, { contacted: 44, demo: 36, setup: 23 }, 3, 'Send the list of current bookings to import'],
    ['Rooibos Ridge', 'Cederberg', 40, { contacted: 25, demo: 15, setup: 6 }, 2, 'Load rates for the new season'],
    ['Starling Dam', 'Winelands', 72, { contacted: 16, demo: 4 }, 0, 'Walk them through the manager console'],
    ['Three Gums Farm', 'Garden Route', 30, { contacted: 27 }, 0, 'Second follow-up call'],
    ['Tortoise Creek', 'Klein Karoo', 24, { contacted: 5 }, 0, 'Send the demo link'],
    ['Protea Flats', 'West Coast', 20, { contacted: 70, demo: 60, closed: 52 }, 0, 'Try again before next season'],
  ];

  function seed() {
    const ago = (n) => HC.addDays(HC.today(), -n);
    const make = (id, name, region, heads, stages, done, next, quiet) => {
      const dates = Object.fromEntries(Object.entries(stages).map(([k, n]) => [k, ago(n)]));
      return {
        id, name, region, heads, dates, stage: Object.keys(stages).at(-1), next, owner: '', notes: '',
        done: allDone().slice(0, done), sample: true, startedOn: dates.pilot || null, quietFrom: quiet ? ago(quiet) : null,
      };
    };
    const own = { ...make('own', '', 'Overberg', 0, { contacted: 186, demo: 180, setup: 172, pilot: 160, live: 110 }, 6, ''), sample: false, own: true };
    return { version: 1, campsites: [own, ...SAMPLES.map((x, i) => make(`c${i + 1}`, ...x))] };
  }

  function load() {
    try { const p = JSON.parse(localStorage.getItem(KEY)); if (p?.campsites) return p; } catch (e) { console.warn('Resetting unreadable admin data', e); }
    const p = seed();
    save(p);
    return p;
  }
  const save = (p) => localStorage.setItem(KEY, JSON.stringify(p));
  const reset = () => { const p = seed(); save(p); return p; };

  /** Campsites with the demo campsite's name and size filled in from its own settings. */
  const campsites = (p, db) => p.campsites.map((c) => !c.own ? c : {
    ...c, name: db.settings.name, heads: db.sites.filter((s) => s.status === 'active').reduce((n, s) => n + s.capacity, 0),
  });

  const running = (c) => c.stage === 'pilot' || c.stage === 'live';
  const onboarding = (c) => ['contacted', 'demo', 'setup'].includes(c.stage);
  const daysInStage = (c) => HC.nights(c.dates[c.stage], HC.today());

  function setStage(c, stage) {
    if (stage === c.stage) return;
    // Going back a step forgets the later dates, so days in stage and the totals stay right
    if (stage !== 'closed') {
      delete c.dates.closed;
      ORDER.slice(ORDER.indexOf(stage) + 1).forEach((s) => delete c.dates[s]);
    }
    c.dates[stage] ||= HC.today();
    c.stage = stage;
    if (running(c)) c.startedOn ||= HC.today();
  }

  /** Was the campsite using Happy Campers (or paying for it) on a date? */
  const wasRunning = (c, day) => {
    const from = c.dates.pilot || c.dates.live;
    return !!from && from <= day && !(c.dates.closed <= day);
  };
  const wasLive = (c, day) => !!c.dates.live && c.dates.live <= day && !(c.dates.closed <= day);

  // ---------- bookings ----------
  const hash = (s) => [...s].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261);
  const HISTORY_DAYS = 182;

  /** Sample bookings, worked out from each date so they don't change from one day to the next. */
  function sampleBookings(c) {
    const t = HC.today();
    const list = [];
    if (!c.sample || !c.startedOn) return list;
    const oldest = HC.addDays(t, -HISTORY_DAYS);
    let made = c.startedOn < oldest ? oldest : HC.addDays(c.startedOn, 1);
    for (; made <= t; made = HC.addDays(made, 1)) {
      if (made >= (c.quietFrom || '9999') || made >= (c.dates.closed || '9999')) break;
      const r = HC.rng(hash(c.id + made));
      const settled = Math.min(1, 0.45 + HC.nights(c.startedOn, made) / 100); // bookings build up over the first weeks
      const n = Math.floor((c.heads / 24) * settled * (0.5 + r()) + r());
      for (let i = 0; i < n; i++) {
        const lead = Math.floor(r() * r() * 60);
        let arrive = HC.addDays(made, lead);
        const dow = HC.parse(arrive).getDay();
        if (dow >= 1 && dow <= 4 && r() < 0.6) arrive = HC.addDays(arrive, 5 - dow); // most stays start on a Friday
        const depart = HC.addDays(arrive, 1 + Math.floor(r() * r() * 6));
        const from = r();
        const source = arrive === made && from > 0.5 ? 'walk-in' : from < 0.72 ? 'online' : 'phone';
        const x = r();
        const status = x < 0.07 ? 'cancelled'
          : depart <= t ? (x < 0.1 ? 'no_show' : 'checked_out')
            : arrive < t ? 'checked_in'
              : x < 0.3 && source === 'online' && made >= HC.addDays(t, -2) ? 'pending' : 'confirmed';
        list.push({
          ref: `HC-${((hash(c.id + made + i) >>> 0) % 33554432).toString(32).toUpperCase().padStart(5, '0')}`,
          campsite: c.id, made, arrive, depart, people: 1 + Math.floor(r() * 5), status, source,
        });
      }
    }
    return list;
  }

  /** Every campsite's bookings. No guest names or contact details: owners don't need them here. */
  function bookings(p, db) {
    const own = db.bookings.map((b) => ({
      ref: b.ref, campsite: 'own', made: HC.fmt(new Date(b.createdAt)), arrive: b.arrive, depart: b.depart,
      people: b.adults + b.children, status: b.status, source: b.source,
    }));
    return [...own, ...p.campsites.flatMap(sampleBookings)];
  }

  // ---------- visits ----------
  /** Sample visits for a date, in the shape usage.js records. `booked` is that day's online bookings. */
  function sampleUsage(day, booked) {
    const r = HC.rng(hash(`visits${day}`));
    const share = (total, parts) => { // split a total so the parts still add up to it
      let left = total;
      return Object.fromEntries(parts.map(([k, w], i) => {
        const n = i === parts.length - 1 ? left : Math.min(left, Math.round(total * w * (0.85 + r() * 0.3)));
        left -= n;
        return [k, n];
      }));
    };
    const start = Math.round(booked * (1.7 + r() * 0.5)) + Math.floor(r() * 3);
    const guest = Math.round(start * (3 + r())) + 4;
    const visits = Math.round(guest * (1.45 + r() * 0.3)) + 6;
    return {
      visits, phone: Math.round(visits * (0.62 + r() * 0.12)), steps: { guest, start, done: booked },
      sources: share(visits, [['search', 0.38], ['social', 0.24], ['other', 0.1], ['direct', 1]]),
      pages: share(Math.round(visits * 2.6), [['home', 0.22], ['find', 0.2], ['manage', 0.09], ['account', 0.05], ['manager', 0.12], ['book', 1]]),
    };
  }

  return { KEY, STAGES, ORDER, CHECKLIST, load, save, reset, campsites, running, onboarding, daysInStage, setStage, wasRunning, wasLive, bookings, sampleUsage };
})();
