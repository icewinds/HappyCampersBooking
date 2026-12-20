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
    mapPick: null,
  };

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
  const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

  document.getElementById('logo').innerHTML = HC_ART.logo(28);
  document.getElementById('propName').textContent = db.settings.name;
  document.getElementById('foot').textContent =
    `${db.settings.name} · Check-in from ${db.settings.checkInTime} · Check-out by ${db.settings.checkOutTime}`;

  window.addEventListener('storage', (e) => { if (e.key === HC.KEY) db = HC.load(); });

  function setTab(tab) {
    document.querySelectorAll('[data-tab]').forEach((a) => a.classList.toggle('active', a.dataset.tab === tab));
  }

  function steps(n) {
    return `<ol class="steps" aria-label="Booking progress">${['Dates', 'Site', 'Your details', 'Confirmed']
      .map((s, i) => `<li class="step ${i === n ? 'on' : i < n ? 'done' : ''}" ${i === n ? 'aria-current="step"' : ''}>${i < n ? '✓ ' : ''}${s}</li>`).join('')}</ol>`;
  }

  // ---------- search ----------
  function renderSearch() {
    setTab('book');
    db = HC.load();
    app.innerHTML = `
      <section class="guest-hero"><div class="inner">
        <h1>Stay at ${esc(db.settings.name)}</h1>
        <p>${esc(db.settings.tagline)}</p>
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
          <li>Check in from ${esc(db.settings.checkInTime)}, out by ${esc(db.settings.checkOutTime)}</li>
          <li>Free cancellation online before arrival</li>
          <li>Pay at the site. No card needed to book</li>
          <li>Stays up to ${db.settings.maxNights} nights</li>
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

  function siteMatches(s, people) {
    return s.capacity >= people && (state.type === 'all' || s.type === state.type) &&
      [...state.features].every((k) => hasFeature(s, k));
  }

  function renderResults() {
    const out = document.getElementById('results');
    const err = HC.validateStay(db, state.arrive, state.depart);
    document.getElementById('searchErr').innerHTML = err ? `<div class="alert error">${esc(err)}</div>` : '';
    if (err) { out.innerHTML = ''; return; }
    const n = HC.nights(state.arrive, state.depart);
    const people = state.adults + state.children;
    const free = db.sites.filter((s) => s.status === 'active' && HC.isAvailable(db, s.id, state.arrive, state.depart));
    const shown = free.filter((s) => siteMatches(s, people));
    const types = Object.keys(HC.SITE_TYPES).filter((t) => db.sites.some((s) => s.type === t));

    out.innerHTML = `
      <div class="spread" style="margin-top:var(--s6)">
        <h2 style="margin:0">${plural(shown.length, 'site')} free for ${plural(n, 'night')}</h2>
        <span class="muted">${HC.pretty(state.arrive)} to ${HC.pretty(state.depart)} · ${plural(people, 'guest')}</span>
      </div>
      <div class="filters" role="group" aria-label="Filter sites">
        <button class="chip-toggle" data-type="all" aria-pressed="${state.type === 'all'}">All stays</button>
        ${types.map((t) => `<button class="chip-toggle" data-type="${t}" aria-pressed="${state.type === t}">${esc(HC.SITE_TYPES[t])}</button>`).join('')}
        <span aria-hidden="true" style="width:var(--s4)"></span>
        ${FEATURES.map(([k, label]) => `<button class="chip-toggle" data-feat="${k}" aria-pressed="${state.features.has(k)}">${label}</button>`).join('')}
        <div class="seg" role="group" aria-label="View">
          <button data-view="list" aria-pressed="${state.view === 'list'}">List</button>
          <button data-view="map" aria-pressed="${state.view === 'map'}">Site map</button>
        </div>
      </div>
      <div id="resultsBody"></div>`;
    out.querySelectorAll('[data-type]').forEach((b) => b.addEventListener('click', () => { state.type = b.dataset.type; renderResults(); }));
    out.querySelectorAll('[data-feat]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.feat; state.features.has(k) ? state.features.delete(k) : state.features.add(k); renderResults();
    }));
    out.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => { state.view = b.dataset.view; renderResults(); }));

    const body = document.getElementById('resultsBody');
    if (!shown.length) {
      const nearMiss = free.filter((s) => s.capacity >= people).length;
      body.innerHTML = `<div class="card"><h3>Nothing matches yet</h3><p class="muted">${nearMiss && (state.type !== 'all' || state.features.size)
        ? `${plural(nearMiss, 'site')} would fit your party if you clear some filters.`
        : 'Everything is taken for those dates or your party is larger than our biggest unit. Try moving your dates by a day or two.'}</p>
        ${state.type !== 'all' || state.features.size ? '<button class="btn secondary" id="clearF">Clear filters</button>' : ''}</div>`;
      document.getElementById('clearF')?.addEventListener('click', () => { state.type = 'all'; state.features.clear(); renderResults(); });
      if (state.view === 'list') return;
    }
    if (state.view === 'map') renderMap(body, free, people, n);
    else renderList(body, shown, n);
  }

  const card = (s, n) => `
    <article class="card site-card">
      ${HC_ART.band(s.type)}
      <div class="body">
        <span class="muted small">${esc(HC.SITE_TYPES[s.type])} · sleeps ${s.capacity}</span>
        <h3>${esc(s.name)}</h3>
        <div>${s.amenities.map((a) => `<span class="tag">${esc(a)}</span>`).join('')}</div>
        <div class="price">${esc(cur())}${s.rate * n} <span class="muted small" style="font-weight:400">for ${plural(n, 'night')}, paid at the site</span></div>
        <button class="btn" data-site="${esc(s.id)}">Choose ${esc(s.name)}</button>
      </div>
    </article>`;

  function renderList(body, shown, n) {
    const groups = Object.keys(HC.SITE_TYPES).map((t) => [t, shown.filter((s) => s.type === t)]).filter(([, l]) => l.length);
    body.innerHTML = groups.map(([t, list]) => `
      <section class="type-group">
        <h2>${esc(HC.SITE_TYPES[t])} <small>${list.length} free · from ${esc(cur())}${Math.min(...list.map((s) => s.rate))} a night</small></h2>
        <div class="grid grid-3">${list.map((s) => card(s, n)).join('')}</div>
      </section>`).join('');
    bindChoose(body);
  }

  function renderMap(body, free, people, n) {
    const freeIds = new Set(free.map((s) => s.id));
    const pins = db.sites.filter((s) => HC_ART.MAP_POS[s.id]).map((s) => {
      const [x, y] = HC_ART.MAP_POS[s.id];
      const cls = !freeIds.has(s.id) ? 'taken' : siteMatches(s, people) ? 'free' : 'filtered';
      const label = `${s.name}, ${HC.SITE_TYPES[s.type]}, sleeps ${s.capacity}: ${cls === 'taken' ? 'not available' : cls === 'free' ? 'available' : 'available but outside your filters'}`;
      return `<g class="pin ${cls} ${state.mapPick === s.id ? 'selected' : ''}" data-pin="${esc(s.id)}" tabindex="0" role="button" aria-label="${esc(label)}">
        <circle class="mark" cx="${x}" cy="${y}" r="18"/><text x="${x}" y="${y + 4}" text-anchor="middle">${esc(s.id)}</text></g>`;
    }).join('');
    const offMap = db.sites.filter((s) => !HC_ART.MAP_POS[s.id] && freeIds.has(s.id) && siteMatches(s, people));
    const pick = state.mapPick && HC.site(db, state.mapPick);
    body.innerHTML = `
      <div class="map-layout">
        <div>
          <svg class="sitemap" viewBox="0 0 800 480" role="group" aria-label="Map of the campsite">${HC_ART.mapBase()}${pins}</svg>
          <div class="map-key"><span><i style="background:var(--ember)"></i>Available</span><span><i style="background:#fff;border:2px solid #7f8b85"></i>Available, outside your filters</span><span><i style="background:#9aa69f"></i>Booked or closed</span></div>
        </div>
        <aside id="mapSide">${pick ? card(pick, n) : `<div class="card"><h3>Pick a spot</h3><p class="muted">Tap an orange marker to see the site. Pitches near the river fill first.</p></div>`}
          ${offMap.length ? `<div class="card"><h3>Also free</h3>${offMap.map((s) => `<div class="list-item"><span>${esc(s.name)}</span><button class="btn small secondary" data-site="${esc(s.id)}">Choose</button></div>`).join('')}</div>` : ''}
        </aside>
      </div>`;
    body.querySelectorAll('[data-pin]').forEach((p) => {
      const go = () => {
        if (p.classList.contains('taken')) return;
        state.mapPick = p.dataset.pin; renderMap(body, free, people, n);
        body.querySelector(`[data-pin="${CSS.escape(state.mapPick)}"]`)?.focus();
      };
      p.addEventListener('click', go);
      p.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
    bindChoose(body);
  }

  function bindChoose(root) {
    root.querySelectorAll('[data-site]').forEach((b) => b.addEventListener('click', () => {
      const s = HC.site(db, b.dataset.site);
      if (s.capacity < state.adults + state.children) { alertInline(`${s.name} sleeps up to ${s.capacity}.`); return; }
      state.siteId = b.dataset.site;
      renderRegister();
      window.scrollTo(0, 0);
    }));
  }
  function alertInline(msg) { document.getElementById('searchErr').innerHTML = `<div class="alert error">${esc(msg)}</div>`; }

  // ---------- visitor registration ----------
  function renderRegister() {
    const s = HC.site(db, state.siteId);
    const n = HC.nights(state.arrive, state.depart);
    const others = state.adults + state.children - 1;
    const total = `${cur()}${s.rate * n}`;
    const submitLabel = db.settings.requireApproval ? 'Request booking' : 'Confirm booking';
    app.innerHTML = `
      <div class="wrap">
      ${steps(2)}
      <div class="reg-layout">
        <form class="card" id="reg" novalidate>
          <h1>Who's coming?</h1>
          <p class="muted">The campsite keeps a register of everyone who stays. It takes about a minute.</p>
          <div id="regErr" role="alert"></div>
          <fieldset><legend>Lead guest</legend>
            <div class="row">
              ${fld('firstName', 'First name', { autocomplete: 'given-name' })}
              ${fld('lastName', 'Last name', { autocomplete: 'family-name' })}
            </div>
            <div class="row">
              ${fld('email', 'Email', { type: 'email', autocomplete: 'email', hint: 'Your confirmation and booking link go here.' })}
              ${fld('phone', 'Mobile', { type: 'tel', autocomplete: 'tel', hint: 'For arrival-day messages only.' })}
            </div>
            <div class="row">
              ${fld('country', 'Country', { autocomplete: 'country-name', value: 'South Africa' })}
              ${fld('address', 'Home address', { autocomplete: 'street-address', optional: true })}
            </div>
            <details style="margin-top:var(--s2)"><summary style="cursor:pointer;font-weight:700">Add ID now to skip the queue at check-in (optional)</summary>
              <div class="row" style="margin-top:var(--s3)">
                <div class="field"><label for="idType">ID type</label><select id="idType" name="idType"><option value="">Choose…</option><option>Passport</option><option>Driving licence</option><option>National ID</option></select></div>
                ${fld('idNumber', 'ID number', { optional: true })}
              </div>
            </details>
          </fieldset>
          ${others > 0 ? `<fieldset><legend>Others in your party</legend>
            <p class="muted small" style="margin-top:0">Names help reception at the gate. Leave blank if you're not sure yet.</p>
            ${Array.from({ length: others }, (_, i) => `
              <div class="row">
                <div class="field"><label for="partyName${i}">Guest ${i + 2} name</label><input id="partyName${i}" name="partyName${i}"></div>
                <div class="field" style="flex:0 0 110px"><label for="partyAge${i}">Age</label><input id="partyAge${i}" name="partyAge${i}" type="number" inputmode="numeric" min="0" max="120"></div>
              </div>`).join('')}
          </fieldset>` : ''}
          <fieldset><legend>Arrival</legend>
            <div class="row">
              ${fld('vehicleReg', 'Number plate', { optional: true, hint: 'So the gate can let you in.' })}
              <div class="field"><label for="eta">Arriving around</label><input id="eta" name="eta" type="time" value="${esc(db.settings.checkInTime)}"></div>
              <div class="field" style="flex:0 0 110px"><label for="pets">Pets</label><input id="pets" name="pets" type="number" inputmode="numeric" min="0" max="4" value="0"></div>
            </div>
            <div class="field"><label for="requests">Anything we should know? <span class="muted" style="font-weight:400">(optional)</span></label><textarea id="requests" name="requests" placeholder="Accessibility needs, late arrival, a birthday…"></textarea></div>
          </fieldset>
          <label class="check"><input type="checkbox" name="rules" id="rules"> <span>I agree to the site rules: ${esc(db.settings.houseRules)}</span></label>
          <label class="check"><input type="checkbox" name="privacy" id="privacy"> <span>I understand my details are kept for ${db.settings.retentionMonths} months for the visitor register, then deleted.</span></label>
          <div class="field-err hidden" id="consentErr">Please tick both boxes to continue.</div>
          <label class="check"><input type="checkbox" name="marketingConsent"> <span>Send me occasional news and offers.</span></label>
          <div class="actions desktop-submit">
            <button class="btn secondary" type="button" data-back>Back to sites</button>
            <button class="btn cta" type="submit">${submitLabel}</button>
          </div>
          <div class="mobile-bar"><div><strong>${esc(total)}</strong> <span class="muted small">for ${plural(n, 'night')}</span></div><button class="btn cta" type="submit">${submitLabel}</button></div>
        </form>
        <aside class="card">
          <h3>${esc(s.name)}</h3>
          <div class="muted small">${esc(HC.SITE_TYPES[s.type])} · sleeps ${s.capacity}</div>
          <div class="summary-line" style="margin-top:var(--s3)"><span>Arrive</span><span>${HC.pretty(state.arrive)} from ${esc(db.settings.checkInTime)}</span></div>
          <div class="summary-line"><span>Depart</span><span>${HC.pretty(state.depart)} by ${esc(db.settings.checkOutTime)}</span></div>
          <div class="summary-line"><span>Guests</span><span>${plural(state.adults, 'adult')}${state.children ? `, ${plural(state.children, 'child', 'children')}` : ''}</span></div>
          <div class="summary-line"><span>Estimated cost</span><strong>${esc(total)}</strong></div>
          <p class="muted small">You pay the campsite directly. Nothing is charged now.</p>
          <button class="btn secondary small" type="button" data-back>Change site or dates</button>
        </aside>
      </div>
      </div>`;
    app.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', renderSearch));
    const form = document.getElementById('reg');
    form.addEventListener('input', (e) => { if (e.target.getAttribute('aria-invalid')) clearErr(e.target); });
    form.addEventListener('submit', (e) => { e.preventDefault(); submitRegistration(form, others); });
  }

  function fld(name, label, { type = 'text', autocomplete = 'off', optional = false, hint = '', value = '' } = {}) {
    return `<div class="field"><label for="${name}">${label}${optional ? ' <span class="muted" style="font-weight:400">(optional)</span>' : ''}</label>
      <input id="${name}" name="${name}" type="${type}" autocomplete="${autocomplete}" value="${esc(value)}" ${optional ? '' : 'required'} aria-describedby="${name}-hint ${name}-err">
      ${hint ? `<div class="hint" id="${name}-hint">${hint}</div>` : ''}<div class="field-err hidden" id="${name}-err"></div></div>`;
  }
  function setErr(input, msg) {
    input.setAttribute('aria-invalid', 'true');
    const el = document.getElementById(`${input.name}-err`);
    if (el) { el.textContent = msg; el.classList.remove('hidden'); }
  }
  function clearErr(input) {
    input.removeAttribute('aria-invalid');
    document.getElementById(`${input.name}-err`)?.classList.add('hidden');
  }

  function submitRegistration(f, others) {
    const val = (k) => (f[k]?.value || '').trim();
    const errs = [];
    const need = { firstName: 'Enter your first name.', lastName: 'Enter your last name.', email: 'Enter your email address.', phone: 'Enter a mobile number.', country: 'Enter your country.' };
    Object.entries(need).forEach(([k, msg]) => { if (!val(k)) errs.push([f[k], msg]); else clearErr(f[k]); });
    if (val('email') && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(val('email'))) errs.push([f.email, 'That email address looks incomplete, for example name@example.com.']);
    const consentOk = f.rules.checked && f.privacy.checked;
    document.getElementById('consentErr').classList.toggle('hidden', consentOk);
    errs.forEach(([el, msg]) => setErr(el, msg));
    if (errs.length) { errs[0][0].focus(); return; }
    if (!consentOk) { f.rules.focus(); return; }

    db = HC.load();
    const g = HC.upsertGuest(db, {
      firstName: val('firstName'), lastName: val('lastName'), email: val('email'), phone: val('phone'),
      address: val('address'), country: val('country'), idType: val('idType'), idNumber: val('idNumber'),
      vehicleReg: val('vehicleReg'), marketingConsent: f.marketingConsent.checked,
    });
    const party = Array.from({ length: others }, (_, i) => ({ name: val(`partyName${i}`), age: val(`partyAge${i}`) })).filter((p) => p.name);
    try {
      const b = HC.createBooking(db, {
        siteId: state.siteId, guestId: g.id, arrive: state.arrive, depart: state.depart,
        adults: state.adults, children: state.children, pets: +val('pets') || 0, party,
        vehicleReg: val('vehicleReg'), eta: val('eta'), requests: val('requests'),
        onlineCheckIn: !!(val('idType') && val('idNumber')),
      });
      renderConfirm(b);
      window.scrollTo(0, 0);
    } catch (ex) {
      document.getElementById('regErr').innerHTML = `<div class="alert error">${esc(ex.message)} <button class="btn small secondary" type="button" id="pickAgain">Pick another site</button></div>`;
      document.getElementById('pickAgain').addEventListener('click', renderSearch);
      window.scrollTo(0, 0);
    }
  }

  // ---------- confirmation ----------
  function ics(b, s) {
    const d = (x) => x.replace(/-/g, '');
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Happy Campers//Demo//EN', 'BEGIN:VEVENT',
      `UID:${b.ref}@happy-campers.demo`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
      `DTSTART;VALUE=DATE:${d(b.arrive)}`, `DTEND;VALUE=DATE:${d(b.depart)}`,
      `SUMMARY:${db.settings.name}: ${s.name} (${b.ref})`,
      `DESCRIPTION:Check in from ${db.settings.checkInTime}. Check out by ${db.settings.checkOutTime}.`,
      'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  }

  function renderConfirm(b) {
    const s = HC.site(db, b.siteId), g = HC.guest(db, b.guestId);
    const pending = b.status === 'pending';
    app.innerHTML = `
      <div class="wrap">
      ${steps(3)}
      <div class="card" style="max-width:720px">
        <h1>${pending ? 'Request sent' : `You're booked in, ${esc(g.firstName)}`}</h1>
        <p>${pending ? 'The campsite will look at your request and confirm by email, usually the same day.' : `${esc(s.name)} is yours from ${HC.pretty(b.arrive)} to ${HC.pretty(b.depart)}.`}</p>
        <p class="muted small" style="margin-bottom:var(--s1)">Booking reference</p>
        <div class="ref">${esc(b.ref)}</div>
        <dl class="kv" style="margin-top:var(--s5)">
          <dt>Arrive</dt><dd>${HC.pretty(b.arrive, { weekday: 'long', day: 'numeric', month: 'long' })}, from ${esc(db.settings.checkInTime)}</dd>
          <dt>Leave</dt><dd>${HC.pretty(b.depart, { weekday: 'long', day: 'numeric', month: 'long' })}, by ${esc(db.settings.checkOutTime)}</dd>
          <dt>Online check-in</dt><dd>${b.onlineCheckIn ? 'Done. Drive straight to your site.' : 'Add your ID before you arrive to skip reception.'}</dd>
        </dl>
        <p class="muted small">In the full system a confirmation email goes to ${esc(g.email)}.</p>
        <div class="actions">
          <button class="btn" id="ics">Add to calendar</button>
          <a class="btn secondary" href="#manage">Manage this booking</a>
          <a class="btn secondary" href="manager.html#dashboard">See it in the manager console</a>
        </div>
      </div>
      </div>`;
    sessionStorage.setItem('hc-last', JSON.stringify({ ref: b.ref, email: g.email }));
    document.getElementById('ics').addEventListener('click', () => HC.download(`${b.ref}.ics`, ics(b, s), 'text/calendar'));
  }

  // ---------- manage booking ----------
  function renderManage(msg = '') {
    setTab('manage');
    const last = JSON.parse(sessionStorage.getItem('hc-last') || 'null');
    app.innerHTML = `
      <div class="wrap">
      <div class="card" style="max-width:560px;margin:0 auto">
        <h1>Find your booking</h1>
        <p class="muted">Use the reference from your confirmation and the email you booked with.</p>
        ${msg}
        <form id="find">
          <div class="field"><label for="ref">Booking reference</label><input id="ref" name="ref" required placeholder="HC-XXXXX" autocapitalize="characters" value="${esc(last?.ref || '')}"></div>
          <div class="field"><label for="femail">Email</label><input id="femail" name="email" type="email" required autocomplete="email" value="${esc(last?.email || '')}"></div>
          <button class="btn" type="submit">Find booking</button>
        </form>
      </div>
      </div>`;
    document.getElementById('find').addEventListener('submit', (e) => {
      e.preventDefault();
      db = HC.load();
      const b = HC.findBooking(db, e.target.ref.value, e.target.email.value);
      if (!b) return renderManage('<div class="alert error" role="alert">We couldn\'t find a booking with that reference and email. Check the confirmation email for both.</div>');
      renderBooking(b);
    });
  }

  function renderBooking(b, msg = '') {
    const s = HC.site(db, b.siteId), g = HC.guest(db, b.guestId);
    const canChange = ['pending', 'confirmed'].includes(b.status);
    const canCheckIn = b.status === 'confirmed' && !b.onlineCheckIn && b.arrive >= HC.today();
    app.innerHTML = `
      <div class="wrap">
      <div class="card" style="max-width:720px;margin:0 auto">
        <div class="spread"><h1 style="margin:0">${esc(s.name)}</h1><span class="badge ${b.status}">${HC.STATUS[b.status]}</span></div>
        <p class="muted">Booking ${esc(b.ref)} for ${esc(HC.guestName(g))}</p>
        ${msg}
        <dl class="kv" style="margin-top:var(--s4)">
          <dt>Dates</dt><dd>${HC.pretty(b.arrive)} to ${HC.pretty(b.depart)} · ${plural(HC.nights(b.arrive, b.depart), 'night')}</dd>
          <dt>Party</dt><dd>${plural(b.adults, 'adult')}, ${plural(b.children, 'child', 'children')}${b.pets ? `, ${plural(b.pets, 'pet')}` : ''}</dd>
          <dt>Number plate</dt><dd>${esc(b.vehicleReg || 'None given')}</dd>
          <dt>Online check-in</dt><dd>${b.onlineCheckIn ? 'Done. Drive straight to your site.' : 'Not yet'}</dd>
        </dl>
        ${canCheckIn ? `
          <form id="oci" style="margin-top:var(--s5);padding-top:var(--s4);border-top:1px solid var(--line)">
            <h2>Check in online</h2>
            <p class="muted">Skip reception: confirm your ID and arrival time now.</p>
            <div class="row">
              <div class="field"><label for="oIdType">ID type</label><select id="oIdType" name="idType"><option>Passport</option><option>Driving licence</option><option>National ID</option></select></div>
              <div class="field"><label for="oIdNumber">ID number</label><input id="oIdNumber" name="idNumber" value="${esc(g.idNumber || '')}"><div class="field-err hidden" id="idNumber-err"></div></div>
              <div class="field"><label for="oEta">Arriving around</label><input id="oEta" name="eta" type="time" value="${esc(b.eta || db.settings.checkInTime)}"></div>
            </div>
            <div class="field"><label for="oPlate">Number plate</label><input id="oPlate" name="vehicleReg" value="${esc(b.vehicleReg || '')}"></div>
            <button class="btn cta" type="submit">Complete check-in</button>
          </form>` : ''}
        <div class="actions" style="margin-top:var(--s5)">
          <button class="btn secondary" id="backFind">Find another booking</button>
          ${canChange ? '<button class="btn secondary" id="cancel" style="color:var(--danger)">Cancel booking</button>' : ''}
        </div>
        <div id="cancelBox"></div>
      </div>
      </div>`;
    document.getElementById('backFind').addEventListener('click', () => renderManage());
    document.getElementById('cancel')?.addEventListener('click', () => {
      document.getElementById('cancelBox').innerHTML = `<div class="alert error">Cancel your stay at ${esc(s.name)} on ${HC.pretty(b.arrive)}? The site goes back on sale straight away.
        <div class="actions"><button class="btn danger" id="cancelYes">Yes, cancel it</button><button class="btn secondary" id="cancelNo">Keep my booking</button></div></div>`;
      document.getElementById('cancelYes').addEventListener('click', () => { HC.setStatus(db, b, 'cancelled', 'by guest online'); renderBooking(b, '<div class="alert ok">Your booking is cancelled.</div>'); });
      document.getElementById('cancelNo').addEventListener('click', () => { document.getElementById('cancelBox').innerHTML = ''; });
    });
    document.getElementById('oci')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = e.target;
      if (!f.idNumber.value.trim()) { setErr(f.idNumber, 'Enter the number on your ID.'); f.idNumber.focus(); return; }
      Object.assign(g, { idType: f.idType.value, idNumber: f.idNumber.value.trim() });
      Object.assign(b, { eta: f.eta.value, vehicleReg: f.vehicleReg.value.trim(), onlineCheckIn: true });
      HC.log(b, 'Guest completed online check-in');
      HC.save(db);
      renderBooking(b, '<div class="alert ok">You\'re checked in. Drive straight to your site when you arrive.</div>');
    });
  }

  function route() {
    if (location.hash === '#manage') renderManage(); else renderSearch();
  }
  window.addEventListener('hashchange', route);
  route();
})();
