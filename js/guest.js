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
    siteId: null,
  };

  document.getElementById('propName').textContent = db.settings.name;
  document.getElementById('foot').textContent =
    `${db.settings.name} · Check-in from ${db.settings.checkInTime} · Check-out by ${db.settings.checkOutTime}`;

  // Pick up bookings made in another tab (e.g. the manager console).
  window.addEventListener('storage', (e) => { if (e.key === HC.KEY) db = HC.load(); });

  function setTab(tab) {
    document.querySelectorAll('[data-tab]').forEach((a) => a.classList.toggle('active', a.dataset.tab === tab));
  }

  function steps(n) {
    return `<div class="steps">${['Choose dates', 'Pick a site', 'Your details', 'Confirmed']
      .map((s, i) => `<span class="step ${i === n ? 'on' : ''}">${i + 1}. ${s}</span>`).join('')}</div>`;
  }

  // ---------- step 1 + 2: search & results ----------
  function renderSearch() {
    setTab('book');
    const typeOpts = Object.entries(HC.SITE_TYPES)
      .map(([k, v]) => `<option value="${k}" ${state.type === k ? 'selected' : ''}>${v}</option>`).join('');
    app.innerHTML = `
      ${steps(0)}
      <div class="card">
        <h1>Book your stay at ${esc(db.settings.name)}</h1>
        <p class="muted">${esc(db.settings.tagline)}</p>
        <form id="search" class="row">
          <div><label for="arrive">Arrive</label><input type="date" id="arrive" required min="${HC.today()}" value="${state.arrive}"></div>
          <div><label for="depart">Depart</label><input type="date" id="depart" required min="${HC.addDays(HC.today(), 1)}" value="${state.depart}"></div>
          <div><label for="adults">Adults</label><input type="number" id="adults" min="1" max="12" value="${state.adults}"></div>
          <div><label for="children">Children</label><input type="number" id="children" min="0" max="12" value="${state.children}"></div>
          <div><label for="type">Stay type</label><select id="type"><option value="all">Any</option>${typeOpts}</select></div>
          <div style="flex:0 0 auto"><button class="btn" type="submit">Check availability</button></div>
        </form>
        <div id="searchErr"></div>
      </div>
      <div id="results"></div>`;
    const f = document.getElementById('search');
    f.arrive.addEventListener('change', () => {
      if (f.depart.value <= f.arrive.value) f.depart.value = HC.addDays(f.arrive.value, 1);
      f.depart.min = HC.addDays(f.arrive.value, 1);
    });
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      Object.assign(state, {
        arrive: f.arrive.value, depart: f.depart.value,
        adults: Math.max(1, +f.adults.value || 1), children: Math.max(0, +f.children.value || 0), type: f.type.value,
      });
      renderResults();
    });
    renderResults();
  }

  function renderResults() {
    db = HC.load();
    const out = document.getElementById('results');
    const err = HC.validateStay(db, state.arrive, state.depart);
    document.getElementById('searchErr').innerHTML = err ? `<div class="alert error">${esc(err)}</div>` : '';
    if (err) { out.innerHTML = ''; return; }
    const n = HC.nights(state.arrive, state.depart);
    const people = state.adults + state.children;
    const sites = HC.availableSites(db, { ...state, people });
    out.innerHTML = `
      <div class="spread" style="margin:1.4rem 0 .8rem">
        <h2 style="margin:0">${sites.length} available for ${n} night${n > 1 ? 's' : ''}</h2>
        <span class="muted small">${HC.pretty(state.arrive)} → ${HC.pretty(state.depart)} · ${people} guest${people > 1 ? 's' : ''}</span>
      </div>
      ${sites.length ? '' : '<div class="card empty">Nothing free for those dates and that party size. Try other dates or another stay type.</div>'}
      <div class="grid grid-3">
        ${sites.map((s) => `
          <div class="card site-card">
            <span class="type">${esc(HC.SITE_TYPES[s.type])}</span>
            <h3>${esc(s.name)}</h3>
            <div class="muted small">Sleeps up to ${s.capacity}</div>
            <div>${s.amenities.map((a) => `<span class="tag">${esc(a)}</span>`).join('')}</div>
            <div class="price">${esc(db.settings.currency)}${s.rate * n} <span class="muted small">est. for ${n} night${n > 1 ? 's' : ''}</span></div>
            <div class="muted small">Pay at the site. No payment is taken online.</div>
            <button class="btn" data-site="${esc(s.id)}">Select</button>
          </div>`).join('')}
      </div>`;
    out.querySelectorAll('[data-site]').forEach((b) => b.addEventListener('click', () => {
      state.siteId = b.dataset.site;
      renderRegister();
    }));
  }

  // ---------- step 3: visitor registration ----------
  function renderRegister(error = '') {
    const s = HC.site(db, state.siteId);
    const n = HC.nights(state.arrive, state.depart);
    const others = state.adults + state.children - 1;
    app.innerHTML = `
      ${steps(2)}
      <div class="grid grid-2" style="grid-template-columns: 2fr 1fr; align-items:start">
        <form class="card" id="reg" novalidate>
          <h2>Visitor registration</h2>
          <p class="muted small">The campsite keeps a register of everyone staying, as many local rules require. Fields marked * are required.</p>
          ${error ? `<div class="alert error">${esc(error)}</div>` : ''}
          <fieldset><legend>Lead guest</legend>
            <div class="row">
              <div class="field"><label>First name *</label><input name="firstName" required autocomplete="given-name"></div>
              <div class="field"><label>Last name *</label><input name="lastName" required autocomplete="family-name"></div>
            </div>
            <div class="row">
              <div class="field"><label>Email *</label><input name="email" type="email" required autocomplete="email"></div>
              <div class="field"><label>Mobile *</label><input name="phone" type="tel" required autocomplete="tel"></div>
            </div>
            <div class="row">
              <div class="field"><label>Address</label><input name="address" autocomplete="street-address"></div>
              <div class="field"><label>Country *</label><input name="country" required autocomplete="country-name"></div>
            </div>
            <div class="row">
              <div class="field"><label>ID type</label><select name="idType"><option value="">Show at check-in</option><option>Passport</option><option>Driving licence</option><option>National ID</option></select></div>
              <div class="field"><label>ID number</label><input name="idNumber"></div>
            </div>
          </fieldset>
          ${others > 0 ? `<fieldset><legend>Others in your party</legend>
            ${Array.from({ length: others }, (_, i) => `
              <div class="row">
                <div class="field"><label>Name of guest ${i + 2}</label><input name="partyName${i}"></div>
                <div class="field" style="flex:0 0 110px"><label>Age</label><input name="partyAge${i}" type="number" min="0" max="120"></div>
              </div>`).join('')}
          </fieldset>` : ''}
          <fieldset><legend>Arrival</legend>
            <div class="row">
              <div class="field"><label>Vehicle registration</label><input name="vehicleReg" placeholder="Leave blank if none"></div>
              <div class="field"><label>Expected arrival time</label><input name="eta" type="time" value="${esc(db.settings.checkInTime)}"></div>
              <div class="field" style="flex:0 0 110px"><label>Pets</label><input name="pets" type="number" min="0" max="4" value="0"></div>
            </div>
            <div class="field"><label>Special requests</label><textarea name="requests" placeholder="Accessibility needs, late arrival, celebrations…"></textarea></div>
          </fieldset>
          <label class="check"><input type="checkbox" name="rules" required> <span>I agree to the site rules: ${esc(db.settings.houseRules)} *</span></label>
          <label class="check"><input type="checkbox" name="privacy" required> <span>I understand my details are kept for ${db.settings.retentionMonths} months for the visitor register and then deleted. *</span></label>
          <label class="check"><input type="checkbox" name="marketingConsent"> <span>Send me occasional news and offers (optional).</span></label>
          <div class="actions">
            <button class="btn secondary" type="button" id="back">← Back</button>
            <button class="btn" type="submit">${db.settings.requireApproval ? 'Request booking' : 'Confirm booking'}</button>
          </div>
        </form>
        <aside class="card">
          <h3>Your stay</h3>
          <div class="summary-line"><span>Site</span><strong>${esc(s.name)}</strong></div>
          <div class="summary-line"><span>Type</span><span>${esc(HC.SITE_TYPES[s.type])}</span></div>
          <div class="summary-line"><span>Arrive</span><span>${HC.pretty(state.arrive)}</span></div>
          <div class="summary-line"><span>Depart</span><span>${HC.pretty(state.depart)}</span></div>
          <div class="summary-line"><span>Nights</span><span>${n}</span></div>
          <div class="summary-line"><span>Guests</span><span>${state.adults} adult${state.adults > 1 ? 's' : ''}${state.children ? `, ${state.children} child${state.children > 1 ? 'ren' : ''}` : ''}</span></div>
          <div class="summary-line"><span>Estimated cost</span><strong>${esc(db.settings.currency)}${s.rate * n}</strong></div>
          <p class="muted small">Payment is settled with the campsite directly. This system only holds your booking.</p>
        </aside>
      </div>`;
    document.getElementById('back').addEventListener('click', renderSearch);
    document.getElementById('reg').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = e.target;
      const val = (k) => (f[k]?.value || '').trim();
      const missing = ['firstName', 'lastName', 'email', 'phone', 'country'].filter((k) => !val(k));
      if (missing.length) return renderRegisterKeep(f, 'Please fill in all required fields.');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(val('email'))) return renderRegisterKeep(f, 'Please enter a valid email address.');
      if (!f.rules.checked || !f.privacy.checked) return renderRegisterKeep(f, 'Please accept the site rules and privacy notice.');
      db = HC.load();
      const g = HC.upsertGuest(db, {
        firstName: val('firstName'), lastName: val('lastName'), email: val('email'), phone: val('phone'),
        address: val('address'), country: val('country'), idType: val('idType'), idNumber: val('idNumber'),
        vehicleReg: val('vehicleReg'), marketingConsent: f.marketingConsent.checked,
      });
      const party = Array.from({ length: others }, (_, i) => ({ name: val(`partyName${i}`), age: val(`partyAge${i}`) }))
        .filter((p) => p.name);
      try {
        const b = HC.createBooking(db, {
          siteId: state.siteId, guestId: g.id, arrive: state.arrive, depart: state.depart,
          adults: state.adults, children: state.children, pets: +val('pets') || 0, party,
          vehicleReg: val('vehicleReg'), eta: val('eta'), requests: val('requests'),
        });
        renderConfirm(b);
      } catch (ex) {
        renderRegisterKeep(f, ex.message);
      }
    });
  }

  // Re-render with an error but keep what the guest typed.
  function renderRegisterKeep(form, error) {
    const values = {};
    [...form.elements].forEach((el) => { if (el.name) values[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
    renderRegister(error);
    const f = document.getElementById('reg');
    Object.entries(values).forEach(([k, v]) => { if (!f[k]) return; if (f[k].type === 'checkbox') f[k].checked = v; else f[k].value = v; });
    window.scrollTo(0, 0);
  }

  // ---------- step 4: confirmation ----------
  function renderConfirm(b) {
    const s = HC.site(db, b.siteId), g = HC.guest(db, b.guestId);
    app.innerHTML = `
      ${steps(3)}
      <div class="card" style="text-align:center">
        <div style="font-size:3rem">${b.status === 'pending' ? '⏳' : '🎉'}</div>
        <h1>${b.status === 'pending' ? 'Booking requested' : "You're booked in!"}</h1>
        <p>Your booking reference</p>
        <div class="ref">${esc(b.ref)}</div>
        <p class="muted" style="margin-top:1rem">${b.status === 'pending'
          ? 'The campsite will review your request and confirm by email.'
          : `A confirmation would be emailed to ${esc(g.email)} in the full system.`}</p>
        <p>${esc(s.name)} · ${HC.pretty(b.arrive)} → ${HC.pretty(b.depart)} · check in from ${esc(db.settings.checkInTime)}</p>
        <div class="actions" style="justify-content:center">
          <a class="btn secondary" href="#manage" id="toManage">Manage this booking</a>
          <a class="btn secondary" href="manager.html#dashboard">See it in the manager console ↗</a>
          <button class="btn" id="again">Make another booking</button>
        </div>
      </div>`;
    sessionStorage.setItem('hc-last', JSON.stringify({ ref: b.ref, email: g.email }));
    document.getElementById('again').addEventListener('click', () => { location.hash = '#book'; renderSearch(); });
  }

  // ---------- manage booking ----------
  function renderManage(msg = '') {
    setTab('manage');
    const last = JSON.parse(sessionStorage.getItem('hc-last') || 'null');
    app.innerHTML = `
      <div class="card" style="max-width:560px;margin:0 auto">
        <h1>Find my booking</h1>
        <p class="muted">Enter the reference from your confirmation and the email you booked with.</p>
        ${msg}
        <form id="find">
          <div class="field"><label>Booking reference</label><input name="ref" required placeholder="HC-XXXXX" value="${esc(last?.ref || '')}"></div>
          <div class="field"><label>Email</label><input name="email" type="email" required value="${esc(last?.email || '')}"></div>
          <button class="btn" type="submit">Find booking</button>
        </form>
      </div>`;
    document.getElementById('find').addEventListener('submit', (e) => {
      e.preventDefault();
      db = HC.load();
      const b = HC.findBooking(db, e.target.ref.value, e.target.email.value);
      if (!b) return renderManage('<div class="alert error">No booking matches that reference and email.</div>');
      renderBooking(b);
    });
  }

  function renderBooking(b, msg = '') {
    const s = HC.site(db, b.siteId), g = HC.guest(db, b.guestId);
    const canChange = ['pending', 'confirmed'].includes(b.status);
    const canCheckIn = b.status === 'confirmed' && !b.onlineCheckIn && b.arrive >= HC.today();
    app.innerHTML = `
      <div class="card" style="max-width:720px;margin:0 auto">
        <div class="spread"><h1 style="margin:0">Booking ${esc(b.ref)}</h1><span class="badge ${b.status}">${HC.STATUS[b.status]}</span></div>
        ${msg}
        <dl class="kv" style="margin-top:1rem">
          <dt>Guest</dt><dd>${esc(HC.guestName(g))}</dd>
          <dt>Site</dt><dd>${esc(s.name)} (${esc(HC.SITE_TYPES[s.type])})</dd>
          <dt>Dates</dt><dd>${HC.pretty(b.arrive)} → ${HC.pretty(b.depart)} (${HC.nights(b.arrive, b.depart)} nights)</dd>
          <dt>Party</dt><dd>${b.adults} adults, ${b.children} children${b.pets ? `, ${b.pets} pet(s)` : ''}</dd>
          <dt>Vehicle</dt><dd>${esc(b.vehicleReg || 'None')}</dd>
          <dt>Online check-in</dt><dd>${b.onlineCheckIn ? '✅ Done. Go straight to your site.' : 'Not yet'}</dd>
        </dl>
        ${canCheckIn ? `
          <form id="oci" class="card" style="margin-top:1rem;background:#fbfaf6">
            <h3>Online check-in</h3>
            <p class="muted small">Skip the queue at reception. Confirm your ID and arrival time.</p>
            <div class="row">
              <div class="field"><label>ID type</label><select name="idType"><option>Passport</option><option>Driving licence</option><option>National ID</option></select></div>
              <div class="field"><label>ID number</label><input name="idNumber" required value="${esc(g.idNumber || '')}"></div>
              <div class="field"><label>Arrival time</label><input name="eta" type="time" value="${esc(b.eta || db.settings.checkInTime)}"></div>
            </div>
            <div class="field"><label>Vehicle registration</label><input name="vehicleReg" value="${esc(b.vehicleReg || '')}"></div>
            <button class="btn" type="submit">Complete online check-in</button>
          </form>` : ''}
        <div class="actions">
          <button class="btn secondary" id="backFind">← Find another booking</button>
          ${canChange ? '<button class="btn danger" id="cancel">Cancel booking</button>' : ''}
        </div>
      </div>`;
    document.getElementById('backFind').addEventListener('click', () => renderManage());
    document.getElementById('cancel')?.addEventListener('click', (e) => {
      if (e.target.dataset.armed) {
        HC.setStatus(db, b, 'cancelled', 'by guest online');
        renderBooking(b, '<div class="alert ok">Your booking has been cancelled.</div>');
      } else {
        e.target.dataset.armed = '1';
        e.target.textContent = 'Tap again to confirm cancellation';
      }
    });
    document.getElementById('oci')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = e.target;
      if (!f.idNumber.value.trim()) return;
      Object.assign(g, { idType: f.idType.value, idNumber: f.idNumber.value.trim() });
      Object.assign(b, { eta: f.eta.value, vehicleReg: f.vehicleReg.value.trim(), onlineCheckIn: true });
      HC.log(b, 'Guest completed online check-in');
      HC.save(db);
      renderBooking(b, '<div class="alert ok">Online check-in complete. See you soon!</div>');
    });
  }

  function route() {
    if (location.hash === '#manage') renderManage(); else renderSearch();
  }
  window.addEventListener('hashchange', route);
  route();
})();
