/*
 * Counts visits to the demo pages, for the owners' admin section.
 *
 * Counts only: no names, no addresses, nothing sent anywhere. Like the rest of the
 * demo they stay in this browser, so they cover this browser's own visits. With a
 * server, track() is the place to send each event instead.
 */
const HC_USAGE = (() => {
  const KEY = 'happy-campers-usage-v1';
  const IDLE = 30 * 60 * 1000; // a gap this long starts a new visit
  const KEEP_DAYS = 200;
  const PAGES = {
    home: 'Home page', find: 'Campsite finder', book: 'Booking site', manage: 'My booking',
    account: 'Guest account', manager: 'Manager console',
  };
  const SOURCES = { direct: 'Typed in or a shared link', search: 'Search engine', social: 'Social media', other: 'Another website' };
  // How far a visit got. Each step is counted once per visit.
  const STEPS = { guest: 'Opened the booking site', start: 'Started a booking', done: 'Booked' };

  const empty = () => ({ visits: 0, phone: 0, pages: {}, sources: {}, steps: {} });
  const add = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };

  function load() {
    try { const u = JSON.parse(localStorage.getItem(KEY)); if (u?.days) return u; } catch (e) { /* start again */ }
    return { days: {}, last: 0, steps: [] };
  }
  function save(u) {
    const oldest = HC.addDays(HC.today(), -KEEP_DAYS);
    Object.keys(u.days).forEach((d) => { if (d < oldest) delete u.days[d]; });
    try { localStorage.setItem(KEY, JSON.stringify(u)); } catch (e) { /* storage is full or off: skip counting */ }
  }

  function source() {
    let host = '';
    try { host = new URL(document.referrer).hostname; } catch (e) { return 'direct'; }
    if (host === location.hostname) return 'direct';
    if (/(^|\.)(google|bing|duckduckgo|yahoo|ecosia)\./.test(host)) return 'search';
    if (/(^|\.)(facebook|instagram|whatsapp|tiktok|linkedin|youtube|x|t)\.(com|co)$/.test(host)) return 'social';
    return 'other';
  }

  /** Today's counts, starting a new visit if there wasn't one in the last half hour. */
  function open() {
    const u = load();
    const day = u.days[HC.today()] ||= empty();
    if (Date.now() - u.last > IDLE) {
      day.visits++;
      if (window.innerWidth < 760) day.phone++;
      add(day.sources, source());
      u.steps = [];
    }
    u.last = Date.now();
    return { u, day };
  }
  function page(name) {
    const { u, day } = open();
    add(day.pages, name);
    save(u);
  }
  /** Record that this visit reached a step, along with any steps before it. */
  function step(name) {
    const { u, day } = open();
    const all = Object.keys(STEPS);
    all.slice(0, all.indexOf(name) + 1).forEach((s) => { if (!u.steps.includes(s)) { u.steps.push(s); add(day.steps, s); } });
    save(u);
  }

  return { KEY, PAGES, SOURCES, STEPS, empty, page, step, day: (d) => load().days[d] || empty(), clear: () => localStorage.removeItem(KEY) };
})();
