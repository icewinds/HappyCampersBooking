/* Campsite manager console. */
(() => {
  const app = document.getElementById('app');
  const { esc } = HC;
  let db = HC.load();
  let calStart = HC.addDays(HC.today(), -2);
  const filters = { status: 'active', q: '' };
  let visitorQ = '';

  window.addEventListener('storage', (e) => { if (e.key === HC.KEY) { db = HC.load(); route(); } });

  const cur = () => db.settings.currency ?? 'R';
  const badge = (st) => `<span class="badge ${st}">${HC.STATUS[st]}</span>`;
  const g = (b) => HC.guest(db, b.guestId);
  const s = (b) => HC.site(db, b.siteId);
  const people = (b) => b.adults + b.children;

  function toast(msg, undo) {
    document.querySelector('.toast')?.remove();
    const t = document.createElement('div');
    t.className = 'toast'; t.setAttribute('role', 'status');
    const span = document.createElement('span'); span.textContent = msg; t.appendChild(span);
    if (undo) {
      const btn = document.createElement('button'); btn.textContent = 'Undo';
      btn.addEventListener('click', () => { t.remove(); undo(); });
      t.appendChild(btn);
    }
    document.body.appendChild(t);
    setTimeout(() => t.remove(), undo ? 6000 : 2600);
  }
  document.getElementById('logo').innerHTML = HC_ART.logo(26);

  function refreshChrome() {
    document.getElementById('propName').textContent = db.settings.name;
    const pending = db.bookings.filter((b) => b.status === 'pending').length;
    const pc = document.getElementById('pendingCount');
    pc.textContent = pending; pc.classList.toggle('hidden', !pending);
  }

  // ---------- modal ----------
  function modal(html) {
    closeModal();
    const back = document.createElement('div');
    back.className = 'modal-back'; back.id = 'modal';
    back.innerHTML = `<div class="modal" role="dialog" aria-modal="true"><button class="close" aria-label="Close">×</button>${html}</div>`;
    back.addEventListener('click', (e) => { if (e.target === back) closeModal(); });
    back.querySelector('.close').addEventListener('click', closeModal);
    document.body.appendChild(back);
    return back.querySelector('.modal');
  }
  function closeModal() { document.getElementById('modal')?.remove(); }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

  function commit(msg) { HC.save(db); refreshChrome(); route(); if (msg) toast(msg); }

  // ---------- views ----------
  const views = {
    dashboard() {
      const t = HC.today();
      const live = db.bookings.filter((b) => HC.HOLDING.includes(b.status));
      const arrivals = live.filter((b) => b.arrive === t && b.status !== 'checked_out');
      const departures = live.filter((b) => b.depart === t && b.status === 'checked_in');
      const onSite = live.filter((b) => b.status === 'checked_in');
      const pending = db.bookings.filter((b) => b.status === 'pending').sort((a, b) => a.arrive.localeCompare(b.arrive));
      const overdue = live.filter((b) => b.status === 'confirmed' && b.arrive < t);
      const active = db.sites.filter((x) => x.status === 'active');
      const occ = (day) => {
        const n = live.filter((b) => b.arrive <= day && day < b.depart).length;
        return active.length ? Math.round((n / active.length) * 100) : 0;
      };
      const next14 = Array.from({ length: 14 }, (_, i) => HC.addDays(t, i));
      const row = (b, btn) => `
        <div class="list-item">
          <div><strong>${esc(HC.guestName(g(b)))}</strong> · ${esc(s(b).name)}<br>
            <span class="muted small">${people(b)} guests · ${HC.nights(b.arrive, b.depart)} nights${b.eta ? ` · ETA ${esc(b.eta)}` : ''}${b.onlineCheckIn ? ' · ✅ checked in online' : ''}</span></div>
          <div class="actions" style="margin:0">${btn}<button class="btn small secondary" data-open="${b.id}">View</button></div>
        </div>`;
      app.innerHTML = `
        <div class="spread"><h1>Today · ${HC.pretty(t, { weekday: 'long', day: 'numeric', month: 'long' })}</h1></div>
        <div class="kpis">
          <div class="kpi"><div class="n">${onSite.reduce((n, b) => n + people(b), 0)}</div><div class="l">Guests on site</div></div>
          <div class="kpi ${arrivals.filter((b) => b.status !== 'checked_in').length ? 'attention' : ''}"><div class="n">${arrivals.filter((b) => b.status !== 'checked_in').length}<span class="muted" style="font-size:1rem"> / ${arrivals.length}</span></div><div class="l">Still to arrive today</div></div>
          <div class="kpi"><div class="n">${departures.length}</div><div class="l">Still to leave today</div></div>
          <div class="kpi"><div class="n">${occ(t)}%</div><div class="l">Booked tonight</div></div>
          <div class="kpi ${pending.length ? 'attention' : ''}"><div class="n">${pending.length}</div><div class="l">Waiting for approval</div></div>
        </div>
        ${overdue.length ? `<div class="alert error">${overdue.length} confirmed booking(s) should have arrived already. Check them in or mark as no-show: ${overdue.map((b) => `<a href="#" data-open="${b.id}">${esc(b.ref)}</a>`).join(', ')}</div>` : ''}
        <div class="grid grid-2" style="margin-top:1rem">
          <div class="card"><div class="panel-head"><h2 class="h3">Arrivals</h2><span class="n">${arrivals.length}</span></div>${arrivals.map((b) => row(b, b.status === 'checked_in' ? badge('checked_in') : `<button class="btn small" data-checkin="${b.id}">Check in</button>`)).join('') || '<div class="empty">No arrivals today. Walk-ins can be added with New booking.</div>'}</div>
          <div class="card"><div class="panel-head"><h2 class="h3">Departures</h2><span class="n">${departures.length}</span></div>${departures.map((b) => row(b, `<button class="btn small" data-act="checked_out" data-id="${b.id}">Check out</button>`)).join('') || '<div class="empty">Nobody is due to leave today.</div>'}</div>
          <div class="card"><div class="panel-head"><h2 class="h3">Waiting for approval</h2><span class="n">${pending.length}</span></div>${pending.slice(0, 5).map((b) => row(b, `<button class="btn small" data-act="confirmed" data-id="${b.id}">Approve</button><button class="btn small danger" data-act="cancelled" data-id="${b.id}">Decline</button>`)).join('') || '<div class="empty">Nothing to approve. Online bookings confirm automatically unless approval is switched on in Settings.</div>'}${pending.length > 5 ? `<p class="small"><a href="#bookings" id="allPending">See all ${pending.length} pending →</a></p>` : ''}</div>
          <div class="card"><h2 class="h3">Booked, next 14 nights</h2>
            <div class="bars">${next14.map((d) => `<div class="bar ${[0, 6].includes(HC.parse(d).getDay()) ? 'weekend' : ''}" style="height:${Math.max(2, occ(d))}%" title="${HC.pretty(d)}: ${occ(d)}%"></div>`).join('')}</div>
            <div class="bar-labels" aria-hidden="true">${next14.map((d) => `<span>${HC.parse(d).getDate()}</span>`).join('')}</div>
            <p class="muted small">Share of open sites booked each night. Darker bars are weekends.</p>
          </div>
        </div>`;
      document.getElementById('allPending')?.addEventListener('click', () => { filters.status = 'pending'; });
      bindCommon();
    },

    calendar() {
      const days = 21;
      const range = Array.from({ length: days }, (_, i) => HC.addDays(calStart, i));
      const end = HC.addDays(calStart, days);
      const t = HC.today();
      const rows = db.sites.map((site) => {
        const bs = db.bookings.filter((b) => b.siteId === site.id && HC.HOLDING.includes(b.status) && b.arrive < end && b.depart > calStart);
        let cells = '';
        if (site.status !== 'active') {
          const inWindow = bs.length ? ` · ${bs.length} booking(s) need moving` : '';
          cells = `<td class="closed" colspan="${days}">Closed${site.notes ? `: ${esc(site.notes)}` : ''}${inWindow}</td>`;
          return `<tr><th class="site-col">${esc(site.name)}<br><span class="small">${esc(HC.SITE_TYPES[site.type])} · sleeps ${site.capacity}</span></th>${cells}</tr>`;
        }
        for (let i = 0; i < days;) {
          const d = range[i];
          const b = bs.find((x) => x.arrive <= d && d < x.depart);
          if (b) {
            const span = Math.min(HC.nights(d, b.depart), days - i);
            cells += `<td colspan="${span}"><div class="chip ${b.status}" data-open="${b.id}" ${b.status === 'checked_out' ? '' : `draggable="true" data-drag="${b.id}"`} title="${esc(b.ref)} · ${esc(HC.guestName(g(b)))} · ${HC.pretty(b.arrive)} → ${HC.pretty(b.depart)}">${esc(g(b)?.lastName || '')} · ${people(b)}</div></td>`;
            i += span;
          } else {
            cells += `<td class="free" data-new-site="${esc(site.id)}" data-new-date="${d}" title="New booking: ${esc(site.name)} from ${HC.pretty(d)}"></td>`; i++;
          }
        }
        return `<tr><th class="site-col">${esc(site.name)}<br><span class="small">${esc(HC.SITE_TYPES[site.type])} · sleeps ${site.capacity}</span></th>${cells}</tr>`;
      }).join('');
      app.innerHTML = `
        <div class="spread">
          <h1>Calendar</h1>
          <div class="actions" style="margin:0">
            <button class="btn secondary small" id="prev">← 1 week</button>
            <button class="btn secondary small" id="todayBtn">Today</button>
            <button class="btn secondary small" id="next">1 week →</button>
          </div>
        </div>
        <p class="muted small">Click a booking to open it. Drag it to another site or day to move it (guests already on site can only change site). Click an empty cell to book there.</p>
        <div class="card table-wrap" style="padding:0">
          <table class="tape" style="width:${160 + days * 46}px">
            <colgroup><col class="site">${range.map(() => '<col class="day">').join('')}</colgroup>
            <thead><tr><th class="site-col">Site</th>${range.map((d) => {
              const dow = HC.parse(d).getDay();
              return `<th class="${d === t ? 'today' : ''} ${dow === 0 || dow === 6 ? 'weekend' : ''}">${HC.parse(d).toLocaleDateString(undefined, { weekday: 'narrow' })}<br>${HC.parse(d).getDate()}</th>`;
            }).join('')}</tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
        <div class="legend">
          <span><i style="background:var(--sun)"></i>Pending</span>
          <span><i style="background:var(--info)"></i>Confirmed</span>
          <span><i style="background:var(--forest-2)"></i>Checked in</span>
          <span><i style="background:#9aa39e"></i>Checked out</span>
          <span><i style="background:#eceae6;border:1px solid #c9c6bf"></i>Closed</span>
        </div>`;
      document.getElementById('prev').onclick = () => { calStart = HC.addDays(calStart, -7); route(); };
      document.getElementById('next').onclick = () => { calStart = HC.addDays(calStart, 7); route(); };
      document.getElementById('todayBtn').onclick = () => { calStart = HC.addDays(HC.today(), -2); route(); };
      app.querySelectorAll('[data-new-site]').forEach((td) => td.addEventListener('click', () =>
        bookingForm({ siteId: td.dataset.newSite, arrive: td.dataset.newDate, depart: HC.addDays(td.dataset.newDate, 2) })));
      bindDrag();
      bindCommon();
    },

    bookings() {
      const q = filters.q.toLowerCase();
      const list = db.bookings.filter((b) => {
        if (filters.status === 'active' && !['pending', 'confirmed', 'checked_in'].includes(b.status)) return false;
        if (!['all', 'active'].includes(filters.status) && b.status !== filters.status) return false;
        if (!q) return true;
        const hay = `${b.ref} ${HC.guestName(g(b))} ${g(b)?.email} ${s(b)?.name} ${b.vehicleReg}`.toLowerCase();
        return hay.includes(q);
      }).sort((a, b) => a.arrive.localeCompare(b.arrive));
      app.innerHTML = `
        <div class="spread"><h1>Bookings</h1><button class="btn" id="newB">+ New booking</button></div>
        <div class="card">
          <div class="row">
            <div><label>Search</label><input id="q" placeholder="Reference, name, email, site, plate" value="${esc(filters.q)}"></div>
            <div style="flex:0 0 220px"><label>Status</label><select id="st">
              <option value="active">Upcoming & on site</option><option value="all">All</option>
              ${Object.entries(HC.STATUS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}
            </select></div>
            <div style="flex:0 0 auto"><button class="btn secondary" id="csvB">Export CSV</button></div>
          </div>
        </div>
        <div class="card table-wrap">
          <table>
            <thead><tr><th>Ref</th><th>Guest</th><th>Site</th><th>Arrive</th><th>Nights</th><th>Guests</th><th>Source</th><th>Status</th></tr></thead>
            <tbody>${list.map((b) => `
              <tr class="clickable" data-open="${b.id}">
                <td><strong>${esc(b.ref)}</strong></td><td>${esc(HC.guestName(g(b)))}</td><td>${esc(s(b)?.name)}</td>
                <td>${HC.pretty(b.arrive)}</td><td>${HC.nights(b.arrive, b.depart)}</td><td>${people(b)}</td>
                <td>${esc(b.source)}</td><td>${badge(b.status)}</td>
              </tr>`).join('') || '<tr><td colspan="8" class="empty">No bookings match.</td></tr>'}</tbody>
          </table>
        </div>`;
      document.getElementById('st').value = filters.status;
      document.getElementById('st').onchange = (e) => { filters.status = e.target.value; route(); };
      const qi = document.getElementById('q');
      qi.oninput = (e) => { filters.q = e.target.value; route(); const n = document.getElementById('q'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
      document.getElementById('newB').onclick = () => bookingForm();
      document.getElementById('csvB').onclick = () => {
        HC.download(`bookings-${HC.today()}.csv`, HC.toCSV([
          ['Ref', 'Status', 'Site', 'Arrive', 'Depart', 'Nights', 'Adults', 'Children', 'Pets', 'Guest', 'Email', 'Phone', 'Vehicle', 'Source', 'Requests'],
          ...list.map((b) => [b.ref, HC.STATUS[b.status], s(b)?.name, b.arrive, b.depart, HC.nights(b.arrive, b.depart), b.adults, b.children, b.pets,
            HC.guestName(g(b)), g(b)?.email, g(b)?.phone, b.vehicleReg, b.source, b.requests]),
        ]));
      };
      bindCommon();
    },

    visitors() {
      const q = visitorQ.toLowerCase();
      const stays = (id) => db.bookings.filter((b) => b.guestId === id && !['cancelled', 'no_show'].includes(b.status));
      const list = db.guests.filter((x) => !q || `${HC.guestName(x)} ${x.email} ${x.phone} ${x.vehicleReg} ${x.idNumber} ${x.country}`.toLowerCase().includes(q))
        .sort((a, b) => a.lastName.localeCompare(b.lastName));
      app.innerHTML = `
        <div class="spread"><h1>Visitor register</h1>
          <div class="actions" style="margin:0"><button class="btn secondary" id="csvV">Export register (CSV)</button></div></div>
        <p class="muted small">Everyone who has registered a stay. Records are kept for ${db.settings.retentionMonths} months, and a guest can ask for theirs to be erased.</p>
        <div class="card"><label>Search</label><input id="vq" placeholder="Name, email, phone, plate, ID number" value="${esc(visitorQ)}"></div>
        <div class="card table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Contact</th><th>Country</th><th>ID</th><th>Vehicle</th><th>Stays</th><th>Last stay</th></tr></thead>
            <tbody>${list.map((x) => {
              const st = stays(x.id).sort((a, b) => b.arrive.localeCompare(a.arrive));
              return `<tr class="clickable" data-guest="${x.id}">
                <td><strong>${esc(HC.guestName(x))}</strong>${x.erasedAt ? ' <span class="badge cancelled">Erased</span>' : ''}</td>
                <td>${esc(x.email)}<br><span class="muted small">${esc(x.phone)}</span></td>
                <td>${esc(x.country)}</td>
                <td>${x.idNumber ? `${esc(x.idType)}<br><span class="muted small">•••${esc(x.idNumber.slice(-3))}</span>` : '<span class="muted">Not given</span>'}</td>
                <td>${esc(x.vehicleReg || '')}</td><td>${st.length}</td><td>${st[0] ? HC.pretty(st[0].arrive) : ''}</td>
              </tr>`;
            }).join('') || '<tr><td colspan="7" class="empty">No visitors match.</td></tr>'}</tbody>
          </table>
        </div>`;
      document.getElementById('vq').oninput = (e) => { visitorQ = e.target.value; route(); const n = document.getElementById('vq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
      document.getElementById('csvV').onclick = () => HC.download(`visitor-register-${HC.today()}.csv`, HC.toCSV([
        ['First name', 'Last name', 'Email', 'Phone', 'Address', 'Country', 'ID type', 'ID number', 'Vehicle', 'Marketing consent', 'Stays'],
        ...list.map((x) => [x.firstName, x.lastName, x.email, x.phone, x.address, x.country, x.idType, x.idNumber, x.vehicleReg, x.marketingConsent ? 'yes' : 'no', stays(x.id).length]),
      ]));
      app.querySelectorAll('[data-guest]').forEach((tr) => tr.addEventListener('click', () => guestModal(HC.guest(db, tr.dataset.guest))));
    },

    sites() {
      const t = HC.today();
      app.innerHTML = `
        <div class="spread"><h1>Sites & units</h1><button class="btn" id="addSite">+ Add site</button></div>
        <div class="card table-wrap">
          <table>
            <thead><tr><th>Code</th><th>Name</th><th>Type</th><th>Sleeps</th><th>Rate / night</th><th>Amenities</th><th>Tonight</th><th>Status</th></tr></thead>
            <tbody>${db.sites.map((x) => {
              const tonight = db.bookings.find((b) => b.siteId === x.id && HC.HOLDING.includes(b.status) && b.arrive <= t && t < b.depart);
              return `<tr class="clickable" data-site="${esc(x.id)}">
                <td><strong>${esc(x.id)}</strong></td><td>${esc(x.name)}</td><td>${esc(HC.SITE_TYPES[x.type])}</td><td>${x.capacity}</td>
                <td>${esc(cur())}${x.rate}</td><td>${x.amenities.map((a) => `<span class="tag">${esc(a)}</span>`).join('')}</td>
                <td>${tonight ? esc(HC.guestName(g(tonight))) : '<span class="muted">Free</span>'}</td>
                <td><span class="badge ${x.status}">${x.status === 'active' ? 'Open' : 'Closed'}</span></td>
              </tr>`;
            }).join('')}</tbody>
          </table>
        </div>
        <p class="muted small">Rates are shown to guests as an estimate only. Payment is handled outside this system.</p>`;
      document.getElementById('addSite').onclick = () => siteForm();
      app.querySelectorAll('[data-site]').forEach((tr) => tr.addEventListener('click', () => siteForm(HC.site(db, tr.dataset.site))));
    },

    async billing() {
      app.innerHTML = '<h1>Plan & billing</h1><p class="muted">Loading…</p>';
      let P;
      try { P = await import('./pricing.js'); } catch (e) { app.innerHTML = `<div class="alert error">Could not load pricing module: ${esc(e.message)}</div>`; return; }
      // Billing is on maximum occupancy: every open site counts at its full capacity.
      const open = db.sites.filter((x) => x.status === 'active');
      const groups = {};
      open.forEach((x) => {
        const k = `${x.type}|${x.capacity}`;
        groups[k] = groups[k] || { name: `${HC.SITE_TYPES[x.type]} sleeping ${x.capacity}`, maxPeople: x.capacity, count: 0 };
        groups[k].count++;
      });
      const units = Object.values(groups).sort((a, b) => a.name.localeCompare(b.name));
      const campsite = { units };
      const heads = P.maxOccupancy(campsite);
      const now = new Date();
      const st = P.statement(campsite, now.getFullYear(), now.getMonth() + 1);
      const closed = db.sites.length - open.length;
      app.innerHTML = `
        <h1>Plan & billing</h1>
        <div class="alert info">This is what the campsite pays to use Happy Campers, not guest payments. It's based on how many people the site can hold. Up to ${P.FREE_HEADS} heads is free. Above that, every head is charged at ${P.formatZAR(P.RATE_ZAR)} a month.</div>
        <div class="kpis">
          <div class="kpi"><div class="n">${heads}</div><div class="l">Maximum occupancy (heads)</div></div>
          <div class="kpi"><div class="n">${P.formatZAR(st.fee)}</div><div class="l">Fee for ${now.toLocaleDateString(undefined, { month: 'long' })}</div></div>
          <div class="kpi"><div class="n">${P.formatZAR(P.monthlyFee(P.FREE_HEADS + 1))}</div><div class="l">Fee at ${P.FREE_HEADS + 1} heads, for comparison</div></div>
        </div>
        <div class="card table-wrap" style="margin-top:1rem">
          <h3>Capacity by unit</h3>
          <table>
            <thead><tr><th>Unit</th><th>Count</th><th>Sleeps each</th><th>Heads</th></tr></thead>
            <tbody>${units.map((u) => `<tr><td>${esc(u.name)}</td><td>${u.count}</td><td>${u.maxPeople}</td><td>${u.count * u.maxPeople}</td></tr>`).join('')}
              <tr><td><strong>Total</strong></td><td><strong>${open.length}</strong></td><td></td><td><strong>${heads}</strong></td></tr></tbody>
          </table>
        </div>
        <p class="muted small">${closed ? `${closed} site(s) closed for maintenance are not counted. ` : ''}Change a site's capacity or status under Sites & units and this updates. Statement action this month: ${esc(st.action)}.</p>`;
    },

    settings() {
      const st = db.settings;
      app.innerHTML = `
        <h1>Settings</h1>
        <form class="card" id="setF">
          <div class="row">
            <div class="field"><label>Property name</label><input name="name" value="${esc(st.name)}"></div>
            <div class="field"><label>Tagline</label><input name="tagline" value="${esc(st.tagline)}"></div>
          </div>
          <div class="row">
            <div class="field"><label>Check-in from</label><input type="time" name="checkInTime" value="${esc(st.checkInTime)}"></div>
            <div class="field"><label>Check-out by</label><input type="time" name="checkOutTime" value="${esc(st.checkOutTime)}"></div>
            <div class="field"><label>Max nights per stay</label><input type="number" min="1" name="maxNights" value="${st.maxNights}"></div>
            <div class="field"><label>Keep visitor records (months)</label><input type="number" min="1" name="retentionMonths" value="${st.retentionMonths}"></div>
            <div class="field"><label>Currency symbol</label><input name="currency" value="${esc(cur())}"></div>
          </div>
          <div class="field"><label>House rules shown to guests</label><textarea name="houseRules">${esc(st.houseRules)}</textarea></div>
          <label class="check"><input type="checkbox" name="requireApproval" ${st.requireApproval ? 'checked' : ''}> <span>Online bookings need approval before they're confirmed</span></label>
          <div class="actions"><button class="btn" type="submit">Save settings</button></div>
        </form>
        <div class="card">
          <h3>Demo data</h3>
          <p class="muted small">Everything is stored in this browser only. Reset to put back the sample campsite, or download a JSON backup.</p>
          <div class="actions"><button class="btn secondary" id="backup">Download JSON backup</button><button class="btn danger" id="reset">Reset demo data</button></div>
        </div>`;
      document.getElementById('setF').addEventListener('submit', (e) => {
        e.preventDefault();
        const f = e.target;
        Object.assign(db.settings, {
          name: f.name.value.trim() || 'Happy Campers', tagline: f.tagline.value.trim(),
          checkInTime: f.checkInTime.value, checkOutTime: f.checkOutTime.value,
          maxNights: Math.max(1, +f.maxNights.value || 14), retentionMonths: Math.max(1, +f.retentionMonths.value || 24),
          currency: f.currency.value.trim() || 'R', houseRules: f.houseRules.value.trim(), requireApproval: f.requireApproval.checked,
        });
        commit('Settings saved');
      });
      document.getElementById('backup').onclick = () => HC.download(`happy-campers-${HC.today()}.json`, JSON.stringify(db, null, 2), 'application/json');
      document.getElementById('reset').onclick = (e) => {
        if (!e.target.dataset.armed) { e.target.dataset.armed = '1'; e.target.textContent = 'Click again to wipe and reset'; return; }
        db = HC.reset(); commit('Demo data reset');
      };
    },
  };
  // Billing nav entry is added here so the HTML stays simple.
  document.querySelector('[data-view="settings"]').insertAdjacentHTML('beforebegin', '<a href="#billing" data-view="billing">Plan & billing</a>');

  // ---------- calendar drag to move ----------
  function bindDrag() {
    let dragging = null;
    // Guests already on site can only change pitch, not dates. Others can't be moved into the past.
    const target = (td) => {
      const n = HC.nights(dragging.arrive, dragging.depart);
      if (dragging.status === 'checked_in') return { siteId: td.dataset.newSite, arrive: dragging.arrive, depart: dragging.depart };
      return { siteId: td.dataset.newSite, arrive: td.dataset.newDate, depart: HC.addDays(td.dataset.newDate, n) };
    };
    const canDrop = (td) => {
      if (!dragging || !td?.dataset.newSite) return false;
      const t = target(td);
      const site = HC.site(db, t.siteId);
      if (dragging.status === 'checked_in' ? t.siteId === dragging.siteId : t.arrive < HC.today()) return false;
      return site.capacity >= people(dragging) && HC.isAvailable(db, site.id, t.arrive, t.depart, dragging.id);
    };
    app.querySelectorAll('[data-drag]').forEach((chip) => {
      chip.addEventListener('dragstart', (e) => {
        dragging = db.bookings.find((b) => b.id === chip.dataset.drag);
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', dragging.id);
        chip.classList.add('dragging');
      });
      chip.addEventListener('dragend', () => { chip.classList.remove('dragging'); dragging = null; app.querySelectorAll('.drop-ok,.drop-bad').forEach((x) => x.classList.remove('drop-ok', 'drop-bad')); });
    });
    app.querySelectorAll('td.free').forEach((td) => {
      td.addEventListener('dragover', (e) => {
        const ok = canDrop(td);
        td.classList.toggle('drop-ok', ok); td.classList.toggle('drop-bad', !ok);
        if (ok) e.preventDefault();
      });
      td.addEventListener('dragleave', () => td.classList.remove('drop-ok', 'drop-bad'));
      td.addEventListener('drop', (e) => {
        e.preventDefault();
        if (!canDrop(td)) return;
        const b = dragging;
        const before = { siteId: b.siteId, arrive: b.arrive, depart: b.depart };
        Object.assign(b, target(td));
        HC.log(b, `Moved on calendar: ${before.siteId} ${before.arrive} → ${b.siteId} ${b.arrive}`);
        HC.save(db); route();
        toast(`${b.ref} moved to ${HC.site(db, b.siteId).name}, ${HC.pretty(b.arrive)}`, () => {
          if (!HC.isAvailable(db, before.siteId, before.arrive, before.depart, b.id)) { toast('Can\'t undo: the old slot has been taken.'); return; }
          Object.assign(b, before); HC.log(b, 'Move undone'); commit('Move undone');
        });
      });
    });
  }

  // ---------- fast check-in ----------
  function quickCheckIn(b) {
    const guest = g(b);
    if (b.onlineCheckIn && guest?.idNumber) { act(b, 'checked_in'); return; }
    const m = modal(`
      <h2>Check in ${esc(HC.guestName(guest))}</h2>
      <p class="muted">${esc(s(b).name)} · ${people(b)} guests · leaves ${HC.pretty(b.depart)}</p>
      <form id="qci">
        <div class="row">
          <div class="field"><label for="qIdType">ID seen</label><select id="qIdType" name="idType">${['Passport', 'Driving licence', 'National ID'].map((t) => `<option ${guest?.idType === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
          <div class="field"><label for="qIdNumber">ID number</label><input id="qIdNumber" name="idNumber" value="${esc(guest?.idNumber || '')}" autofocus></div>
        </div>
        <div class="field"><label for="qPlate">Number plate</label><input id="qPlate" name="vehicleReg" value="${esc(b.vehicleReg || '')}"></div>
        ${b.requests ? `<div class="alert info">Request: ${esc(b.requests)}</div>` : ''}
        <div class="actions"><button class="btn" type="submit">Check in</button><button class="btn secondary" type="button" id="qciSkip">Check in without ID</button></div>
      </form>`);
    m.querySelector('#qIdNumber').focus();
    const finish = (withId) => {
      const f = m.querySelector('#qci');
      if (withId && guest) Object.assign(guest, { idType: f.idType.value, idNumber: f.idNumber.value.trim() || guest.idNumber });
      b.vehicleReg = f.vehicleReg.value.trim();
      closeModal(); act(b, 'checked_in');
    };
    m.querySelector('#qci').addEventListener('submit', (e) => { e.preventDefault(); finish(true); });
    m.querySelector('#qciSkip').addEventListener('click', () => finish(false));
  }

  // ---------- quick find ----------
  (() => {
    const input = document.getElementById('qf');
    const box = document.getElementById('qfResults');
    let items = [], on = 0;
    const draw = () => {
      const q = input.value.trim().toLowerCase();
      if (!q) { box.classList.add('hidden'); return; }
      const norm = (x) => String(x || '').toLowerCase().replace(/\s+/g, '');
      const qn = q.replace(/\s+/g, '');
      const bookings = db.bookings.filter((b) => {
        const gg = g(b);
        return norm(b.ref).includes(qn) || HC.guestName(gg).toLowerCase().includes(q) || norm(b.vehicleReg).includes(qn) || (gg?.email || '').includes(q) || norm(gg?.phone).includes(qn);
      }).sort((a, b) => Math.abs(HC.nights(HC.today(), a.arrive)) - Math.abs(HC.nights(HC.today(), b.arrive))).slice(0, 6);
      const guests = db.guests.filter((x) => HC.guestName(x).toLowerCase().includes(q) || (x.email || '').includes(q) || norm(x.vehicleReg).includes(qn)).slice(0, 4);
      items = [...bookings.map((b) => ({ kind: 'b', b })), ...guests.map((x) => ({ kind: 'g', x }))];
      on = 0;
      box.innerHTML = items.length ? `
        ${bookings.length ? '<div class="grp">Bookings</div>' : ''}
        ${bookings.map((b, i) => `<button type="button" data-i="${i}" class="${i === 0 ? 'on' : ''}"><span><strong>${esc(b.ref)}</strong> ${esc(HC.guestName(g(b)))} · ${esc(s(b)?.name)}</span><span>${badge(b.status)} <span class="muted small">${HC.pretty(b.arrive)}</span></span></button>`).join('')}
        ${guests.length ? '<div class="grp">Visitors</div>' : ''}
        ${guests.map((x, j) => `<button type="button" data-i="${bookings.length + j}"><span>${esc(HC.guestName(x))}</span><span class="muted small">${esc(x.email)}</span></button>`).join('')}`
        : '<div class="none">No booking, visitor or plate matches.</div>';
      box.classList.remove('hidden');
      box.querySelectorAll('[data-i]').forEach((btn) => btn.addEventListener('mousedown', (e) => { e.preventDefault(); openItem(+btn.dataset.i); }));
    };
    const openItem = (i) => {
      const it = items[i]; if (!it) return;
      box.classList.add('hidden'); input.value = ''; input.blur();
      it.kind === 'b' ? bookingModal(it.b) : guestModal(it.x);
    };
    input.addEventListener('input', draw);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); if (!items.length) return;
        on = (on + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length;
        box.querySelectorAll('[data-i]').forEach((btn) => btn.classList.toggle('on', +btn.dataset.i === on));
      } else if (e.key === 'Enter') { e.preventDefault(); openItem(on); }
      else if (e.key === 'Escape') { input.value = ''; box.classList.add('hidden'); input.blur(); }
    });
    input.addEventListener('blur', () => setTimeout(() => box.classList.add('hidden'), 100));
    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) { e.preventDefault(); input.focus(); }
    });
  })();

  // ---------- shared bindings ----------
  function bindCommon() {
    app.querySelectorAll('[data-open]').forEach((el) => el.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      bookingModal(db.bookings.find((b) => b.id === el.dataset.open));
    }));
    app.querySelectorAll('[data-checkin]').forEach((el) => el.addEventListener('click', () => quickCheckIn(db.bookings.find((x) => x.id === el.dataset.checkin))));
    app.querySelectorAll('[data-act]').forEach((el) => el.addEventListener('click', () => {
      const b = db.bookings.find((x) => x.id === el.dataset.id);
      act(b, el.dataset.act);
    }));
  }

  function act(b, status) {
    if (status === 'confirmed' && b.status === 'pending' && !HC.isAvailable(db, b.siteId, b.arrive, b.depart, b.id)) {
      toast('That site is no longer free for those dates. Move the booking first.'); return;
    }
    HC.setStatus(db, b, status, 'by manager');
    if (status === 'checked_in') b.checkedInAt = new Date().toISOString();
    if (status === 'checked_out') b.checkedOutAt = new Date().toISOString();
    commit(`${b.ref}: ${HC.STATUS[status]}`);
  }

  // ---------- booking detail ----------
  function bookingModal(b) {
    if (!b) return;
    const guest = g(b), site = s(b);
    const next = {
      pending: [['confirmed', 'Approve', ''], ['cancelled', 'Decline', 'danger']],
      confirmed: [['checked_in', 'Check in', ''], ['no_show', 'Mark no-show', 'warn'], ['cancelled', 'Cancel', 'danger']],
      checked_in: [['checked_out', 'Check out', '']],
      checked_out: [], cancelled: [['confirmed', 'Reinstate', 'secondary']], no_show: [['confirmed', 'Reinstate', 'secondary']],
    }[b.status];
    const m = modal(`
      <div class="spread"><h2 style="margin:0">${esc(b.ref)}</h2>${badge(b.status)}</div>
      <dl class="kv" style="margin-top:1rem">
        <dt>Guest</dt><dd><a href="#" id="toGuest">${esc(HC.guestName(guest))}</a> · ${esc(guest?.email)} · ${esc(guest?.phone)}</dd>
        <dt>Site</dt><dd>${esc(site.name)} (${esc(HC.SITE_TYPES[site.type])}, sleeps ${site.capacity})</dd>
        <dt>Stay</dt><dd>${HC.pretty(b.arrive)} → ${HC.pretty(b.depart)} · ${HC.nights(b.arrive, b.depart)} nights</dd>
        <dt>Party</dt><dd>${b.adults} adults, ${b.children} children${b.pets ? `, ${b.pets} pet(s)` : ''}${b.party.length ? `<br><span class="muted small">${b.party.map((p) => `${esc(p.name)}${p.age ? ` (${esc(p.age)})` : ''}`).join(', ')}</span>` : ''}</dd>
        <dt>Vehicle</dt><dd>${esc(b.vehicleReg || 'None')}</dd>
        <dt>ETA</dt><dd>${esc(b.eta || 'Not given')}${b.onlineCheckIn ? ' · ✅ checked in online' : ''}</dd>
        <dt>Requests</dt><dd>${esc(b.requests || 'None')}</dd>
        <dt>Source</dt><dd>${esc(b.source)} · booked ${new Date(b.createdAt).toLocaleDateString()}</dd>
        <dt>Est. value</dt><dd>${esc(cur())}${site.rate * HC.nights(b.arrive, b.depart)} <span class="muted small">(settled outside the system)</span></dd>
      </dl>
      <div class="actions">${next.map(([st, label, cls]) => `<button class="btn ${cls}" data-to="${st}">${label}</button>`).join('')}
        ${['pending', 'confirmed', 'checked_in'].includes(b.status) ? '<button class="btn secondary" id="edit">Edit / move</button>' : ''}</div>
      <div class="field" style="margin-top:1rem"><label>Staff notes</label><textarea id="notes">${esc(b.notes)}</textarea>
        <button class="btn small secondary" id="saveNotes" style="margin-top:.4rem">Save notes</button></div>
      <h3>History</h3>
      <ul class="history">${b.history.map((h) => `<li>${new Date(h.at).toLocaleString()} · ${esc(h.what)}</li>`).join('')}</ul>`);
    m.querySelectorAll('[data-to]').forEach((btn) => btn.addEventListener('click', () => {
      if (btn.dataset.to === 'confirmed' && b.status !== 'pending' && !HC.isAvailable(db, b.siteId, b.arrive, b.depart, b.id)) {
        toast('That site has been rebooked for those dates. Edit the booking to move it.'); return;
      }
      if (btn.dataset.to === 'checked_in') { quickCheckIn(b); return; }
      act(b, btn.dataset.to); bookingModal(b);
    }));
    m.querySelector('#edit')?.addEventListener('click', () => bookingForm(b));
    m.querySelector('#saveNotes').addEventListener('click', () => { b.notes = m.querySelector('#notes').value; HC.log(b, 'Notes updated'); commit('Notes saved'); bookingModal(b); });
    m.querySelector('#toGuest').addEventListener('click', (e) => { e.preventDefault(); guestModal(guest); });
  }

  // ---------- new / edit booking ----------
  function bookingForm(existing = {}) {
    const isEdit = !!existing.id;
    const d = { arrive: HC.today(), depart: HC.addDays(HC.today(), 1), adults: 2, children: 0, pets: 0, source: 'phone', ...existing };
    const guest = isEdit ? g(existing) : null;
    const m = modal(`
      <h2>${isEdit ? `Edit ${esc(d.ref)}` : 'New booking'}</h2>
      <form id="bf">
        <div class="row">
          <div class="field"><label>Arrive</label><input type="date" name="arrive" required value="${d.arrive}"></div>
          <div class="field"><label>Depart</label><input type="date" name="depart" required value="${d.depart}"></div>
          <div class="field"><label>Adults</label><input type="number" name="adults" min="1" value="${d.adults}"></div>
          <div class="field"><label>Children</label><input type="number" name="children" min="0" value="${d.children}"></div>
          <div class="field"><label>Pets</label><input type="number" name="pets" min="0" value="${d.pets}"></div>
        </div>
        <div class="field"><label>Site</label><select name="siteId" id="siteSel"></select><div class="muted small" id="siteHint"></div></div>
        ${isEdit ? `<p class="muted small">Guest: <strong>${esc(HC.guestName(guest))}</strong></p>` : `
        <fieldset><legend>Guest</legend>
          <div class="field"><label>Existing visitor</label><select name="guestId"><option value="">New visitor…</option>
            ${[...db.guests].filter((x) => !x.erasedAt).sort((a, b) => a.lastName.localeCompare(b.lastName)).map((x) => `<option value="${x.id}">${esc(HC.guestName(x))} · ${esc(x.email)}</option>`).join('')}</select></div>
          <div id="newGuest">
            <div class="row">
              <div class="field"><label>First name</label><input name="firstName"></div>
              <div class="field"><label>Last name</label><input name="lastName"></div>
            </div>
            <div class="row">
              <div class="field"><label>Email</label><input name="email" type="email"></div>
              <div class="field"><label>Phone</label><input name="phone"></div>
              <div class="field"><label>Country</label><input name="country" value="South Africa"></div>
            </div>
          </div>
        </fieldset>
        <div class="row">
          <div class="field"><label>Source</label><select name="source"><option value="phone">Phone</option><option value="walk-in">Walk-in</option><option value="email">Email</option><option value="online">Online</option></select></div>
          <div class="field"><label>Vehicle registration</label><input name="vehicleReg"></div>
        </div>`}
        <div class="field"><label>Requests</label><input name="requests" value="${esc(d.requests || '')}"></div>
        <div id="bfErr"></div>
        <div class="actions"><button class="btn" type="submit">${isEdit ? 'Save changes' : 'Create booking'}</button></div>
      </form>`);
    const f = m.querySelector('#bf');
    const fillSites = () => {
      const want = f.siteId.value || d.siteId;
      const n = (+f.adults.value || 0) + (+f.children.value || 0);
      const valid = f.depart.value > f.arrive.value;
      f.siteId.innerHTML = db.sites.map((x) => {
        const free = valid && HC.isAvailable(db, x.id, f.arrive.value, f.depart.value, existing.id);
        const fits = x.capacity >= n;
        return `<option value="${esc(x.id)}" ${free && fits ? '' : 'disabled'}>${esc(x.name)} · ${esc(HC.SITE_TYPES[x.type])} · sleeps ${x.capacity}${x.status !== 'active' ? ' (closed)' : !free ? ' (booked)' : !fits ? ' (too small)' : ''}</option>`;
      }).join('');
      const opt = [...f.siteId.options].find((o) => o.value === want && !o.disabled) || [...f.siteId.options].find((o) => !o.disabled);
      if (opt) f.siteId.value = opt.value;
      m.querySelector('#siteHint').textContent = opt ? '' : 'No site is free for these dates and party size.';
    };
    ['arrive', 'depart', 'adults', 'children'].forEach((k) => f[k].addEventListener('change', fillSites));
    fillSites();
    if (f.source) f.source.value = d.source;
    if (f.guestId) f.guestId.addEventListener('change', () => m.querySelector('#newGuest').classList.toggle('hidden', !!f.guestId.value));
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const err = (msg) => { m.querySelector('#bfErr').innerHTML = `<div class="alert error">${esc(msg)}</div>`; };
      const data = {
        siteId: f.siteId.value, arrive: f.arrive.value, depart: f.depart.value,
        adults: Math.max(1, +f.adults.value || 1), children: Math.max(0, +f.children.value || 0), pets: Math.max(0, +f.pets.value || 0),
        requests: f.requests.value.trim(),
      };
      if (!data.siteId) return err('Choose a free site.');
      try {
        if (isEdit) {
          const v = HC.validateStay(db, data.arrive, data.depart);
          if (v) return err(v);
          if (!HC.isAvailable(db, data.siteId, data.arrive, data.depart, existing.id)) return err('That site is not free for those dates.');
          const changes = [];
          if (data.siteId !== existing.siteId) changes.push(`site ${existing.siteId} → ${data.siteId}`);
          if (data.arrive !== existing.arrive || data.depart !== existing.depart) changes.push(`dates ${existing.arrive}–${existing.depart} → ${data.arrive}–${data.depart}`);
          Object.assign(existing, data);
          HC.log(existing, `Edited by manager${changes.length ? `: ${changes.join(', ')}` : ''}`);
          commit('Booking updated'); bookingModal(existing);
        } else {
          let guestId = f.guestId.value;
          if (!guestId) {
            if (!f.firstName.value.trim() || !f.lastName.value.trim()) return err('Enter the guest name or pick an existing visitor.');
            const email = f.email.value.trim() || `${HC.uid('walkin')}@no-email.invalid`;
            guestId = HC.upsertGuest(db, {
              firstName: f.firstName.value.trim(), lastName: f.lastName.value.trim(), email,
              phone: f.phone.value.trim(), country: f.country.value.trim(), vehicleReg: f.vehicleReg.value.trim(),
            }).id;
          }
          const b = HC.createBooking(db, { ...data, guestId, source: f.source.value, vehicleReg: f.vehicleReg.value.trim() || HC.guest(db, guestId).vehicleReg || '' }, { by: 'manager' });
          commit(`Booked ${b.ref}`); bookingModal(b);
        }
      } catch (ex) { err(ex.message); }
    });
  }

  // ---------- visitor record ----------
  function guestModal(x) {
    if (!x) return;
    const st = db.bookings.filter((b) => b.guestId === x.id).sort((a, b) => b.arrive.localeCompare(a.arrive));
    const fields = [['firstName', 'First name'], ['lastName', 'Last name'], ['email', 'Email'], ['phone', 'Phone'], ['address', 'Address'],
      ['country', 'Country'], ['idType', 'ID type'], ['idNumber', 'ID number'], ['vehicleReg', 'Vehicle']];
    const m = modal(`
      <h2>${esc(HC.guestName(x))}</h2>
      ${x.erasedAt ? `<div class="alert info">Personal data erased ${new Date(x.erasedAt).toLocaleDateString()}. Stay counts are kept for reporting.</div>` : ''}
      <form id="gf">
        <div class="grid grid-2">${fields.map(([k, l]) => `<div class="field"><label>${l}</label><input name="${k}" value="${esc(x[k] || '')}"></div>`).join('')}</div>
        <label class="check"><input type="checkbox" name="marketingConsent" ${x.marketingConsent ? 'checked' : ''}> <span>Agreed to marketing</span></label>
        <div class="field"><label>Staff notes</label><textarea name="notes">${esc(x.notes || '')}</textarea></div>
        <div class="actions"><button class="btn" type="submit">Save</button>
          ${x.erasedAt ? '' : '<button class="btn danger" type="button" id="erase">Erase personal data</button>'}</div>
      </form>
      <h3 style="margin-top:1.2rem">Stays</h3>
      ${st.map((b) => `<div class="list-item"><span><a href="#" data-b="${b.id}">${esc(b.ref)}</a> · ${esc(s(b)?.name)} · ${HC.pretty(b.arrive)} → ${HC.pretty(b.depart)}</span>${badge(b.status)}</div>`).join('') || '<div class="empty">No stays.</div>'}`);
    m.querySelector('#gf').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = e.target;
      fields.forEach(([k]) => { x[k] = f[k].value.trim(); });
      x.email = x.email.toLowerCase();
      x.marketingConsent = f.marketingConsent.checked; x.notes = f.notes.value;
      commit('Visitor saved'); guestModal(x);
    });
    m.querySelector('#erase')?.addEventListener('click', (e) => {
      if (!e.target.dataset.armed) { e.target.dataset.armed = '1'; e.target.textContent = 'Click again to erase. This cannot be undone'; return; }
      HC.anonymiseGuest(db, x); commit('Personal data erased'); guestModal(x);
    });
    m.querySelectorAll('[data-b]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); bookingModal(db.bookings.find((b) => b.id === a.dataset.b)); }));
  }

  // ---------- sites ----------
  function siteForm(x) {
    const isEdit = !!x;
    x = x || { id: '', name: '', type: 'tent', capacity: 4, rate: 200, amenities: [], status: 'active', notes: '' };
    const m = modal(`
      <h2>${isEdit ? `Edit ${esc(x.name)}` : 'Add site'}</h2>
      <form id="sf">
        <div class="row">
          <div class="field"><label>Code</label><input name="id" required value="${esc(x.id)}" ${isEdit ? 'readonly' : ''} placeholder="e.g. T6"></div>
          <div class="field"><label>Name</label><input name="name" required value="${esc(x.name)}"></div>
          <div class="field"><label>Type</label><select name="type">${Object.entries(HC.SITE_TYPES).map(([k, v]) => `<option value="${k}" ${x.type === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        </div>
        <div class="row">
          <div class="field"><label>Sleeps</label><input type="number" name="capacity" min="1" value="${x.capacity}"></div>
          <div class="field"><label>Rate per night (${esc(cur())})</label><input type="number" name="rate" min="0" value="${x.rate}"></div>
          <div class="field"><label>Status</label><select name="status"><option value="active">Open</option><option value="maintenance" ${x.status === 'maintenance' ? 'selected' : ''}>Closed for maintenance</option></select></div>
        </div>
        <div class="field"><label>Amenities (comma separated)</label><input name="amenities" value="${esc(x.amenities.join(', '))}"></div>
        <div class="field"><label>Notes</label><input name="notes" value="${esc(x.notes)}"></div>
        <div id="sfErr"></div>
        <div class="actions"><button class="btn" type="submit">Save</button></div>
      </form>`);
    m.querySelector('#sf').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = e.target;
      const id = f.id.value.trim().toUpperCase();
      if (!isEdit && db.sites.some((y) => y.id === id)) { m.querySelector('#sfErr').innerHTML = '<div class="alert error">That code is already used.</div>'; return; }
      const upcoming = db.bookings.filter((b) => b.siteId === id && ['pending', 'confirmed'].includes(b.status) && b.depart > HC.today());
      Object.assign(x, {
        id, name: f.name.value.trim(), type: f.type.value, capacity: Math.max(1, +f.capacity.value || 1), rate: Math.max(0, +f.rate.value || 0),
        status: f.status.value, notes: f.notes.value.trim(), amenities: f.amenities.value.split(',').map((a) => a.trim()).filter(Boolean),
      });
      if (!isEdit) db.sites.push(x);
      closeModal();
      commit(x.status === 'maintenance' && upcoming.length ? `Saved. ${upcoming.length} upcoming booking(s) on this site need moving.` : 'Site saved');
    });
  }

  // ---------- router ----------
  function route() {
    const view = (location.hash || '#dashboard').slice(1);
    const fn = views[view] || views.dashboard;
    document.querySelectorAll('[data-view]').forEach((a) => a.classList.toggle('active', a.dataset.view === (views[view] ? view : 'dashboard')));
    refreshChrome();
    fn();
  }
  document.getElementById('newBookingTop').addEventListener('click', () => bookingForm());
  window.addEventListener('hashchange', () => { closeModal(); route(); });
  route();
})();
