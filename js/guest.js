/* Guest-facing booking site. */
(() => {
  const app = document.getElementById('app');
  const { esc } = HC;
  let db = HC.load();

  const state = {
    arrive: HC.addDays(HC.today(), 7),
    depart: HC.addDays(HC.today(), 9),
    adults: 2,
    children: 0,
    type: 'all',
    features: new Set(),
    view: 'list',
    siteId: null,
    extras: [],
    mapPick: null,
  };
  let extrasPicker = null; // the picker on the registration form
  let openAfterRoute = null; // booking to show directly when moving to #manage
  let draft = null; // what was typed on the registration form before leaving it to sign in
  let bookingWaits = false; // signing in from the registration form: go back to it afterwards
  let claimId = null; // booking to add to the account once signed in
  const me = () => HC.currentAccount(db);

  const FEATURES = [
    ['power', 'Electric hook-up', /electric/i],
    ['pets', 'Pet friendly', /pet/i],
    ['water', 'River or lake view', /view|river|lake/i],
    ['kitchen', 'Kitchen', /kitchen/i],
    ['fire', 'Fire pit or stove', /fire|stove/i],
  ];
  const hasFeature = (s, key) => {
    const f = FEATURES.find(([k]) => k === key);
    return s.amenities.some((a) => f[2].test(a)) || f[2].test(s.name);
  };
  const cur = () => db.settings.currency ?? 'R';
  const money = (n) => `${cur()}${n.toLocaleString('en-ZA').replace(/,/g, ' ')}`;
  const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
  const onOffer = () => db.extras.filter((x) => x.status === 'active');
  const people = () => state.adults + state.children;
  const nightsSel = () => HC.nights(state.arrive, state.depart);

  document.getElementById('logo').innerHTML = HC_ART.logo();
  document.getElementById('propName').textContent = db.settings.name;
  HC_ART.mobileNav();

  function renderFooter() {
    const st = db.settings;
    document.getElementById('foot').innerHTML = `
      <strong>${esc(st.name)}</strong> · ${esc(st.address)}<br>
      <a href="tel:${esc(st.phone.replace(/\s/g, ''))}">${esc(st.phone)}</a> · <a href="mailto:${esc(st.email)}">${esc(st.email)}</a> ·
      Check in from ${esc(st.checkInTime)}, out by ${esc(st.checkOutTime)}
      <a class="by" href="index.html"><span>Bookings by</span>${HC_ART.logo('colour', 22)}</a>`;
  }
  renderFooter();

  function updateNav() {
    document.getElementById('accountLink').textContent = me() ? 'My account' : 'Sign in';
    document.querySelector('[data-tab="manage"]').textContent = me() ? 'My bookings' : 'My booking';
  }
  updateNav();

  window.addEventListener('storage', (e) => {
    if (e.key === HC.KEY) db = HC.load();
    if (e.key === HC.SESSION_KEY) { // signed in or out in another tab
      updateNav();
      if (['#manage', '#account', '#register', '#google', '#facebook'].includes(location.hash)) route();
    }
  });

  function setTab(tab) {
    document.querySelectorAll('[data-tab]').forEach((a) => a.classList.toggle('active', a.dataset.tab === tab));
  }

  function steps(n, pending = db.settings.requireApproval) {
    const labels = ['Dates', 'Site', 'Your details', pending ? 'Requested' : 'Confirmed'];
    return `<ol class="steps" aria-label="Booking progress">${labels
      .map((s, i) => `<li class="step ${i === n ? 'on' : i < n ? 'done' : ''}" ${i === n ? 'aria-current="step"' : ''}>${i < n ? '✓ ' : ''}${s}</li>`).join('')}</ol>`;
  }

  // ---------- search ----------
  function renderSearch() {
    setTab('book');
    db = HC.load();
    const st = db.settings;
    app.innerHTML = `
      <section class="guest-hero">${HC_ART.hero()}<div class="inner">
        <h1>Stay at ${esc(st.name)}</h1>
        <p>${esc(st.tagline)}</p>
      </div></section>
      <div class="searchbar">
        <form id="search" aria-label="Search for a stay">
          <div><label for="arrive">Arrive</label><input type="date" id="arrive" required min="${HC.today()}" value="${state.arrive}"></div>
          <div><label for="depart">Depart</label><input type="date" id="depart" required min="${HC.addDays(HC.today(), 1)}" value="${state.depart}"></div>
          <div><label for="adults">Adults</label><input type="number" id="adults" inputmode="numeric" min="1" max="12" value="${state.adults}"></div>
          <div><label for="children">Children</label><input type="number" id="children" inputmode="numeric" min="0" max="12" value="${state.children}"></div>
          <div class="go"><button class="btn cta" type="submit">Show available sites</button></div>
        </form>
      </div>
      <div class="wrap">
        <ul class="policies">
          <li>Check in from ${esc(st.checkInTime)}, out by ${esc(st.checkOutTime)}</li>
          <li>${esc(st.cancellationPolicy)}</li>
          <li>Pay at the site. No card needed to book</li>
          <li>Stays up to ${st.maxNights} nights</li>
        </ul>
        <div id="searchErr" role="alert"></div>
        <div id="results"></div>
      </div>`;
    const f = document.getElementById('search');
    f.arrive.addEventListener('change', () => {
      if (f.depart.value <= f.arrive.value) f.depart.value = HC.addDays(f.arrive.value, 1);
      f.depart.min = HC.addDays(f.arrive.value, 1);
    });
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      Object.assign(state, {
        arrive: f.arrive.value, depart: f.depart.value, mapPick: null,
        adults: Math.max(1, +f.adults.value || 1), children: Math.max(0, +f.children.value || 0),
      });
      renderResults();
      document.getElementById('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    renderResults();
  }

  function shiftDates(days) {
    const n = nightsSel();
    state.arrive = HC.addDays(state.arrive, days);
    state.depart = HC.addDays(state.arrive, n);
    state.mapPick = null;
    renderSearch();
  }
  function useDates(arrive) {
    const n = nightsSel();
    state.arrive = arrive; state.depart = HC.addDays(arrive, n); state.mapPick = null;
    renderSearch();
  }

  function siteMatches(s) {
    return s.capacity >= people() && (state.type === 'all' || s.type === state.type) &&
      [...state.features].every((k) => hasFeature(s, k));
  }
  const freeOn = (arrive, n) => db.sites.filter((s) => s.status === 'active' && s.capacity >= people() && HC.isAvailable(db, s.id, arrive, HC.addDays(arrive, n)));

  function renderResults() {
    const out = document.getElementById('results');
    const err = HC.validateStay(db, state.arrive, state.depart);
    document.getElementById('searchErr').innerHTML = err ? `<div class="alert error">${esc(err)}</div>` : '';
    if (err) { out.innerHTML = ''; return; }
    const n = nightsSel();
    const open = db.sites.filter((s) => s.status === 'active');
    const free = open.filter((s) => HC.isAvailable(db, s.id, state.arrive, state.depart));
    const shownFree = free.filter(siteMatches);
    const types = Object.keys(HC.SITE_TYPES).filter((t) => db.sites.some((s) => s.type === t));
    const earlier = HC.addDays(state.arrive, -1);
    const earlierOk = earlier >= HC.today();
    const countEarlier = earlierOk ? freeOn(earlier, n).length : 0;
    const countLater = freeOn(HC.addDays(state.arrive, 1), n).length;

    out.innerHTML = `
      <div class="results-head">
        <div>
          <h2 style="margin:0">${plural(shownFree.length, 'site')} free for ${plural(n, 'night')}</h2>
          <span class="muted">${HC.pretty(state.arrive)} to ${HC.pretty(state.depart)} · ${plural(people(), 'guest')}</span>
        </div>
        <div class="date-nudge" role="group" aria-label="Try other dates">
          <span class="muted small">Flexible?</span>
          ${earlierOk ? `<button class="chip-toggle" data-shift="-1">A day earlier · ${countEarlier} free</button>` : ''}
          <button class="chip-toggle" data-shift="1">A day later · ${countLater} free</button>
        </div>
      </div>
      <div class="filters">
        <div class="type-tabs" role="group" aria-label="Stay type">
          <button class="tab" data-type="all" aria-pressed="${state.type === 'all'}">All stays</button>
          ${types.map((t) => `<button class="tab" data-type="${t}" aria-pressed="${state.type === t}">${esc(HC.SITE_TYPES[t])}</button>`).join('')}
        </div>
        <div class="filters-right">
          <details class="dropdown" id="featDrop">
            <summary class="chip-toggle" aria-pressed="${state.features.size > 0}">Filters${state.features.size ? ` · ${state.features.size}` : ''}</summary>
            <div class="dropdown-panel">
              ${FEATURES.map(([k, label]) => `<label class="check"><input type="checkbox" data-feat="${k}" ${state.features.has(k) ? 'checked' : ''}> <span>${label}</span></label>`).join('')}
              ${state.features.size ? '<button class="btn small secondary" id="clearFeat" type="button">Clear filters</button>' : ''}
            </div>
          </details>
          <div class="seg" role="group" aria-label="View">
            <button data-view="list" aria-pressed="${state.view === 'list'}">List</button>
            <button data-view="map" aria-pressed="${state.view === 'map'}">Site map</button>
          </div>
        </div>
      </div>
      <div id="resultsBody"></div>`;
    out.querySelectorAll('[data-shift]').forEach((b) => b.addEventListener('click', () => shiftDates(+b.dataset.shift)));
    out.querySelectorAll('[data-type]').forEach((b) => b.addEventListener('click', () => { state.type = b.dataset.type; renderResults(); }));
    // On phones the stay-type tabs scroll sideways; keep the chosen one in view after the re-render.
    const tabRow = out.querySelector('.type-tabs');
    const activeTab = tabRow.querySelector('[aria-pressed="true"]');
    if (activeTab && tabRow.scrollWidth > tabRow.clientWidth) tabRow.scrollLeft = activeTab.getBoundingClientRect().left - tabRow.getBoundingClientRect().left - (tabRow.clientWidth - activeTab.offsetWidth) / 2;
    out.querySelectorAll('[data-feat]').forEach((c) => c.addEventListener('change', () => {
      c.checked ? state.features.add(c.dataset.feat) : state.features.delete(c.dataset.feat);
      renderResults(); document.getElementById('featDrop').open = true;
    }));
    document.getElementById('clearFeat')?.addEventListener('click', () => { state.features.clear(); renderResults(); });
    out.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => { state.view = b.dataset.view; renderResults(); }));

    const body = document.getElementById('resultsBody');
    if (state.view === 'map') renderMap(body, free, n);
    else renderList(body, open, free, n);
  }

  // A card for a site. If it isn't free for the chosen dates, it says when it next is.
  function card(s, n, freeIds) {
    const isFree = freeIds.has(s.id);
    const tooSmall = s.capacity < people();
    const next = !isFree && !tooSmall ? HC.nextFree(db, s.id, HC.addDays(state.arrive, 1), n) : null;
    const art = s.photo ? `<img class="art photo" src="${esc(s.photo)}" alt="">` : HC_ART.band(s.type);
    return `
      <article class="card site-card ${isFree ? '' : 'unavailable'}">
        ${art}
        <div class="body">
          <span class="muted small">${esc(HC.SITE_TYPES[s.type])} · sleeps ${s.capacity}</span>
          <h3><a href="#site/${encodeURIComponent(s.id)}" class="site-link">${esc(s.name)}</a></h3>
          <div>${s.amenities.map((a) => `<span class="tag">${esc(a)}</span>`).join('')}</div>
          <div class="price">${money(s.rate)} <span class="per">a night</span></div>
          ${isFree ? `<div class="muted small">${money(s.rate * n)} for ${plural(n, 'night')}, paid at the site</div>
            <button class="btn cta" data-site="${esc(s.id)}">Choose ${esc(s.name)}</button>`
          : tooSmall ? `<div class="muted small">Sleeps ${s.capacity}, too small for ${plural(people(), 'guest')}.</div>`
          : next ? `<div class="small"><strong>Booked for your dates.</strong> Free from ${HC.pretty(next)}.</div>
            <button class="btn secondary" data-usedates="${next}">Switch to ${HC.pretty(next, { day: 'numeric', month: 'short' })}</button>`
          : '<div class="small"><strong>Booked</strong> for the next two months.</div>'}
        </div>
      </article>`;
  }

  function renderList(body, open, free, n) {
    const freeIds = new Set(free.map((s) => s.id));
    const matching = open.filter((s) => (state.type === 'all' || s.type === state.type) && [...state.features].every((k) => hasFeature(s, k)));
    if (!matching.length) {
      body.innerHTML = `<div class="card"><h3>No sites match those filters</h3><p class="muted">Try clearing a filter or choosing All stays.</p>
        <button class="btn secondary" id="clearAll">Clear filters</button></div>`;
      document.getElementById('clearAll').addEventListener('click', () => { state.type = 'all'; state.features.clear(); renderResults(); });
      return;
    }
    const groups = Object.keys(HC.SITE_TYPES).map((t) => [t, matching.filter((s) => s.type === t)]).filter(([, l]) => l.length)
      // Types with something free come first, so guests see bookable stays before sold-out ones
      .sort(([, a], [, b]) => (b.some((s) => freeIds.has(s.id) && s.capacity >= people())) - (a.some((s) => freeIds.has(s.id) && s.capacity >= people())));
    body.innerHTML = groups.map(([t, list]) => {
      const freeCount = list.filter((s) => freeIds.has(s.id) && s.capacity >= people()).length;
      const sorted = [...list].sort((a, b) => (freeIds.has(b.id) && b.capacity >= people()) - (freeIds.has(a.id) && a.capacity >= people()));
      return `
      <section class="type-group">
        <h2>${esc(HC.SITE_TYPES[t])} <small>${freeCount} of ${list.length} free · from ${money(Math.min(...list.map((s) => s.rate)))} a night</small></h2>
        <div class="grid grid-3">${sorted.map((s) => card(s, n, freeIds)).join('')}</div>
      </section>`;
    }).join('');
    bindCards(body);
  }

  function pinMarkup(s, cls, selected) {
    const p = HC_ART.pos(s); if (!p) return '';
    const [x, y] = p;
    const shape = HC_ART.pinShape(s.type, x, y);
    const label = `${s.name}, ${HC.SITE_TYPES[s.type]}, sleeps ${s.capacity}, ${money(s.rate)} a night: ${cls === 'taken' ? 'booked for your dates' : cls === 'free' ? 'available' : 'outside your filters'}`;
    return `<g class="pin ${cls} ${selected ? 'selected' : ''}" data-pin="${esc(s.id)}" tabindex="0" role="button" aria-label="${esc(label)}">
      <title>${esc(label)}</title>${shape.d}<text x="${x}" y="${shape.ty}" text-anchor="middle">${esc(s.id)}</text></g>`;
  }

  function renderMap(body, free, n) {
    const freeIds = new Set(free.map((s) => s.id));
    const cls = (s) => (!freeIds.has(s.id) ? 'taken' : siteMatches(s) ? 'free' : 'filtered');
    const pins = db.sites.map((s) => pinMarkup(s, cls(s), state.mapPick === s.id)).join('');
    const offMap = db.sites.filter((s) => !HC_ART.pos(s) && freeIds.has(s.id) && siteMatches(s));
    const aside = (id, preview = false) => {
      const s = id && HC.site(db, id);
      if (!s) return `<div class="card"><h3>Pick a spot</h3><p class="muted">Hover over a marker to preview it, or tap one to choose. Orange sites are free for your dates. Pitches near the river fill first.</p></div>`;
      return `${preview ? '<p class="muted small" style="margin:0 0 var(--s2)">Preview</p>' : ''}${card(s, n, freeIds)}`;
    };
    const key = ['tent', 'rv', 'cabin', 'glamping', 'lodge'].map((t) => {
      const sh = HC_ART.pinShape(t, 12, 12);
      return `<span><svg width="24" height="24" viewBox="-14 -10 52 46" aria-hidden="true"><g class="keyshape">${sh.d}</g></svg>${esc(HC.SITE_TYPES[t])}</span>`;
    }).join('');
    body.innerHTML = `
      <div class="map-layout">
        <div>
          <svg class="sitemap" viewBox="0 0 800 480" role="group" aria-label="Map of the campsite">${HC_ART.mapBase()}${pins}</svg>
          <div class="map-key">
            <span><i style="background:var(--ember)"></i>Free</span><span><i style="background:#fff;border:2px solid #7f8b85"></i>Free, outside your filters</span><span><i style="background:#9aa69f"></i>Booked</span>
          </div>
          <div class="map-key">${key}</div>
        </div>
        <aside id="mapSide"><div id="mapCard">${aside(state.mapPick)}</div>
          ${offMap.length ? `<div class="card"><h3>Also free</h3>${offMap.map((s) => `<div class="list-item"><span>${esc(s.name)}</span><button class="btn small secondary" data-site="${esc(s.id)}">Choose</button></div>`).join('')}</div>` : ''}
        </aside>
      </div>`;
    const mapCard = document.getElementById('mapCard');
    body.querySelectorAll('[data-pin]').forEach((p) => {
      const go = () => {
        state.mapPick = p.dataset.pin; renderMap(body, free, n);
        body.querySelector(`[data-pin="${CSS.escape(state.mapPick)}"]`)?.focus();
      };
      p.addEventListener('click', go);
      p.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      p.addEventListener('mouseenter', () => { if (p.dataset.pin !== state.mapPick) { mapCard.innerHTML = aside(p.dataset.pin, true); bindCards(mapCard); } });
      p.addEventListener('mouseleave', () => { mapCard.innerHTML = aside(state.mapPick); bindCards(mapCard); });
    });
    bindCards(body);
  }

  function bindCards(root) {
    root.querySelectorAll('[data-site]').forEach((b) => b.addEventListener('click', () => choose(b.dataset.site)));
    root.querySelectorAll('[data-usedates]').forEach((b) => b.addEventListener('click', () => useDates(b.dataset.usedates)));
  }
  function choose(id) {
    const s = HC.site(db, id);
    if (s.capacity < people()) { alertInline(`${s.name} sleeps up to ${s.capacity}.`); return; }
    state.siteId = id;
    renderRegister();
    window.scrollTo(0, 0);
  }
  function alertInline(msg) { const el = document.getElementById('searchErr'); if (el) el.innerHTML = `<div class="alert error">${esc(msg)}</div>`; }

  // ---------- site detail ----------
  function renderSite(id) {
    setTab('book');
    db = HC.load();
    const s = HC.site(db, id);
    if (!s) { location.hash = '#book'; return; }
    const n = nightsSel();
    const free = s.status === 'active' && HC.isAvailable(db, s.id, state.arrive, state.depart);
    const next = !free && s.status === 'active' ? HC.nextFree(db, s.id, HC.addDays(state.arrive, 1), n) : null;
    const p = HC_ART.pos(s);
    const pets = s.amenities.some((a) => /pet/i.test(a)) || ['tent', 'rv'].includes(s.type);
    app.innerHTML = `
      <div class="wrap">
        <p><a href="#book">← All sites</a></p>
        <div class="detail-layout">
          <div>
            <div class="detail-art">${s.photo ? `<img src="${esc(s.photo)}" alt="Photo of ${esc(s.name)}">` : HC_ART.band(s.type)}</div>
            <span class="muted">${esc(HC.SITE_TYPES[s.type])} · sleeps ${s.capacity}</span>
            <h1>${esc(s.name)}</h1>
            <p>${esc(s.description || '')}</p>
            <h2 class="h3">What's here</h2>
            <div>${s.amenities.map((a) => `<span class="tag">${esc(a)}</span>`).join('')}</div>
            <h2 class="h3" style="margin-top:var(--s5)">Good to know</h2>
            <ul class="plain">
              <li>Check in from ${esc(db.settings.checkInTime)}, out by ${esc(db.settings.checkOutTime)}.</li>
              <li>${esc(db.settings.cancellationPolicy)}</li>
              ${pets ? `<li>${esc(db.settings.petPolicy)}</li>` : ''}
              <li>${esc(db.settings.houseRules)}</li>
            </ul>
            ${onOffer().length ? `<h2 class="h3" style="margin-top:var(--s5)">Extras you can add</h2>
            <ul class="plain">${onOffer().map((x) => `<li>${esc(x.name)}, ${money(x.price)} ${HC.EXTRA_UNITS[x.unit].short}</li>`).join('')}</ul>
            <p class="muted small">Choose these when you book.</p>` : ''}
            ${p ? `<h2 class="h3" style="margin-top:var(--s5)">Where it is</h2>
              <svg class="sitemap" viewBox="0 0 800 480" aria-label="Map showing ${esc(s.name)}" style="max-width:560px">${HC_ART.mapBase()}${pinMarkup(s, 'selected free', true)}</svg>` : ''}
          </div>
          <aside class="card">
            <div class="price">${money(s.rate)} <span class="per">a night</span></div>
            <p class="muted small">${HC.pretty(state.arrive)} to ${HC.pretty(state.depart)} · ${plural(people(), 'guest')}</p>
            ${s.status !== 'active' ? '<div class="alert info">This site is closed at the moment.</div>'
              : s.capacity < people() ? `<div class="alert info">Sleeps ${s.capacity}, which is too small for ${plural(people(), 'guest')}.</div>`
              : free ? `<p><strong>${money(s.rate * n)}</strong> for ${plural(n, 'night')}, paid at the site.</p><button class="btn cta" data-site="${esc(s.id)}" style="width:100%">Choose ${esc(s.name)}</button>`
              : next ? `<div class="alert info">Booked for your dates. Free from ${HC.pretty(next)}.</div><button class="btn" data-usedates="${next}" style="width:100%">Switch to ${HC.pretty(next)}</button>`
              : '<div class="alert info">Booked for the next two months.</div>'}
            <a class="btn secondary" href="#book" style="width:100%;margin-top:var(--s2)">Change dates</a>
          </aside>
        </div>
      </div>`;
    app.querySelectorAll('[data-site]').forEach((b) => b.addEventListener('click', () => choose(b.dataset.site)));
    app.querySelectorAll('[data-usedates]').forEach((b) => b.addEventListener('click', () => { location.hash = '#book'; useDates(b.dataset.usedates); }));
    window.scrollTo(0, 0);
  }

  // ---------- registration (short: who and how to reach you) ----------
  function renderRegister() {
    HC_USAGE.step('start');
    db = HC.load();
    const s = HC.site(db, state.siteId);
    const n = nightsSel();
    const a = me();
    const filled = (o) => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v));
    const pre = { country: 'South Africa', ...filled(draft), ...filled(a) }; // Google and Facebook accounts start without a phone
    const submitLabel = db.settings.requireApproval ? 'Request booking' : 'Confirm booking';
    app.innerHTML = `
      <div class="wrap">
      ${steps(2)}
      <div class="reg-layout">
        <form class="card" id="reg" novalidate>
          <h1>Who's booking?</h1>
          <p class="muted">Just the lead guest for now. You can add your party, number plate and arrival time after booking.</p>
          ${a ? `<div class="account-strip"><span>Signed in as <strong>${esc(HC.guestName(a))}</strong>. ${a.phone ? "We've filled in your details." : "We've filled in your name and email. Add your mobile number and we'll remember it."}</span></div>`
            : `<div class="account-strip"><span><strong>Have an account?</strong> Sign in with Google, Facebook or email and we'll fill this in for you.</span>
              <span class="actions"><button class="btn small" type="button" data-auth="#account">Sign in</button><button class="btn small secondary" type="button" data-auth="#register">Create an account</button></span></div>`}
          <div id="regErr" role="alert"></div>
          <div class="row">
            ${fld('firstName', 'First name', { autocomplete: 'given-name', value: pre.firstName })}
            ${fld('lastName', 'Last name', { autocomplete: 'family-name', value: pre.lastName })}
          </div>
          <div class="row">
            ${fld('email', 'Email', { type: 'email', autocomplete: 'email', hint: a ? 'Your account email. Your confirmation goes here.' : 'Your confirmation goes here.', value: pre.email, readonly: !!a })}
            ${fld('phone', 'Mobile', { type: 'tel', autocomplete: 'tel', hint: 'For arrival-day messages only.', value: pre.phone })}
          </div>
          <div class="row">
            ${fld('country', 'Country', { autocomplete: 'country-name', value: pre.country })}
            <div class="field" style="flex:0 0 140px"><label for="pets">Pets coming</label><input id="pets" name="pets" type="number" inputmode="numeric" min="0" max="4" value="${esc(draft?.pets || 0)}"></div>
          </div>
          ${onOffer().length ? '<fieldset><legend>Add extras</legend><p class="muted small" style="margin:0">Optional. You pay for these at the site with your stay.</p><div id="extras"></div></fieldset>' : ''}
          <label class="check"><input type="checkbox" name="rules" id="rules"> <span>I agree to the site rules: ${esc(db.settings.houseRules)}</span></label>
          <label class="check"><input type="checkbox" name="privacy" id="privacy"> <span>I understand my details are kept for ${db.settings.retentionMonths} months for the visitor register, then deleted.</span></label>
          <div class="field-err hidden" id="consentErr">Please tick both boxes to continue.</div>
          <label class="check"><input type="checkbox" name="marketingConsent"> <span>Send me occasional news and offers.</span></label>
          <div class="actions desktop-submit">
            <button class="btn secondary" type="button" data-back>Back to sites</button>
            <button class="btn cta" type="submit">${submitLabel}</button>
          </div>
          <div class="mobile-bar"><div><strong data-total></strong> <span class="muted small">for ${plural(n, 'night')}</span></div><button class="btn cta" type="submit">${submitLabel}</button></div>
        </form>
        <aside class="card summary">
          ${s.photo ? `<img class="art photo" src="${esc(s.photo)}" alt="">` : HC_ART.band(s.type)}
          <div class="body">
            <h3>${esc(s.name)}</h3>
            <div class="muted small">${esc(HC.SITE_TYPES[s.type])} · sleeps ${s.capacity}</div>
            <div class="summary-line" style="margin-top:var(--s3)"><span>Arrive</span><span>${HC.pretty(state.arrive)} from ${esc(db.settings.checkInTime)}</span></div>
            <div class="summary-line"><span>Depart</span><span>${HC.pretty(state.depart)} by ${esc(db.settings.checkOutTime)}</span></div>
            <div class="summary-line"><span>Guests</span><span>${plural(state.adults, 'adult')}${state.children ? `, ${plural(state.children, 'child', 'children')}` : ''}</span></div>
            <div class="summary-line"><span>${money(s.rate)} × ${plural(n, 'night')}</span><span>${money(s.rate * n)}</span></div>
            <div id="extraLines"></div>
            <div class="summary-line"><strong>Total</strong><strong data-total></strong></div>
            <p class="muted small">You pay the campsite directly. Nothing is charged now. ${esc(db.settings.cancellationPolicy)}</p>
            <button class="btn secondary small" type="button" data-back>Change site or dates</button>
          </div>
        </aside>
      </div>
      </div>`;
    app.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', renderSearch));
    const showTotal = (lines) => {
      state.extras = lines;
      document.getElementById('extraLines').innerHTML = HC_EXTRAS.summaryLines(db, lines, state.arrive, state.depart);
      app.querySelectorAll('[data-total]').forEach((el) => { el.textContent = money(s.rate * n + HC.extrasTotal(lines, state.arrive, state.depart)); });
    };
    const box = document.getElementById('extras');
    extrasPicker = box && HC_EXTRAS.picker(box, { db, arrive: state.arrive, depart: state.depart, lines: state.extras, onChange: showTotal });
    showTotal(extrasPicker ? extrasPicker.get() : []);
    const form = document.getElementById('reg');
    form.addEventListener('input', (e) => { if (e.target.getAttribute('aria-invalid')) clearErr(e.target); });
    form.addEventListener('submit', (e) => { e.preventDefault(); submitRegistration(form); });
    form.querySelectorAll('[data-auth]').forEach((btn) => btn.addEventListener('click', () => {
      draft = Object.fromEntries(['firstName', 'lastName', 'email', 'phone', 'country', 'pets'].map((k) => [k, form[k].value]));
      bookingWaits = true;
      location.hash = btn.dataset.auth;
    }));
  }

  function fld(name, label, { type = 'text', autocomplete = 'off', optional = false, hint = '', value = '', readonly = false } = {}) {
    return `<div class="field"><label for="${name}">${label}${optional ? ' <span class="muted" style="font-weight:400">(optional)</span>' : ''}</label>
      <input id="${name}" name="${name}" type="${type}" autocomplete="${autocomplete}" value="${esc(value)}" ${readonly ? 'readonly' : ''} ${optional ? '' : 'required'} aria-describedby="${name}-hint ${name}-err">
      <div class="field-err hidden" id="${name}-err"></div>${hint ? `<div class="hint" id="${name}-hint">${hint}</div>` : ''}</div>`;
  }
  function setErr(input, msg) {
    input.setAttribute('aria-invalid', 'true');
    const el = document.getElementById(`${input.name}-err`) || document.getElementById(`${input.id}-err`);
    if (el) { el.textContent = msg; el.classList.remove('hidden'); }
  }
  function clearErr(input) {
    input.removeAttribute('aria-invalid');
    (document.getElementById(`${input.name}-err`) || document.getElementById(`${input.id}-err`))?.classList.add('hidden');
  }

  /** Problems with the name and contact fields that a form has, as [[input, message]]. */
  function contactErrors(f) {
    const errs = [];
    const need = { firstName: 'Enter your first name.', lastName: 'Enter your last name.', email: 'Enter your email address.', phone: 'Enter a mobile number.', country: 'Enter your country.' };
    Object.entries(need).forEach(([k, msg]) => { if (!f[k]) return; if (!f[k].value.trim()) errs.push([f[k], msg]); else clearErr(f[k]); });
    const email = f.email?.value.trim();
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errs.push([f.email, 'That email address looks incomplete, for example name@example.com.']);
    return errs;
  }

  function submitRegistration(f) {
    const val = (k) => (f[k]?.value || '').trim();
    const errs = contactErrors(f);
    const consentOk = f.rules.checked && f.privacy.checked;
    document.getElementById('consentErr').classList.toggle('hidden', consentOk);
    errs.forEach(([el, msg]) => setErr(el, msg));
    if (errs.length) { errs[0][0].focus(); return; }
    if (!consentOk) { f.rules.focus(); return; }

    db = HC.load();
    const g = HC.upsertGuest(db, {
      firstName: val('firstName'), lastName: val('lastName'), email: val('email'), phone: val('phone'),
      country: val('country'), marketingConsent: f.marketingConsent.checked,
    });
    const acc = me();
    if (acc) ['phone', 'country'].forEach((k) => { if (!acc[k]) acc[k] = val(k); });
    try {
      const b = HC.createBooking(db, {
        siteId: state.siteId, guestId: g.id, arrive: state.arrive, depart: state.depart,
        adults: state.adults, children: state.children, pets: +val('pets') || 0,
        vehicleReg: g.vehicleReg || '', extras: state.extras, accountId: me()?.id || null,
      });
      HC_USAGE.step('done');
      state.extras = [];
      draft = null;
      renderConfirm(b);
      window.scrollTo(0, 0);
    } catch (ex) {
      if (ex.code === 'extras') {
        // Someone else took the last one: keep what they typed and show what's still free.
        db = HC.load();
        extrasPicker.refresh(db);
        document.getElementById('regErr').innerHTML = `<div class="alert error">${esc(ex.message)} We've updated your extras. Check them and confirm again.</div>`;
        window.scrollTo(0, 0);
        return;
      }
      document.getElementById('regErr').innerHTML = `<div class="alert error">${esc(ex.message)} <button class="btn small secondary" type="button" id="pickAgain">Pick another site</button></div>`;
      document.getElementById('pickAgain').addEventListener('click', renderSearch);
      window.scrollTo(0, 0);
    }
  }

  // ---------- arrival details (after booking) ----------
  function arrivalForm(b, g) {
    const others = b.adults + b.children - 1;
    return `
      <form id="arrival" class="arrival">
        <h2>Before you arrive</h2>
        <p class="muted">Add these now or any time before your stay. With your ID added, you're checked in online and can drive straight to your site.</p>
        ${others > 0 ? `<fieldset><legend>Others in your party</legend>
          ${Array.from({ length: others }, (_, i) => `
            <div class="row">
              <div class="field"><label for="partyName${i}">Guest ${i + 2} name</label><input id="partyName${i}" name="partyName${i}" value="${esc(b.party[i]?.name || '')}"></div>
              <div class="field" style="flex:0 0 110px"><label for="partyAge${i}">Age</label><input id="partyAge${i}" name="partyAge${i}" type="number" inputmode="numeric" min="0" max="120" value="${esc(b.party[i]?.age || '')}"></div>
            </div>`).join('')}
        </fieldset>` : ''}
        <fieldset><legend>Arrival</legend>
          <div class="field"><label>Cars in your group</label>
            <div class="hint" style="margin:0 0 var(--s2)">Add every car, even if you're not travelling together. Each one is checked in when it arrives.</div>
            ${HC_CARS.markup(b.vehicles)}</div>
          <div class="field" style="max-width:220px"><label for="aEta">Arriving around</label><input id="aEta" name="eta" type="time" value="${esc(b.eta || db.settings.checkInTime)}"></div>
          <div class="field"><label for="aReq">Anything we should know?</label><textarea id="aReq" name="requests" placeholder="Accessibility needs, late arrival, a birthday…">${esc(b.requests || '')}</textarea></div>
        </fieldset>
        <fieldset><legend>Online check-in</legend>
          <div class="row">
            <div class="field"><label for="aIdType">ID type</label><select id="aIdType" name="idType">${['', ...HC.ID_TYPES].map((t) => `<option value="${t}" ${g.idType === t ? 'selected' : ''}>${t || 'Choose…'}</option>`).join('')}</select></div>
            <div class="field"><label for="aIdNumber">${HC.idNumberLabel(g.idType)}</label><input id="aIdNumber" name="idNumber" value="${esc(g.idNumber || '')}"><div class="field-err hidden" id="aIdNumber-err"></div></div>
          </div>
        </fieldset>
        <button class="btn cta" type="submit">Save arrival details</button>
        <span id="arrivalMsg" role="status" class="small" style="margin-left:var(--s3)"></span>
      </form>`;
  }
  function bindArrival(b, g, onSaved) {
    const f = document.getElementById('arrival'); if (!f) return;
    HC_CARS.bind(f);
    HC.bindIdLabel(f.idType, f.idNumber);
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const others = b.adults + b.children - 1;
      if (f.idType.value && !f.idNumber.value.trim()) { setErr(f.idNumber, 'Enter the number on your ID, or leave the ID type blank.'); f.idNumber.focus(); return; }
      b.party = Array.from({ length: Math.max(0, others) }, (_, i) => ({ name: (f[`partyName${i}`]?.value || '').trim(), age: (f[`partyAge${i}`]?.value || '').trim() })).filter((p) => p.name);
      HC.setVehicles(b, HC_CARS.read(f));
      Object.assign(b, { eta: f.eta.value, requests: f.requests.value.trim() });
      const hadCheckIn = b.onlineCheckIn;
      if (f.idType.value && f.idNumber.value.trim()) {
        Object.assign(g, { idType: f.idType.value, idNumber: f.idNumber.value.trim() });
        b.onlineCheckIn = true;
      }
      if (b.vehicles[0]?.reg) g.vehicleReg = b.vehicles[0].reg;
      HC.log(b, b.onlineCheckIn && !hadCheckIn ? 'Guest completed online check-in' : 'Guest updated arrival details');
      HC.save(db);
      onSaved(b.onlineCheckIn && !hadCheckIn);
    });
  }

  // ---------- confirmation ----------
  function ics(b, s) {
    const d = (x) => x.replace(/-/g, '');
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Campelo//Demo//EN', 'BEGIN:VEVENT',
      `UID:${b.ref}@campelo.demo`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
      `DTSTART;VALUE=DATE:${d(b.arrive)}`, `DTEND;VALUE=DATE:${d(b.depart)}`,
      `SUMMARY:${db.settings.name}: ${s.name} (${b.ref})`,
      `DESCRIPTION:Check in from ${db.settings.checkInTime}. Check out by ${db.settings.checkOutTime}. ${db.settings.phone}`,
      `LOCATION:${db.settings.address}`,
      'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  }

  function renderConfirm(b) {
    const s = HC.site(db, b.siteId), g = HC.guest(db, b.guestId);
    const pending = b.status === 'pending';
    app.innerHTML = `
      <div class="wrap">
      ${steps(3, pending)}
      <div class="card" style="max-width:760px">
        <h1>${pending ? `Request sent for ${esc(s.name)}` : `Hello ${esc(g.firstName)}. ${esc(s.name)} is yours`}</h1>
        <p>${pending
          ? `${esc(db.settings.name)} will look at your request for ${HC.pretty(b.arrive)} to ${HC.pretty(b.depart)} and confirm by email, usually the same day. The site is held for you meanwhile.`
          : `We'll see you on ${HC.pretty(b.arrive, { weekday: 'long', day: 'numeric', month: 'long' })}. You leave on ${HC.pretty(b.depart, { weekday: 'long', day: 'numeric', month: 'long' })}.`}</p>
        <p class="muted small" style="margin-bottom:var(--s1)">Booking reference</p>
        <div class="ref">${esc(b.ref)}</div>
        <dl class="kv" style="margin-top:var(--s5)">
          <dt>Site</dt><dd>${esc(s.name)} · ${esc(HC.SITE_TYPES[s.type])}</dd>
          <dt>Arrive</dt><dd>${HC.pretty(b.arrive, { weekday: 'long', day: 'numeric', month: 'long' })}, from ${esc(db.settings.checkInTime)}</dd>
          <dt>Leave</dt><dd>${HC.pretty(b.depart, { weekday: 'long', day: 'numeric', month: 'long' })}, by ${esc(db.settings.checkOutTime)}</dd>
          ${b.extras.length ? `<dt>Extras</dt><dd>${b.extras.map((l) => esc(HC_EXTRAS.label(l))).join('<br>')}</dd>` : ''}
          <dt>Cost</dt><dd>${money(HC.bookingTotal(db, b))}${b.extras.length ? ' with extras' : ''}, paid at the site</dd>
        </dl>
        <p class="muted small">In the full system a confirmation email goes to ${esc(g.email)}.</p>
        <div class="actions">
          <button class="btn" id="ics">Add to calendar</button>
          <button class="btn secondary" id="toManage">Manage this booking</button>
          <a class="btn secondary" href="manager.html#dashboard">See it in the manager console</a>
        </div>
        ${b.accountId ? '<p class="small" style="margin-top:var(--s4)">Saved to your account under <a href="#manage">My bookings</a>.</p>' : `<div id="saveAccount">${saveAccountOffer(g)}</div>`}
        <div style="margin-top:var(--s6);padding-top:var(--s5);border-top:1px solid var(--line)">${arrivalForm(b, g)}</div>
      </div>
      </div>`;
    sessionStorage.setItem('hc-last', JSON.stringify({ ref: b.ref, email: g.email }));
    document.getElementById('ics').addEventListener('click', () => HC.download(`${b.ref}.ics`, ics(b, s), 'text/calendar'));
    document.getElementById('toManage').addEventListener('click', () => { openAfterRoute = b.id; location.hash = '#manage'; });
    if (!b.accountId) bindSaveAccount(b, g);
    bindArrival(b, g, (checkedIn) => {
      document.getElementById('arrivalMsg').textContent = checkedIn ? "Saved. You're checked in online." : 'Saved.';
    });
  }

  // ---------- accounts (optional: guests can always book without one) ----------
  const MIN_PASSWORD = 8;
  const demoNote = '<p class="muted small">Demo: accounts are kept in this browser only. Don\'t use a password you use anywhere else.</p>';
  const passwordField = (isNew) => `
    <div class="field"><label for="password">Password</label>
      <div class="password"><input id="password" name="password" type="password" required autocomplete="${isNew ? 'new-password' : 'current-password'}" aria-describedby="password-hint password-err">
        <button class="btn small secondary" type="button" data-showpw aria-pressed="false" aria-label="Show password">Show</button></div>
      <div class="field-err hidden" id="password-err"></div>${isNew ? `<div class="hint" id="password-hint">At least ${MIN_PASSWORD} characters.</div>` : ''}</div>`;

  // The person each demo button signs in as when we don't have their details from a booking
  const DEMO_PEOPLE = {
    google: { firstName: 'Lerato', lastName: 'Demo', email: 'lerato.google@example.com' },
    facebook: { firstName: 'Pieter', lastName: 'Demo', email: 'pieter.facebook@example.com' },
  };
  const PROVIDER_LOGOS = {
    google: '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59A14.5 14.5 0 0 1 9.77 24c0-1.6.27-3.14.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="#1877F2" d="M24 12a12 12 0 1 0-13.88 11.85v-8.38H7.08V12h3.04V9.36c0-3 1.79-4.67 4.53-4.67 1.31 0 2.69.24 2.69.24v2.95h-1.51c-1.49 0-1.96.93-1.96 1.87V12h3.33l-.53 3.47h-2.8v8.38A12 12 0 0 0 24 12z"/></svg>',
  };
  const socialButtons = () => `
    <div class="social">${Object.entries(HC.PROVIDERS).map(([k, name]) => `<a class="btn secondary" href="#${k}">${PROVIDER_LOGOS[k]}Continue with ${name}</a>`).join('')}</div>
    <div class="or">or use your email</div>`;
  /** How the account behind this email signs in, as a sentence, for people who try another way. */
  const howTheySignIn = (a) => (a.provider ? `That email's account signs in with ${HC.PROVIDERS[a.provider]}. Use the ${HC.PROVIDERS[a.provider]} button instead.`
    : 'That email\'s account uses a password. Sign in with your email instead.');

  /** Wire up a form with a password: show button, error clearing, and one submit at a time. */
  function bindAuth(form, onSubmit) {
    form.querySelector('[data-showpw]').addEventListener('click', (e) => {
      const show = form.password.type === 'password';
      form.password.type = show ? 'text' : 'password';
      e.target.textContent = show ? 'Hide' : 'Show';
      e.target.setAttribute('aria-pressed', String(show));
    });
    form.addEventListener('input', (e) => { if (e.target.getAttribute('aria-invalid')) clearErr(e.target); });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = form.querySelector('[type="submit"]');
      btn.disabled = true;
      try { await onSubmit(); }
      catch (ex) {
        console.error(ex);
        form.querySelector('[data-autherr]').innerHTML = '<div class="alert error">Something went wrong in this browser. Try again, or book without an account.</div>';
      }
      btn.disabled = false;
    });
  }
  const newPasswordErrors = (f) => (f.password.value.length < MIN_PASSWORD ? [[f.password, `Use at least ${MIN_PASSWORD} characters.`]] : []);
  function showErrors(errs) {
    errs.forEach(([el, msg]) => setErr(el, msg));
    if (errs.length) errs[0][0].focus();
    return errs.length > 0;
  }

  /** After signing in: add the waiting booking to the account, then go back to what they were doing. */
  function afterAuth() {
    db = HC.load();
    updateNav();
    const b = claimId && db.bookings.find((x) => x.id === claimId);
    claimId = null;
    if (b && HC.claimBooking(db, me(), b)) openAfterRoute = b.id;
    location.hash = bookingWaits ? '#book' : '#manage';
  }

  const authIntro = () => (bookingWaits ? `<p><a href="#book">← Back to your booking</a></p>` : '');

  /**
   * Stands in for the provider's own page. It must stay plainly a demo: it never asks for
   * credentials and doesn't look like Google or Facebook.
   */
  function renderSocial(provider) {
    setTab('account');
    const name = HC.PROVIDERS[provider];
    const b = claimId && db.bookings.find((x) => x.id === claimId);
    const typed = b ? HC.guest(db, b.guestId) : draft;
    const taken = typed?.email && HC.accountByEmail(db, typed.email);
    let people = HC.socialAccounts(db, provider);
    if (b) people = people.filter((p) => p.email === typed.email); // the booking can only join an account with its email
    if (!taken && typed?.firstName && typed.lastName && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(typed.email)) people = [typed, ...people];
    if (!b && !HC.accountByEmail(db, DEMO_PEOPLE[provider].email)) people = [...people, DEMO_PEOPLE[provider]];
    app.innerHTML = `
      <div class="wrap"><div class="narrow">
        <p><a href="#account">← Other ways to sign in</a></p>
        <div class="card">
          <h1>${name} sign-in (demo)</h1>
          <div class="alert info">This is a stand-in. The demo doesn't contact ${name}, and you should never type a ${name} password here. On the real site, ${name}'s own page opens at this point.</div>
          <div id="socialErr" role="alert">${people.length ? '' : `<div class="alert error">${esc(howTheySignIn(taken))}</div>`}</div>
          ${people.length ? `<p>Choose who to sign in as. ${name} would share only their name and email.</p>` : ''}
          ${people.map((p, i) => `<div class="list-item"><div><strong>${esc(HC.guestName(p))}</strong><br><span class="muted small">${esc(p.email)}</span></div>
            <button class="btn small" type="button" data-person="${i}" aria-label="Continue as ${esc(HC.guestName(p))}">Continue</button></div>`).join('')}
        </div>
      </div></div>`;
    app.querySelectorAll('[data-person]').forEach((btn) => btn.addEventListener('click', () => {
      const p = people[btn.dataset.person];
      try { HC.demoSocialSignIn(provider, p); }
      catch (ex) { // the account was made in another tab since this page opened
        if (ex.code !== 'exists') throw ex;
        db = HC.load();
        document.getElementById('socialErr').innerHTML = `<div class="alert error">${esc(howTheySignIn(HC.accountByEmail(db, p.email)))}</div>`;
        return;
      }
      afterAuth();
    }));
    window.scrollTo(0, 0);
  }

  function renderSignIn() {
    setTab('account');
    const b = claimId && db.bookings.find((x) => x.id === claimId);
    app.innerHTML = `
      <div class="wrap"><div class="narrow">
        ${authIntro()}
        <div class="card">
          <h1>Sign in</h1>
          <p class="muted">${b ? `Sign in to add booking ${esc(b.ref)} to your account.` : 'See your bookings and book without typing your details again.'}</p>
          ${socialButtons()}
          <form id="signin" novalidate>
            <div data-autherr role="alert"></div>
            ${fld('email', 'Email', { type: 'email', autocomplete: 'username', value: (b ? HC.guest(db, b.guestId).email : draft?.email) || '' })}
            ${passwordField(false)}
            <button class="btn cta" type="submit">Sign in</button>
          </form>
          <p style="margin-top:var(--s5)">New here? <a href="#register">Create an account</a></p>
          <p class="muted small">Forgot your password? Call ${esc(db.settings.phone)}. You can also <a href="#book">book without an account</a>.</p>
          ${demoNote}
        </div>
      </div></div>`;
    const f = document.getElementById('signin');
    bindAuth(f, async () => {
      const errs = contactErrors(f);
      if (!f.password.value) errs.push([f.password, 'Enter your password.']);
      if (showErrors(errs)) return;
      if (await HC.signIn(f.email.value, f.password.value)) return afterAuth();
      const other = HC.accountByEmail(HC.load(), f.email.value);
      f.querySelector('[data-autherr]').innerHTML = `<div class="alert error">${other?.provider ? howTheySignIn(other) : "That email and password don't match an account. Check both and try again."}</div>`;
      f.password.value = '';
      f.password.focus();
    });
    window.scrollTo(0, 0);
  }

  function renderCreateAccount() {
    setTab('account');
    app.innerHTML = `
      <div class="wrap"><div class="narrow">
        ${authIntro()}
        <div class="card">
          <h1>Create an account</h1>
          <p class="muted">Save your details once, and keep all your bookings in one place.</p>
          ${socialButtons()}
          <form id="create" novalidate>
            <div data-autherr role="alert"></div>
            <div class="row">
              ${fld('firstName', 'First name', { autocomplete: 'given-name', value: draft?.firstName })}
              ${fld('lastName', 'Last name', { autocomplete: 'family-name', value: draft?.lastName })}
            </div>
            ${fld('email', 'Email', { type: 'email', autocomplete: 'username', hint: 'You sign in with this.', value: draft?.email })}
            <div class="row">
              ${fld('phone', 'Mobile', { type: 'tel', autocomplete: 'tel', value: draft?.phone })}
              ${fld('country', 'Country', { autocomplete: 'country-name', value: draft?.country || 'South Africa' })}
            </div>
            ${passwordField(true)}
            <button class="btn cta" type="submit">Create account</button>
          </form>
          <p style="margin-top:var(--s5)">Already have an account? <a href="#account">Sign in</a></p>
          ${demoNote}
        </div>
      </div></div>`;
    const f = document.getElementById('create');
    bindAuth(f, async () => {
      if (showErrors([...contactErrors(f), ...newPasswordErrors(f)])) return;
      const val = (k) => f[k].value.trim();
      try {
        await HC.register({ firstName: val('firstName'), lastName: val('lastName'), email: val('email'), phone: val('phone'), country: val('country'), password: f.password.value });
      } catch (ex) {
        if (ex.code !== 'exists') throw ex;
        const other = HC.accountByEmail(HC.load(), f.email.value);
        setErr(f.email, other?.provider ? howTheySignIn(other) : 'There is already an account with that email. Sign in instead.');
        f.email.focus();
        return;
      }
      afterAuth();
    });
    window.scrollTo(0, 0);
  }

  // Offered after booking without an account. We already have their details, so only a password is needed.
  function saveAccountOffer(g) {
    if (HC.accountByEmail(db, g.email)) {
      return `<div class="account-strip"><span><strong>You already have an account.</strong> Sign in to add this booking to it.</span>
        <span class="actions"><button class="btn small" type="button" id="claim">Sign in</button></span></div>`;
    }
    return `<details class="change" style="margin-top:var(--s4)"><summary class="btn secondary">Save this to an account</summary>
      <div style="margin-top:var(--s4);max-width:420px">
      <p class="muted">We'll keep this booking and your details for next time.</p>
      ${socialButtons()}
      <form id="quick" novalidate>
        <div data-autherr role="alert"></div>
        ${fld('email', 'Email', { type: 'email', autocomplete: 'username', value: g.email, readonly: true })}
        ${passwordField(true)}
        <button class="btn" type="submit">Create account</button>
        ${demoNote}
      </form></div></details>`;
  }
  function bindSaveAccount(b, g) {
    document.getElementById('claim')?.addEventListener('click', () => { claimId = b.id; location.hash = '#account'; });
    document.querySelectorAll('#saveAccount .social a').forEach((link) => link.addEventListener('click', () => { claimId = b.id; }));
    const f = document.getElementById('quick');
    if (!f) return;
    bindAuth(f, async () => {
      if (showErrors(newPasswordErrors(f))) return;
      await HC.register({ firstName: g.firstName, lastName: g.lastName, email: g.email, phone: g.phone, country: g.country, password: f.password.value });
      // Keep the page as it is, in case they've started on their arrival details. The forms on it
      // hold on to b, so point b and db at the fresh copy.
      db = HC.load();
      const i = db.bookings.findIndex((x) => x.id === b.id), j = db.guests.findIndex((x) => x.id === g.id);
      db.bookings[i] = Object.assign(b, db.bookings[i]);
      db.guests[j] = Object.assign(g, db.guests[j]);
      HC.claimBooking(db, me(), b);
      updateNav();
      document.getElementById('saveAccount').innerHTML = '<div class="alert ok" role="status">Your account is ready and you\'re signed in. This booking is under <a href="#manage">My bookings</a>.</div>';
    });
  }

  function renderAccount(msg = '') {
    setTab('account');
    const a = me();
    app.innerHTML = `
      <div class="wrap"><div class="narrow">
        <div class="card">
          <div class="spread"><h1 style="margin:0">My account</h1><button class="btn small secondary" type="button" id="signout">Sign out</button></div>
          <p class="muted">We fill these in for you when you book. Changing them here doesn't change bookings you've already made.</p>
          ${msg}
          <form id="profile" novalidate>
            <div class="row">
              ${fld('firstName', 'First name', { autocomplete: 'given-name', value: a.firstName })}
              ${fld('lastName', 'Last name', { autocomplete: 'family-name', value: a.lastName })}
            </div>
            ${fld('email', 'Email', { type: 'email', value: a.email, readonly: true, hint: a.provider ? `You sign in with ${HC.PROVIDERS[a.provider]}, which gave us this email.` : "You sign in with this, so it can't be changed here." })}
            <div class="row">
              ${fld('phone', 'Mobile', { type: 'tel', autocomplete: 'tel', value: a.phone })}
              ${fld('country', 'Country', { autocomplete: 'country-name', value: a.country })}
            </div>
            <div class="actions"><button class="btn" type="submit">Save details</button><a class="btn secondary" href="#manage">My bookings</a></div>
          </form>
        </div>
      </div></div>`;
    const f = document.getElementById('profile');
    f.addEventListener('input', (e) => { if (e.target.getAttribute('aria-invalid')) clearErr(e.target); });
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      if (showErrors(contactErrors(f))) return;
      db = HC.load();
      const acc = me();
      if (!acc) return route(); // signed out in another tab
      ['firstName', 'lastName', 'phone', 'country'].forEach((k) => { acc[k] = f[k].value.trim(); });
      HC.save(db);
      renderAccount('<div class="alert ok" role="status">Your details are saved.</div>');
    });
    document.getElementById('signout').addEventListener('click', () => {
      HC.signOut();
      sessionStorage.removeItem('hc-last'); // the find form would show their last booking
      draft = null;
      updateNav();
      location.hash = '#book';
    });
    window.scrollTo(0, 0);
  }

  // Signed in: every booking on the account, with the reference form for adding older ones.
  function renderMyBookings(msg = '') {
    setTab('manage');
    const a = me(), t = HC.today();
    const all = HC.accountBookings(db, a);
    const isPast = (b) => b.depart < t || !HC.HOLDING.includes(b.status) || b.status === 'checked_out';
    const upcoming = all.filter((b) => !isPast(b)).sort((x, y) => x.arrive.localeCompare(y.arrive));
    const past = all.filter(isPast).sort((x, y) => y.arrive.localeCompare(x.arrive));
    const row = (b) => `<div class="list-item"><div><strong>${esc(HC.site(db, b.siteId)?.name || b.siteId)}</strong> <span class="badge ${b.status}">${HC.STATUS[b.status]}</span><br>
      <span class="muted small">${HC.pretty(b.arrive)} to ${HC.pretty(b.depart)} · ${esc(b.ref)}</span></div>
      <button class="btn small secondary" data-openb="${esc(b.id)}" aria-label="View booking ${esc(b.ref)}">View</button></div>`;
    app.innerHTML = `
      <div class="wrap"><div class="narrow">
        <div class="card">
          <h1>Your bookings, ${esc(a.firstName)}</h1>
          ${upcoming.length ? upcoming.map(row).join('') : `<p class="muted">Nothing coming up yet.</p><a class="btn cta" href="#book">Book a stay</a>`}
          ${past.length ? `<h2 class="h3" style="margin-top:var(--s5)">Past and cancelled</h2>${past.map(row).join('')}` : ''}
        </div>
        <div class="card">
          <h2 class="h3">Add an earlier booking</h2>
          <p class="muted small">Booked before you had an account? Enter the reference from your confirmation. It must be under ${esc(a.email)}.</p>
          ${msg}
          <form id="find"><div class="field"><label for="ref">Booking reference</label><input id="ref" name="ref" required placeholder="CP-XXXXX" autocapitalize="characters"></div>
            <button class="btn secondary" type="submit">Add booking</button></form>
        </div>
      </div></div>`;
    app.querySelectorAll('[data-openb]').forEach((btn) => btn.addEventListener('click', () => renderBooking(db.bookings.find((b) => b.id === btn.dataset.openb))));
    document.getElementById('find').addEventListener('submit', (e) => {
      e.preventDefault();
      const ref = e.target.ref.value;
      db = HC.load();
      if (!me()) return route();
      const b = HC.findBooking(db, ref, a.email);
      if (!b) return renderMyBookings(`<div class="alert error" role="alert">We couldn't find that reference under ${esc(a.email)}. Check your confirmation, or call ${esc(db.settings.phone)}.</div>`);
      const added = HC.claimBooking(db, me(), b);
      renderBooking(b, added ? '<div class="alert ok">Added to your bookings.</div>' : '');
    });
  }

  // ---------- manage booking ----------
  function renderManage(msg = '') {
    if (me()) return renderMyBookings();
    setTab('manage');
    const last = JSON.parse(sessionStorage.getItem('hc-last') || 'null');
    app.innerHTML = `
      <div class="wrap">
      <div class="card" style="max-width:560px;margin:0 auto">
        <h1>Find your booking</h1>
        <p class="muted">Use the reference from your confirmation and the email you booked with.</p>
        ${msg}
        <form id="find">
          <div class="field"><label for="ref">Booking reference</label><input id="ref" name="ref" required placeholder="CP-XXXXX" autocapitalize="characters" value="${esc(last?.ref || '')}"></div>
          <div class="field"><label for="femail">Email</label><input id="femail" name="email" type="email" required autocomplete="email" value="${esc(last?.email || '')}"></div>
          <button class="btn" type="submit">Find booking</button>
        </form>
        <p class="muted small" style="margin-top:var(--s4)">Lost your reference? Call ${esc(db.settings.phone)}.</p>
        <p class="small">Have an account? <a href="#account">Sign in</a> to see all your bookings.</p>
      </div>
      </div>`;
    document.getElementById('find').addEventListener('submit', (e) => {
      e.preventDefault();
      db = HC.load();
      const b = HC.findBooking(db, e.target.ref.value, e.target.email.value);
      if (!b) return renderManage(`<div class="alert error" role="alert">We couldn't find a booking with that reference and email. Check your confirmation email, or call ${esc(db.settings.phone)}.</div>`);
      renderBooking(b);
    });
  }

  function renderBooking(b, msg = '') {
    setTab('manage');
    const s = HC.site(db, b.siteId), g = HC.guest(db, b.guestId);
    const st = db.settings;
    const live = ['pending', 'confirmed'].includes(b.status) && b.arrive >= HC.today();
    const n = HC.nights(b.arrive, b.depart);
    app.innerHTML = `
      <div class="wrap">
      <div class="detail-layout">
        <div class="card">
          <div class="spread"><h1 style="margin:0">${esc(s.name)}</h1><span class="badge ${b.status}">${HC.STATUS[b.status]}</span></div>
          <p class="muted">Booking ${esc(b.ref)} for ${esc(HC.guestName(g))}</p>
          ${msg}
          ${b.status === 'pending' ? `<div class="alert info">${esc(st.name)} hasn't confirmed this yet. You'll get an email when they do, usually the same day. Your site is held meanwhile.</div>` : ''}
          <dl class="kv" style="margin-top:var(--s4)">
            <dt>Dates</dt><dd>${HC.pretty(b.arrive)} to ${HC.pretty(b.depart)} · ${plural(n, 'night')}</dd>
            <dt>Party</dt><dd>${plural(b.adults, 'adult')}, ${plural(b.children, 'child', 'children')}${b.pets ? `, ${plural(b.pets, 'pet')}` : ''}</dd>
            <dt>Cars</dt><dd>${b.vehicles.map((v) => `${esc(HC.carName(v))}${v.arrivedAt ? ' (arrived)' : ''}`).join(', ') || 'None added'}</dd>
            ${b.extras.length ? `<dt>Extras</dt><dd>${b.extras.map((l) => esc(HC_EXTRAS.label(l))).join('<br>')}</dd>` : ''}
            <dt>Cost</dt><dd>${money(HC.bookingTotal(db, b))}${b.extras.length ? ' with extras' : ''}, paid at the site</dd>
            <dt>Online check-in</dt><dd>${b.onlineCheckIn ? 'Done. Drive straight to your site.' : 'Not yet. Add your ID below.'}</dd>
          </dl>
          ${live ? `<div style="margin-top:var(--s5);padding-top:var(--s4);border-top:1px solid var(--line)">${arrivalForm(b, g)}</div>
          ${onOffer().length || b.extras.length ? `<details class="change" style="margin-top:var(--s5)"><summary class="btn secondary">${b.extras.length ? 'Change extras' : 'Add extras'}</summary>
            <form id="extrasF" style="margin-top:var(--s4)">
              <div id="extras"></div>
              <p>New total: <strong id="extrasSum"></strong></p>
              <div id="extrasErr" role="alert"></div>
              <button class="btn" type="submit">Save extras</button>
            </form>
          </details>` : ''}
          <details class="change" style="margin-top:var(--s5)"><summary class="btn secondary">Change dates or party size</summary>
            <form id="changeF" style="margin-top:var(--s4)">
              <div class="row">
                <div class="field"><label for="cArrive">Arrive</label><input id="cArrive" type="date" name="arrive" min="${HC.today()}" value="${b.arrive}"></div>
                <div class="field"><label for="cDepart">Depart</label><input id="cDepart" type="date" name="depart" value="${b.depart}"></div>
                <div class="field"><label for="cAdults">Adults</label><input id="cAdults" type="number" name="adults" min="1" value="${b.adults}"></div>
                <div class="field"><label for="cChildren">Children</label><input id="cChildren" type="number" name="children" min="0" value="${b.children}"></div>
              </div>
              <div id="changeErr" role="alert"></div>
              <button class="btn" type="submit">Save changes</button>
            </form>
          </details>` : ''}
          <div class="actions" style="margin-top:var(--s5)">
            <button class="btn secondary" id="ics2">Add to calendar</button>
            ${live ? '<button class="btn secondary" id="cancel" style="color:var(--danger)">Cancel booking</button>' : ''}
            <button class="btn secondary" id="backFind">${me() ? 'Back to my bookings' : 'Find another booking'}</button>
          </div>
          <div id="cancelBox"></div>
        </div>
        <aside class="card">
          <h3>Need a hand?</h3>
          <p class="small">${esc(st.name)}<br>${esc(st.address)}</p>
          <p class="small"><a href="tel:${esc(st.phone.replace(/\s/g, ''))}">${esc(st.phone)}</a><br><a href="mailto:${esc(st.email)}?subject=${encodeURIComponent(`Booking ${b.ref}`)}">${esc(st.email)}</a></p>
          <p class="muted small">${esc(st.cancellationPolicy)}</p>
        </aside>
      </div>
      </div>`;
    document.getElementById('backFind').addEventListener('click', () => renderManage());
    document.getElementById('ics2').addEventListener('click', () => HC.download(`${b.ref}.ics`, ics(b, s), 'text/calendar'));
    bindArrival(b, g, (checkedIn) => renderBooking(b, `<div class="alert ok">${checkedIn ? "You're checked in online. Drive straight to your site when you arrive." : 'Arrival details saved.'}</div>`));
    const extrasF = document.getElementById('extrasF');
    if (extrasF) {
      const sum = (lines) => { document.getElementById('extrasSum').textContent = money(HC.bookingTotal(db, { ...b, extras: lines })); };
      const picker = HC_EXTRAS.picker(document.getElementById('extras'), { db, arrive: b.arrive, depart: b.depart, lines: b.extras, ignoreId: b.id, onChange: sum });
      sum(picker.get());
      extrasF.addEventListener('submit', (e) => {
        e.preventDefault();
        const lines = picker.get();
        const latest = HC.load();
        const short = HC.checkExtras(latest, lines, b.arrive, b.depart, b.id);
        if (short) {
          picker.refresh(latest);
          document.getElementById('extrasErr').innerHTML = `<div class="alert error">${esc(short)} We've updated your extras. Check them and save again.</div>`;
          return;
        }
        db = latest;
        const nowB = db.bookings.find((x) => x.id === b.id);
        nowB.extras = lines;
        HC.log(nowB, `Guest changed extras: ${HC_EXTRAS.list(nowB) || 'none'}`);
        HC.save(db);
        renderBooking(nowB, '<div class="alert ok">Your extras have been updated.</div>');
      });
    }
    document.getElementById('changeF')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = e.target;
      const nb = { arrive: f.arrive.value, depart: f.depart.value, adults: Math.max(1, +f.adults.value || 1), children: Math.max(0, +f.children.value || 0) };
      const fail = (m) => { document.getElementById('changeErr').innerHTML = `<div class="alert error">${esc(m)}</div>`; };
      const v = HC.validateStay(db, nb.arrive, nb.depart); if (v) return fail(v);
      if (nb.arrive < HC.today()) return fail('Arrival can\'t be in the past.');
      if (nb.adults + nb.children > s.capacity) return fail(`${s.name} sleeps up to ${s.capacity}. Call us to move to a bigger site.`);
      if (!HC.isAvailable(db, s.id, nb.arrive, nb.depart, b.id)) {
        const next = HC.nextFree(db, s.id, nb.arrive, HC.nights(nb.arrive, nb.depart));
        return fail(`${s.name} is booked for some of those nights.${next ? ` It's free for that length of stay from ${HC.pretty(next)}.` : ''}`);
      }
      const extras = HC.refitExtras(b.extras, b, nb);
      const short = HC.checkExtras(db, extras, nb.arrive, nb.depart, b.id);
      if (short) return fail(`${short} Change your extras first, or pick other dates.`);
      const lost = b.extras.filter((l) => !extras.some((x) => x.extraId === l.extraId)).map((l) => l.name);
      const fewer = extras.filter((l) => l.days && l.days.length < b.extras.find((x) => x.extraId === l.extraId).days.length).map((l) => l.name);
      nb.extras = extras;
      const before = `${b.arrive}–${b.depart}, ${b.adults}+${b.children}`;
      Object.assign(b, nb);
      HC.log(b, `Guest changed booking: ${before} → ${b.arrive}–${b.depart}, ${b.adults}+${b.children}`);
      HC.save(db);
      renderBooking(b, `<div class="alert ok">Your booking has been updated.</div>
        ${lost.length ? `<div class="alert info">Removed because the hire days are outside your new dates: ${esc(lost.join(', '))}.</div>` : ''}
        ${fewer.length ? `<div class="alert info">Now hired for fewer days, to fit your new dates: ${esc(fewer.join(', '))}.</div>` : ''}`);
    });
    document.getElementById('cancel')?.addEventListener('click', () => {
      document.getElementById('cancelBox').innerHTML = `<div class="alert error">Cancel your stay at ${esc(s.name)} on ${HC.pretty(b.arrive)}? The site goes back on sale straight away. ${esc(st.cancellationPolicy)}
        <div class="actions"><button class="btn danger" id="cancelYes">Yes, cancel it</button><button class="btn secondary" id="cancelNo">Keep my booking</button></div></div>`;
      document.getElementById('cancelYes').addEventListener('click', () => { HC.setStatus(db, b, 'cancelled', 'by guest online'); renderBooking(b, '<div class="alert ok">Your booking is cancelled.</div>'); });
      document.getElementById('cancelNo').addEventListener('click', () => { document.getElementById('cancelBox').innerHTML = ''; });
    });
    window.scrollTo(0, 0);
  }

  function route() {
    const h = location.hash;
    HC_USAGE.page({ '#manage': 'manage', '#account': 'account', '#register': 'account', '#google': 'account', '#facebook': 'account' }[h] || 'book');
    HC_USAGE.step('guest');
    const provider = Object.keys(HC.PROVIDERS).find((k) => h === `#${k}`);
    if (h === '#account' || h === '#register' || provider) {
      db = HC.load();
      if (me()) return renderAccount();
      if (provider) return renderSocial(provider);
      return h === '#account' ? renderSignIn() : renderCreateAccount();
    }
    claimId = null;
    if (bookingWaits) { // back from signing in part-way through a booking
      bookingWaits = false;
      if (['', '#book'].includes(h) && state.siteId) { renderRegister(); window.scrollTo(0, 0); return; }
    }
    if (h === '#manage') {
      db = HC.load();
      if (openAfterRoute) { const b = db.bookings.find((x) => x.id === openAfterRoute); openAfterRoute = null; if (b) return renderBooking(b); }
      return renderManage();
    }
    if (h.startsWith('#site/')) return renderSite(decodeURIComponent(h.slice(6)));
    renderSearch();
  }
  window.addEventListener('hashchange', route);
  route();
})();
