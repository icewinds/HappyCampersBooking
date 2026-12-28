/*
 * Campelo demo data layer.
 *
 * This proof of concept has no server: everything lives in the browser's
 * localStorage under one key, so the guest site and the manager console
 * (same origin) share the same "database". In a real deployment this module
 * is the seam where calls to a backend API would go.
 */
const HC = (() => {
  // Storage keys keep the product's old name, so data already saved in a browser still loads.
  const KEY = 'happy-campers-demo-v1';
  const SESSION_KEY = 'happy-campers-demo-account'; // id of the signed-in guest account

  // ---------- date helpers (dates are local 'YYYY-MM-DD' strings) ----------
  const pad = (n) => String(n).padStart(2, '0');
  const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const today = () => fmt(new Date());
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return fmt(d); };
  const nights = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
  const pretty = (s, opts = { weekday: 'short', day: 'numeric', month: 'short' }) =>
    parse(s).toLocaleDateString(undefined, opts);

  // ---------- misc helpers ----------
  // ID types a guest can check in with, and the label for the number field that goes with each.
  const ID_NUMBER_LABELS = { Passport: 'Passport number', 'Driving licence': 'Driving licence number', 'National ID': 'National ID number' };
  const ID_TYPES = Object.keys(ID_NUMBER_LABELS);
  const idNumberLabel = (type) => ID_NUMBER_LABELS[type] || 'ID number';
  /** Keep the number field's label in step with the chosen ID type. */
  const bindIdLabel = (select, input) => select.addEventListener('change', () => {
    input.labels[0].textContent = idNumberLabel(select.value);
  });
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = (p) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  const makeRef = (db) => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let ref;
    do {
      ref = 'CP-' + Array.from({ length: 5 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    } while (db.bookings.some((b) => b.ref === ref));
    return ref;
  };

  const SITE_TYPES = {
    tent: 'Tent pitch',
    rv: 'RV / caravan',
    cabin: 'Cabin',
    glamping: 'Glamping',
    lodge: 'Lodge',
  };

  const STATUS = {
    pending: 'Pending approval',
    confirmed: 'Confirmed',
    checked_in: 'Checked in',
    checked_out: 'Checked out',
    cancelled: 'Cancelled',
    no_show: 'No-show',
  };
  // Statuses that hold a site (block availability).
  const HOLDING = ['pending', 'confirmed', 'checked_in', 'checked_out'];

  // How an extra is charged. 'day' extras are hired for days the guest picks.
  const EXTRA_UNITS = {
    night: { label: 'Per night, for the whole stay', short: 'a night' },
    day: { label: 'Per day, guest picks the days', short: 'a day' },
    stay: { label: 'Once per item', short: 'each' },
  };
  // stock: how many can be out at once; null means it never runs out.
  const SAMPLE_EXTRAS = [
    ['hot-tub', 'Wood-fired hot tub', 'night', 450, 2, 'Set up at your site and filled before you arrive. Wood included.'],
    ['kayak', 'Double kayak', 'day', 250, 4, 'With paddles and life jackets.'],
    ['sup', 'Paddleboard', 'day', 200, 3, 'With a paddle and leash.'],
    ['bike', 'Mountain bike', 'day', 180, 4, 'With a helmet.'],
    ['firewood', 'Bag of firewood', 'stay', 45, null, 'Waiting at your site when you arrive.'],
  ];
  const sampleExtras = () => SAMPLE_EXTRAS.map(([id, name, unit, price, stock, description]) =>
    ({ id, name, unit, price, stock, description, status: 'active' }));

  // Settings added after the first release; merged into older saved data on load.
  const SETTINGS_EXTRA = {
    phone: '+27 21 555 0199',
    email: 'stay@smallfield.example',
    address: 'River Road, Swellendam, Western Cape',
    cancellationPolicy: 'Free cancellation online until the day before arrival.',
    petPolicy: 'Dogs welcome on tent and RV sites and in the Lakeside Lodge. Keep them on a lead.',
  };
  const SITE_DESCRIPTIONS = {
    tent: 'A flat grass pitch with space for a family tent and a car alongside.',
    rv: 'A level stand for a caravan or motorhome, close to the ablution block.',
    cabin: 'A wooden cabin with beds made up, a kitchenette and a stoep for braais.',
    glamping: 'A furnished bell tent with real beds, linen and lanterns.',
    lodge: 'A self-catering lodge on the water with room for a big family or two.',
  };

  // ---------- seed data ----------
  function rng(seed) { // mulberry32, so the demo looks the same every reset
    return () => {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function seed() {
    const r = rng(42);
    const pick = (a) => a[Math.floor(r() * a.length)];
    const sites = [
      ['T1', 'Riverside 1', 'tent', 4, 220, ['River view', 'Fire pit']],
      ['T2', 'Riverside 2', 'tent', 4, 220, ['River view', 'Fire pit']],
      ['T3', 'Meadow 3', 'tent', 6, 200, ['Picnic table', 'Near showers']],
      ['T4', 'Meadow 4', 'tent', 6, 200, ['Picnic table', 'Near showers']],
      ['T5', 'Woodland 5', 'tent', 2, 180, ['Secluded', 'Hammock posts']],
      ['R1', 'Hook-up 1', 'rv', 6, 380, ['Electric 16A', 'Water', 'Grey waste']],
      ['R2', 'Hook-up 2', 'rv', 6, 380, ['Electric 16A', 'Water', 'Grey waste']],
      ['R3', 'Hook-up 3', 'rv', 6, 420, ['Electric 32A', 'Water', 'Sewer', 'Hardstanding']],
      ['R4', 'Hook-up 4', 'rv', 4, 350, ['Electric 16A', 'Grass']],
      ['C1', 'Pine Cabin', 'cabin', 4, 850, ['Bunk beds', 'Kitchenette', 'Deck']],
      ['C2', 'Oak Cabin', 'cabin', 5, 950, ['Double + bunks', 'Kitchenette', 'Wood stove']],
      ['C3', 'Birch Cabin', 'cabin', 2, 750, ['Double bed', 'Lake view']],
      ['G1', 'Bell Tent Aurora', 'glamping', 4, 1100, ['Real beds', 'Fire pit', 'Fairy lights']],
      ['L1', 'Lakeside Lodge', 'lodge', 8, 1800, ['3 bedrooms', 'Full kitchen', 'Hot tub', 'Pet friendly']],
    ].map(([id, name, type, capacity, rate, amenities]) => ({
      id, name, type, capacity, rate, amenities, status: 'active', notes: '',
      description: SITE_DESCRIPTIONS[type], photo: '', map: null,
    }));
    sites[4].status = 'maintenance';
    sites[4].notes = 'Drainage work until further notice';

    const first = ['Ava', 'Liam', 'Noah', 'Mia', 'Zara', 'Ethan', 'Chloe', 'Lucas', 'Amara', 'Oliver', 'Isla', 'Mateo',
      'Sofia', 'Kai', 'Leah', 'Thabo', 'Priya', 'Jack', 'Elena', 'Finn', 'Nadia', 'Owen', 'Hana', 'Ruben'];
    const last = ['Smith', 'Naidoo', 'Murphy', 'Okafor', 'Jensen', 'Garcia', 'Walsh', 'Botha', 'Kim', 'Rossi',
      'Patel', 'Dubois', 'Evans', 'Nkosi', 'Novak', 'Clarke'];
    const countries = ['South Africa', 'South Africa', 'South Africa', 'Namibia', 'Botswana', 'United Kingdom', 'Germany', 'Netherlands'];
    const guests = Array.from({ length: 24 }, (_, i) => {
      const f = first[i], l = pick(last);
      return {
        id: `g${i + 1}`,
        firstName: f, lastName: l,
        email: `${f}.${l}${i}@example.com`.toLowerCase(),
        phone: `+27 8${Math.floor(r() * 4) + 1} ${String(1000000 + Math.floor(r() * 8999999)).slice(0, 3)} ${String(1000 + Math.floor(r() * 8999))}`,
        address: `${10 + Math.floor(r() * 180)} ${pick(['High St', 'Mill Lane', 'Park Rd', 'Church St', 'Station Rd'])}`,
        country: pick(countries),
        idType: pick(ID_TYPES),
        idNumber: Math.random().toString(36).slice(2, 10).toUpperCase(),
        vehicleReg: r() > 0.25 ? `${pick(['AB', 'KX', 'LM', 'YT', 'GP'])}${10 + Math.floor(r() * 89)} ${pick(['XYZ', 'HCP', 'RVN', 'TNT'])}` : '',
        marketingConsent: r() > 0.5,
        notes: '',
        createdAt: new Date().toISOString(),
      };
    });

    const t = today();
    const bookings = [];
    let gi = 0;
    sites.forEach((s, si) => {
      if (s.status !== 'active') return;
      let day = -8 + (si % 4);
      while (day < 30) {
        day += Math.floor(r() * 4); // gap
        const len = 1 + Math.floor(r() * (s.type === 'lodge' || s.type === 'cabin' ? 6 : 4));
        const arrive = addDays(t, day), depart = addDays(t, day + len);
        if (day >= 30) break;
        const g = guests[gi++ % guests.length];
        let status;
        if (depart < t) status = r() > 0.08 ? 'checked_out' : 'no_show';
        else if (arrive < t) status = 'checked_in';
        else if (arrive === t) status = 'confirmed';
        else { const x = r(); status = x < 0.08 ? 'pending' : x < 0.13 ? 'cancelled' : 'confirmed'; }
        let adults = Math.max(1, Math.min(s.capacity, 1 + Math.floor(r() * 3)));
        const showGroup = arrive === t && s.capacity >= 3; // always have a group in several cars arriving today
        if (showGroup) adults = Math.max(3, adults);
        const children = Math.max(0, Math.min(s.capacity - adults, Math.floor(r() * 3)));
        const vehicles = seedVehicles(g, adults, status, arrive, bookings.length, showGroup);
        bookings.push({
          id: `b${bookings.length + 1}`,
          ref: `CP-${(10000 + bookings.length * 7919).toString(36).toUpperCase().slice(-5)}`,
          siteId: s.id, guestId: g.id, arrive, depart, adults, children,
          pets: r() > 0.8 ? 1 : 0,
          party: [],
          vehicles,
          vehicleReg: regs(vehicles),
          eta: pick(['14:00', '15:30', '17:00', '19:00', '']),
          requests: r() > 0.7 ? pick(['Late arrival, please leave map at gate', 'Celebrating a birthday', 'Need a spot near the toilets', 'Bringing a small dog']) : '',
          source: pick(['online', 'online', 'online', 'phone', 'walk-in']),
          status,
          onlineCheckIn: status === 'checked_in' || (status === 'confirmed' && r() > 0.5),
          notes: '',
          extras: [],
          createdAt: addDays(t, Math.min(day - 10 - Math.floor(r() * 30), -1 - (bookings.length % 14))) + 'T10:00:00',
          history: [{ at: new Date().toISOString(), what: 'Created (demo seed)' }],
        });
        day += len;
      }
    });

    const db = {
      version: 1,
      settings: {
        name: 'Small Field Camp',
        currency: 'R',
        tagline: 'Riverside camping, cabins & lodges',
        checkInTime: '14:00',
        checkOutTime: '11:00',
        requireApproval: false,
        maxNights: 14,
        houseRules: 'Quiet hours 22:00 to 07:00. Tell us about every car in your group. Dogs on leads. Fires in fire pits only.',
        retentionMonths: 24,
        ...SETTINGS_EXTRA,
      },
      sites, guests, bookings, extras: sampleExtras(), accounts: [],
    };
    // Its own random stream, so adding extras leaves the sample bookings as they were.
    const rx = rng(7);
    bookings.forEach((b) => {
      if (rx() > 0.4) return;
      const x = db.extras[Math.floor(rx() * db.extras.length)];
      const line = { extraId: x.id, name: x.name, unit: x.unit, price: x.price, qty: x.unit === 'night' ? 1 : 1 + Math.floor(rx() * 2) };
      if (x.unit === 'day') line.days = stayDates(b.arrive, b.depart).slice(0, 2);
      if (!checkExtras(db, [line], b.arrive, b.depart, b.id)) b.extras = [line];
    });
    return db;
  }

  // ---------- vehicles ----------
  // A booking is a group and can come in several cars: b.vehicles = [{ id, reg, driver, arrivedAt }].
  // b.vehicleReg is kept as the plates joined together, for search and exports.
  const regs = (list) => list.map((v) => v.reg).filter(Boolean).join(', ');
  const carName = (v) => v.reg || (v.driver ? `${v.driver}'s car` : 'Car, no plate given');
  const carsIn = (b) => b.vehicles.filter((v) => v.arrivedAt).length;

  /** Replace a booking's cars. A car that keeps its id keeps its arrival time. */
  function setVehicles(b, list) {
    const old = new Map((b.vehicles || []).map((v) => [v.id, v]));
    b.vehicles = list.filter((v) => v.reg || v.driver).map((v) => ({
      id: v.id || uid('v'), reg: v.reg || '', driver: v.driver || '', arrivedAt: old.get(v.id)?.arrivedAt || null,
    }));
    b.vehicleReg = regs(b.vehicles);
  }

  // Sample cars. Uses its own random numbers so the rest of the sample data stays as it was.
  function seedVehicles(g, adults, status, arrive, i, showGroup) {
    const r = rng(900 + i);
    const at = (h) => `${arrive}T${h}:${pad(10 + Math.floor(r() * 49))}:00`;
    const reg = g.vehicleReg || (showGroup ? 'CA 512-208' : '');
    const list = reg ? [{ reg, driver: guestName(g) }] : [];
    if (list.length) {
      ['Sam', 'Lerato', 'Pieter'].slice(0, showGroup ? 2 : Math.min(adults - 1, 1 + Math.floor(r() * 3))).forEach((driver, k) => {
        list.push({ reg: `CA ${100 + Math.floor(r() * 899)}-${100 + Math.floor(r() * 899)}`, driver: `${driver} ${g.lastName}`, late: k > 0 || r() < 0.4 });
      });
    }
    return list.map((v, k) => ({
      id: `v${i + 1}_${k + 1}`, reg: v.reg, driver: v.driver,
      arrivedAt: status === 'checked_out' || (status === 'checked_in' && !v.late) ? at(14 + k) : null,
    }));
  }

  // ---------- persistence ----------
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return migrate(JSON.parse(raw));
    } catch (e) { console.warn('Resetting unreadable demo data', e); }
    const db = seed();
    save(db);
    return db;
  }
  function migrate(db) {
    db.settings = { ...SETTINGS_EXTRA, ...db.settings };
    // The demo campsite had the product's old name. Leave a name the visitor chose alone.
    if (db.settings.name === 'Happy Campers') db.settings.name = 'Small Field Camp';
    if (db.settings.email === 'stay@happycampers.example') db.settings.email = SETTINGS_EXTRA.email;
    db.sites.forEach((x) => {
      if (x.description === undefined) x.description = SITE_DESCRIPTIONS[x.type] || '';
      if (x.photo === undefined) x.photo = '';
      if (x.map === undefined) x.map = null;
    });
    db.bookings.forEach((b) => {
      if (b.vehicles) return;
      setVehicles(b, [{ reg: b.vehicleReg }]);
      if (['checked_in', 'checked_out'].includes(b.status)) b.vehicles.forEach((v) => { v.arrivedAt = b.checkedInAt || `${b.arrive}T14:00:00`; });
    });
    if (!db.extras) db.extras = sampleExtras();
    db.bookings.forEach((b) => { if (!b.extras) b.extras = []; });
    // Older sample data had some bookings made in the future
    const now = fmt(new Date()) + 'T23:59:59';
    db.bookings.forEach((b, i) => { if (b.createdAt > now) b.createdAt = addDays(today(), -1 - (i % 14)) + 'T10:00:00'; });
    if (!db.accounts) db.accounts = [];
    return db;
  }
  function save(db) { localStorage.setItem(KEY, JSON.stringify(db)); }
  function reset() { const db = seed(); save(db); return db; }

  // ---------- queries ----------
  const site = (db, id) => db.sites.find((s) => s.id === id);
  const guest = (db, id) => db.guests.find((g) => g.id === id);
  const guestName = (g) => g ? `${g.firstName} ${g.lastName}`.trim() : 'Unknown guest';
  const overlaps = (a1, d1, a2, d2) => a1 < d2 && a2 < d1;

  function conflicts(db, siteId, arrive, depart, ignoreId) {
    return db.bookings.filter((b) => b.siteId === siteId && b.id !== ignoreId &&
      HOLDING.includes(b.status) && overlaps(arrive, depart, b.arrive, b.depart));
  }
  function isAvailable(db, siteId, arrive, depart, ignoreId) {
    const s = site(db, siteId);
    return !!s && s.status === 'active' && conflicts(db, siteId, arrive, depart, ignoreId).length === 0;
  }
  function availableSites(db, { arrive, depart, people = 1, type = 'all' }) {
    return db.sites.filter((s) => s.status === 'active' && s.capacity >= people &&
      (type === 'all' || s.type === type) && isAvailable(db, s.id, arrive, depart));
  }
  /** First arrival date from `from` (within `horizon` days) when the site is free for `n` nights. */
  function nextFree(db, siteId, from, n, horizon = 60) {
    for (let i = 0; i <= horizon; i++) {
      const a = addDays(from, i);
      if (isAvailable(db, siteId, a, addDays(a, n))) return a;
    }
    return null;
  }
  function validateStay(db, arrive, depart) {
    if (!arrive || !depart) return 'Choose arrival and departure dates.';
    if (depart <= arrive) return 'Departure must be after arrival.';
    const n = nights(arrive, depart);
    if (n > db.settings.maxNights) return `Stays are limited to ${db.settings.maxNights} nights.`;
    return '';
  }

  // ---------- extras ----------
  // A booking's extras are lines: { extraId, name, unit, price, qty, days? }. Name, unit and
  // price are copied when booked, so later changes to the extra don't alter existing bookings.
  const extra = (db, id) => db.extras.find((x) => x.id === id);
  const stayDates = (arrive, depart) => Array.from({ length: Math.max(0, nights(arrive, depart)) }, (_, i) => addDays(arrive, i));

  /** Lines in use on a date, as [{ booking, line }]. */
  function extrasOn(db, date, ignoreId) {
    return db.bookings.filter((b) => b.id !== ignoreId && HOLDING.includes(b.status) && b.arrive <= date && date < b.depart)
      .flatMap((b) => b.extras.filter((l) => l.unit !== 'day' || l.days.includes(date)).map((line) => ({ booking: b, line })));
  }
  /** How many of an extra are free on a date (Infinity when it isn't limited). */
  function extraFree(db, id, date, ignoreId) {
    const x = extra(db, id);
    if (!x || x.stock == null) return Infinity;
    const used = extrasOn(db, date, ignoreId).filter(({ line }) => line.extraId === id).reduce((n, { line }) => n + line.qty, 0);
    return Math.max(0, x.stock - used);
  }
  /** Returns a message if there isn't enough stock for these lines, or ''. */
  function checkExtras(db, lines, arrive, depart, ignoreId) {
    for (const l of lines) {
      for (const d of l.unit === 'day' ? l.days : stayDates(arrive, depart)) {
        const free = extraFree(db, l.extraId, d, ignoreId);
        if (free < l.qty) return `${l.name}: ${free ? `only ${free}` : 'none'} free on ${pretty(d)}.`;
      }
    }
    return '';
  }
  /**
   * Lines adjusted for new dates. If the stay keeps its length it has moved, so hire days
   * move with it. Otherwise hire days outside the new dates are dropped.
   */
  function refitExtras(lines, from, to) {
    const shift = nights(from.arrive, from.depart) === nights(to.arrive, to.depart) ? nights(from.arrive, to.arrive) : 0;
    return lines.map((l) => l.unit !== 'day' ? { ...l }
      : { ...l, days: l.days.map((d) => addDays(d, shift)).filter((d) => d >= to.arrive && d < to.depart) })
      .filter((l) => l.unit !== 'day' || l.days.length);
  }
  const extraCost = (l, arrive, depart) => l.price * l.qty * (l.unit === 'night' ? nights(arrive, depart) : l.unit === 'day' ? l.days.length : 1);
  const extrasTotal = (lines, arrive, depart) => lines.reduce((n, l) => n + extraCost(l, arrive, depart), 0);
  /** Estimated value of a booking: site plus extras. */
  const bookingTotal = (db, b) => site(db, b.siteId).rate * nights(b.arrive, b.depart) + extrasTotal(b.extras, b.arrive, b.depart);

  // ---------- commands ----------
  function log(b, what) { b.history.push({ at: new Date().toISOString(), what }); }

  /** Find a visitor record by email, or create one. Updates details given. */
  function upsertGuest(db, data) {
    const email = (data.email || '').trim().toLowerCase();
    let g = email && db.guests.find((x) => x.email === email);
    if (!g) {
      g = { id: uid('g'), createdAt: new Date().toISOString(), notes: '', marketingConsent: false };
      db.guests.push(g);
    }
    Object.assign(g, Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined)), { email });
    return g;
  }

  function createBooking(db, data, { by = 'guest' } = {}) {
    const err = validateStay(db, data.arrive, data.depart);
    if (err) throw new Error(err);
    if (!isAvailable(db, data.siteId, data.arrive, data.depart)) throw new Error('Sorry, that site was just booked for those dates.');
    const s = site(db, data.siteId);
    if ((data.adults + data.children) > s.capacity) throw new Error(`${s.name} sleeps up to ${s.capacity}.`);
    const short = checkExtras(db, data.extras || [], data.arrive, data.depart);
    if (short) throw Object.assign(new Error(short), { code: 'extras' });
    const b = {
      id: uid('b'), ref: makeRef(db), party: [], pets: 0, eta: '', requests: '', notes: '', vehicleReg: '', extras: [],
      onlineCheckIn: false, createdAt: new Date().toISOString(), history: [],
      status: by === 'guest' && db.settings.requireApproval ? 'pending' : 'confirmed',
      source: by === 'guest' ? 'online' : 'phone',
      ...data,
    };
    setVehicles(b, b.vehicles || [{ reg: b.vehicleReg }]);
    log(b, by === 'guest' ? 'Booked online by guest' : `Created by manager (${b.source})`);
    db.bookings.push(b);
    save(db);
    return b;
  }

  function setStatus(db, b, status, note) {
    const prev = b.status;
    b.status = status;
    log(b, `${STATUS[prev]} → ${STATUS[status]}${note ? ` (${note})` : ''}`);
    save(db);
  }

  /** Check in the given cars. The first car to arrive checks in the booking too. */
  function checkInCars(db, b, ids) {
    const cars = b.vehicles.filter((v) => ids.includes(v.id) && !v.arrivedAt);
    const now = new Date().toISOString();
    cars.forEach((v) => { v.arrivedAt = now; log(b, `Car arrived: ${carName(v)}`); });
    if (b.status === 'confirmed') { b.checkedInAt = now; setStatus(db, b, 'checked_in', 'by manager'); }
    save(db);
    return cars;
  }

  /** Reverse a car check-in. If no car is left on site, the booking goes back to confirmed. */
  function undoCarCheckIn(db, b, ids) {
    b.vehicles.filter((v) => ids.includes(v.id) && v.arrivedAt).forEach((v) => { v.arrivedAt = null; log(b, `Car check-in undone: ${carName(v)}`); });
    if (b.status === 'checked_in' && !carsIn(b)) { delete b.checkedInAt; setStatus(db, b, 'confirmed', 'no cars on site'); }
    save(db);
  }

  function findBooking(db, ref, email) {
    const b = db.bookings.find((x) => x.ref.toUpperCase() === ref.trim().toUpperCase());
    if (!b) return null;
    const g = guest(db, b.guestId);
    return g && g.email === email.trim().toLowerCase() ? b : null;
  }

  // ---------- guest accounts ----------
  // An account is optional: { id, email, firstName, lastName, phone, country, createdAt } plus either
  // salt and hash (email and password) or provider ('google' or 'facebook').
  // A booking belongs to an account through b.accountId. Bookings are never matched by email
  // alone, because this demo can't check that someone owns the address they register with.
  // The password is hashed, but anyone with access to this browser can read the demo's data:
  // a real deployment must do sign-in on a server.
  const normEmail = (v) => (v || '').trim().toLowerCase();
  const toHex = (buf) => Array.from(new Uint8Array(buf), (x) => x.toString(16).padStart(2, '0')).join('');
  const fromHex = (hex) => Uint8Array.from(hex.match(/../g), (x) => parseInt(x, 16));
  async function hashPassword(password, salt) {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    return toHex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(salt), iterations: 100000 }, key, 256));
  }
  const accountByEmail = (db, email) => db.accounts.find((a) => a.email === normEmail(email));

  /** The signed-in account, or null. */
  const currentAccount = (db) => db.accounts.find((a) => a.id === localStorage.getItem(SESSION_KEY)) || null;
  const signOut = () => localStorage.removeItem(SESSION_KEY);

  /** Create an account and sign in. Throws with code 'exists' if the email already has one. */
  async function register({ email, password, firstName, lastName, phone, country }) {
    const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
    const hash = await hashPassword(password, salt);
    const db = load(); // after the wait, so nothing saved meanwhile is lost
    if (accountByEmail(db, email)) throw Object.assign(new Error('There is already an account with that email.'), { code: 'exists' });
    const a = { id: uid('a'), email: normEmail(email), firstName, lastName, phone, country, salt, hash, createdAt: new Date().toISOString() };
    db.accounts.push(a);
    save(db);
    localStorage.setItem(SESSION_KEY, a.id);
    return a;
  }

  // Demo only: nothing here contacts Google or Facebook. Real sign-in replaces demoSocialSignIn with
  // the provider's own flow, checked on a server.
  const PROVIDERS = { google: 'Google', facebook: 'Facebook' };
  const socialAccounts = (db, provider) => db.accounts.filter((a) => a.provider === provider);

  /**
   * Sign in as someone the provider would vouch for, creating the account the first time.
   * Throws with code 'exists' if the email's account signs in another way: accounts are never
   * joined by email alone.
   */
  function demoSocialSignIn(provider, { email, firstName, lastName }) {
    const db = load();
    let a = accountByEmail(db, email);
    if (a && a.provider !== provider) throw Object.assign(new Error('That email has an account with another way to sign in.'), { code: 'exists' });
    if (!a) {
      // Providers share a name and email, not a phone number or country
      a = { id: uid('a'), email: normEmail(email), firstName, lastName, phone: '', country: '', provider, createdAt: new Date().toISOString() };
      db.accounts.push(a);
      save(db);
    }
    localStorage.setItem(SESSION_KEY, a.id);
    return a;
  }

  /** Returns the account, or null if the email or password is wrong. */
  async function signIn(email, password) {
    const a = accountByEmail(load(), email);
    if (!a?.hash || await hashPassword(password, a.salt) !== a.hash) return null;
    localStorage.setItem(SESSION_KEY, a.id);
    return a;
  }

  const accountBookings = (db, a) => db.bookings.filter((b) => b.accountId === a.id);

  /** Add a booking to an account. Call only once the guest has shown it's theirs, by its reference. */
  function claimBooking(db, a, b) {
    if (b.accountId || guest(db, b.guestId)?.email !== a.email) return false;
    b.accountId = a.id;
    log(b, 'Guest added this booking to their account');
    save(db);
    return true;
  }

  /** Remove personal data but keep the booking stats (right to erasure). */
  function anonymiseGuest(db, g) {
    // Their account goes too, found by email or by the bookings it holds
    const gone = new Set(db.bookings.filter((b) => b.guestId === g.id && b.accountId).map((b) => b.accountId));
    db.accounts = db.accounts.filter((a) => a.email !== g.email && !gone.has(a.id));
    Object.assign(g, {
      firstName: 'Erased', lastName: 'guest', email: `erased-${g.id}@invalid`, phone: '', address: '',
      idType: '', idNumber: '', vehicleReg: '', notes: '', marketingConsent: false, erasedAt: new Date().toISOString(),
    });
    db.bookings.filter((b) => b.guestId === g.id).forEach((b) => { b.party = []; b.vehicles = []; b.vehicleReg = ''; b.requests = '';
      b.history.forEach((h) => { h.what = h.what.replace(/^(Car arrived|Car check-in undone): .*/, '$1'); }); // plates and drivers' names
    });
    save(db);
  }

  function toCSV(rows) {
    const cell = (v) => {
      let s = String(v ?? '');
      if (/^[=+\-@]/.test(s)) s = "'" + s; // avoid spreadsheet formula injection
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    return rows.map((r) => r.map(cell).join(',')).join('\n');
  }
  function download(name, text, type = 'text/csv') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  return {
    KEY, SITE_TYPES, STATUS, HOLDING, EXTRA_UNITS,
    fmt, parse, today, addDays, nights, pretty, esc, uid, rng, ID_TYPES, idNumberLabel, bindIdLabel,
    load, save, reset,
    site, guest, guestName, conflicts, isAvailable, availableSites, validateStay, nextFree, SITE_DESCRIPTIONS,
    carName, carsIn, setVehicles, checkInCars, undoCarCheckIn,
    extra, stayDates, extrasOn, extraFree, checkExtras, refitExtras, extraCost, extrasTotal, bookingTotal,
    upsertGuest, createBooking, setStatus, findBooking, anonymiseGuest, log,
    SESSION_KEY, currentAccount, accountByEmail, accountBookings, register, signIn, PROVIDERS, socialAccounts, demoSocialSignIn, signOut, claimBooking,
    toCSV, download,
  };
})();
