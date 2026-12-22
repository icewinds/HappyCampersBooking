/* Campsite manager console. */
(() => {
  const app = document.getElementById('app');
  const { esc } = HC;
  let db = HC.load();
  let calStart = HC.addDays(HC.today(), -1);
  let calDays = window.innerWidth < 640 ? 7 : 14; // phones start on a week view
  let dashOffset = 0;
  const filters = { status: 'active', q: '', range: 'all', sort: 'arrive', dir: 1 };
  let visitorQ = '';

  window.addEventListener('storage', (e) => { if (e.key === HC.KEY) { db = HC.load(); route(); } });

  const cur = () => db.settings.currency ?? 'R';
  // One line per car in a booking, each with its own check-in button.
  const carRows = (b) => b.vehicles.map((v) => `
    <div class="car-line ${v.arrivedAt ? 'in' : ''}">
      <span><strong>${esc(HC.carName(v))}</strong>${v.driver && v.reg ? ` <span class="muted">${esc(v.driver)}</span>` : ''}</span>
      ${v.arrivedAt ? `<span class="small car-in">Arrived ${HC.fmt(new Date(v.arrivedAt)) === b.arrive ? '' : `${HC.pretty(HC.fmt(new Date(v.arrivedAt)))} `}${clock(v.arrivedAt)}</span>` : `<span class="muted small">${b.status === 'checked_out' ? 'Never checked in' : 'Not here yet'}</span>`}
      ${!['confirmed', 'checked_in'].includes(b.status) ? '' : v.arrivedAt
        ? `<button class="btn small secondary" data-caract="undo" data-b="${b.id}" data-car="${esc(v.id)}" aria-label="Undo check-in for ${esc(HC.carName(v))}">Undo</button>`
        : `<button class="btn small" data-caract="in" data-b="${b.id}" data-car="${esc(v.id)}" aria-label="Check in ${esc(HC.carName(v))}">Check in car</button>`}
    </div>`).join('');
  const badge = (st) => `<span class="badge ${st}">${HC.STATUS[st]}</span>`;
  const g = (b) => HC.guest(db, b.guestId);
  const s = (b) => HC.site(db, b.siteId);
  const people = (b) => b.adults + b.children;
  const carsLeft = (b) => (b.status === 'checked_in' ? b.vehicles.length - HC.carsIn(b) : 0);
  const clock = (iso) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const money = (n) => HC_EXTRAS.money(db, n);
  const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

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
  HC_ART.mobileNav();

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
      const day = HC.addDays(t, dashOffset);
      const isToday = dashOffset === 0;
      const live = db.bookings.filter((b) => HC.HOLDING.includes(b.status));
      const arrivals = live.filter((b) => b.arrive === day && (isToday ? b.status !== 'checked_out' : true));
      const departures = live.filter((b) => b.depart === day && (isToday ? b.status === 'checked_in' : b.status !== 'checked_out'));
      const onSite = live.filter((b) => b.status === 'checked_in');
      const pending = db.bookings.filter((b) => b.status === 'pending').sort((a, b) => a.arrive.localeCompare(b.arrive));
      const overdue = live.filter((b) => b.status === 'confirmed' && b.arrive < t);
      const active = db.sites.filter((x) => x.status === 'active');
      const occ = (d) => {
        const n = live.filter((b) => b.arrive <= d && d < b.depart).length;
        return active.length ? Math.round((n / active.length) * 100) : 0;
      };
      const next14 = Array.from({ length: 14 }, (_, i) => HC.addDays(t, i));
      const dates = (b) => `${HC.pretty(b.arrive, { weekday: 'short', day: 'numeric', month: 'short' })} to ${HC.pretty(b.depart, { weekday: 'short', day: 'numeric', month: 'short' })}`;
      const ready = (b) => b.onlineCheckIn && g(b)?.idNumber;
      const row = (b, btn, { showDates = false, cars = false } = {}) => `
        <div class="list-item">
          <div><strong>${esc(HC.guestName(g(b)))}</strong> · ${esc(s(b).name)}${ready(b) && b.status === 'confirmed' ? ' <span class="badge checked_in">Ready</span>' : ''}<br>
            <span class="muted small">${showDates ? `${dates(b)} · ` : ''}${plural(people(b), 'guest')} · ${plural(HC.nights(b.arrive, b.depart), 'night')}${b.eta ? ` · ETA ${esc(b.eta)}` : ''}${b.requests ? ' · has a request' : ''}${b.extras.length ? ` · ${esc(HC_EXTRAS.list(b))}` : ''}</span></div>
          <div class="actions">${btn}<button class="btn small secondary" data-open="${b.id}">View</button></div>
          ${cars && b.vehicles.length > 1 ? `<div class="car-lines">${carRows(b)}</div>` : ''}
        </div>`;
      const dayName = dashOffset === 0 ? 'Today' : dashOffset === 1 ? 'Tomorrow' : dashOffset === -1 ? 'Yesterday' : HC.pretty(day, { weekday: 'long' });
      const arrivalBtn = (b) => {
        if (b.status === 'checked_in') return carsLeft(b) ? `<span class="badge pending">${HC.carsIn(b)} of ${b.vehicles.length} cars in</span>` : badge('checked_in');
        if (!isToday) return b.status === 'pending' ? badge('pending') : '';
        if (b.vehicles.length > 1) return `<button class="btn small secondary" data-checkin="${b.id}">Check in all</button>`;
        return ready(b) ? `<button class="btn small" data-checkin="${b.id}">Confirm arrival</button>` : `<button class="btn small" data-checkin="${b.id}">Check in</button>`;
      };
      const carsDue = arrivals.reduce((n, b) => n + b.vehicles.length, 0);
      const carsHere = arrivals.reduce((n, b) => n + HC.carsIn(b), 0);
      // Whole-stay extras need setting up on arrival day; daily hires are needed on each hire day.
      const needed = HC.extrasOn(db, day).filter(({ booking, line }) => line.unit === 'day' || booking.arrive === day)
        .sort((a, b) => a.line.name.localeCompare(b.line.name) || s(a.booking).name.localeCompare(s(b.booking).name));
      const inHouse = onSite.slice().sort((a, b) => s(a).name.localeCompare(s(b).name));
      const week = Array.from({ length: 7 }, (_, i) => HC.addDays(t, i + 1)).map((d) => [d, live.filter((b) => b.arrive === d).length]);
      app.innerHTML = `
        <div class="spread">
          <h1>${dayName} · ${HC.pretty(day, { weekday: 'long', day: 'numeric', month: 'long' })}</h1>
          <div class="seg" role="group" aria-label="Choose day">
            <button data-day="-1" aria-pressed="${dashOffset === -1}">Yesterday</button>
            <button data-day="0" aria-pressed="${dashOffset === 0}">Today</button>
            <button data-day="1" aria-pressed="${dashOffset === 1}">Tomorrow</button>
          </div>
        </div>
        <div class="kpis">
          <div class="kpi"><div class="n">${onSite.reduce((n, b) => n + people(b), 0)}</div><div class="l">Guests on site now</div></div>
          <div class="kpi ${isToday && arrivals.filter((b) => b.status !== 'checked_in').length ? 'attention' : ''}"><div class="n">${arrivals.filter((b) => b.status !== 'checked_in').length}<span class="muted" style="font-size:1rem"> / ${arrivals.length}</span></div><div class="l">${isToday ? 'Still to arrive today' : `Arriving ${dayName.toLowerCase()}`}</div></div>
          <div class="kpi"><div class="n">${departures.length}</div><div class="l">${isToday ? 'Still to leave today' : `Leaving ${dayName.toLowerCase()}`}</div></div>
          <div class="kpi"><div class="n">${occ(day)}%</div><div class="l">Booked ${isToday ? 'tonight' : `${dayName.toLowerCase()} night`}</div></div>
          <div class="kpi ${pending.length ? 'attention' : ''}"><div class="n">${pending.length}</div><div class="l">Waiting for approval</div></div>
        </div>
        ${overdue.length ? `<div class="alert error">${overdue.length} confirmed booking(s) should have arrived already. Check them in or mark as no-show: ${overdue.map((b) => `<a href="#" data-open="${b.id}">${esc(b.ref)}</a>`).join(', ')}</div>` : ''}
        <div class="grid grid-2" style="margin-top:var(--s4)">
          <div class="card"><div class="panel-head"><h2 class="h3">Arrivals</h2><span class="n">${isToday && carsDue ? `<span class="small">${carsHere} of ${plural(carsDue, 'car')} in</span> · ` : ''}${arrivals.length}</span></div>${arrivals.map((b) => row(b, arrivalBtn(b), { cars: isToday })).join('') || `<div class="empty">No arrivals ${dayName.toLowerCase()}. Walk-ins can be added with New booking.</div>`}</div>
          <div class="card"><div class="panel-head"><h2 class="h3">Departures</h2><span class="n">${departures.length}</span></div>${departures.map((b) => row(b, isToday ? `<button class="btn small" data-act="checked_out" data-id="${b.id}">Check out</button>` : '')).join('') || `<div class="empty">Nobody is due to leave ${dayName.toLowerCase()}.</div>`}</div>
          ${db.extras.length ? `<div class="card"><div class="panel-head"><h2 class="h3">Extras to get ready</h2><span class="n">${needed.length}</span></div>
            ${needed.map(({ booking, line }) => `<div class="list-item compact"><span><strong>${line.qty} × ${esc(line.name)}</strong> · ${esc(s(booking).name)} · ${esc(HC.guestName(g(booking)))}${booking.status === 'pending' ? ` ${badge('pending')}` : ''}</span><button class="btn small secondary" data-open="${booking.id}">View</button></div>`).join('') || `<div class="empty">No extras to set up or hand out ${dayName.toLowerCase()}.</div>`}</div>` : ''}
          <div class="card"><div class="panel-head"><h2 class="h3">Waiting for approval</h2><span class="n">${pending.length}</span></div>${pending.slice(0, 5).map((b) => row(b, `<button class="btn small" data-act="confirmed" data-id="${b.id}">Approve</button><button class="btn small danger" data-act="cancelled" data-id="${b.id}">Decline</button>`, { showDates: true })).join('') || '<div class="empty">Nothing to approve. Online bookings confirm automatically unless approval is switched on in Settings.</div>'}${pending.length > 5 ? `<p class="small"><a href="#bookings" id="allPending">See all ${pending.length} pending</a></p>` : ''}</div>
          <div class="card"><div class="panel-head"><h2 class="h3">On site now</h2><span class="n">${inHouse.length}</span></div>
            ${inHouse.map((b) => `<div class="list-item compact"><span><strong>${esc(s(b).name)}</strong> · ${esc(HC.guestName(g(b)))}</span>${carsLeft(b) ? `<button class="btn small secondary nowrap" data-open="${b.id}">${plural(carsLeft(b), 'car')} to come</button>` : ''}<span class="muted small nowrap">leaves ${b.depart === HC.today() ? 'today' : HC.pretty(b.depart, { weekday: 'short' }) + ' ' + HC.parse(b.depart).getDate()}</span></div>`).join('') || '<div class="empty">Nobody is checked in.</div>'}
          </div>
          <div class="card"><h2 class="h3">Booked, next 14 nights</h2>
            <div class="bars">${next14.map((d) => `<div class="bar" style="height:${Math.max(2, occ(d))}%" title="${HC.pretty(d)}: ${occ(d)}%"><b>${occ(d)}</b></div>`).join('')}</div>
            <div class="bar-labels" aria-hidden="true">${next14.map((d) => { const dow = HC.parse(d).getDay(); return `<span class="${dow === 0 || dow === 6 ? 'we' : ''}">${HC.parse(d).toLocaleDateString(undefined, { weekday: 'narrow' })}<br>${HC.parse(d).getDate()}</span>`; }).join('')}</div>
            <p class="muted small">Percent of open sites booked each night. Weekend days are underlined.</p>
          </div>
          <div class="card"><h2 class="h3">Arrivals, next 7 days</h2>
            ${week.map(([d, n]) => `<div class="list-item compact"><span>${HC.pretty(d, { weekday: 'long', day: 'numeric', month: 'short' })}</span><span class="week-bar"><i style="width:${Math.min(100, n * 20)}%"></i></span><strong>${n}</strong></div>`).join('')}
          </div>
        </div>`;
      app.querySelectorAll('[data-day]').forEach((b) => b.addEventListener('click', () => { dashOffset = +b.dataset.day; route(); }));
      document.getElementById('allPending')?.addEventListener('click', () => { filters.status = 'pending'; filters.range = 'all'; });
      bindCommon();
    },

    calendar() {
      const days = calDays;
      const range = Array.from({ length: days }, (_, i) => HC.addDays(calStart, i));
      const end = HC.addDays(calStart, days);
      const t = HC.today();
      const avail = Math.max(600, app.clientWidth - 2 * 24 - 4);
      const colW = Math.max(34, Math.min(72, Math.floor((avail - 170) / days)));
      const initials = (b) => { const gg = g(b); return `${(gg?.firstName || '?')[0]}${(gg?.lastName || '')[0] || ''}`.toUpperCase(); };
      const tdCls = (d) => `${d === t ? 'today' : ''} ${[0, 6].includes(HC.parse(d).getDay()) ? 'weekend' : ''}`;
      const rows = db.sites.map((site) => {
        const bs = db.bookings.filter((b) => b.siteId === site.id && HC.HOLDING.includes(b.status) && b.arrive < end && b.depart > calStart);
        const head = `<th class="site-col" scope="row">${esc(site.name)}<br><span class="small">${esc(HC.SITE_TYPES[site.type])} · sleeps ${site.capacity}</span></th>`;
        if (site.status !== 'active') {
          const inWindow = bs.length ? ` · ${bs.length} booking(s) need moving` : '';
          return `<tr>${head}<td class="closed" colspan="${days}">Closed${site.notes ? `: ${esc(site.notes)}` : ''}${inWindow}</td></tr>`;
        }
        let cells = '';
        for (let i = 0; i < days;) {
          const d = range[i];
          const b = bs.find((x) => x.arrive <= d && d < x.depart);
          if (b) {
            const span = Math.min(HC.nights(d, b.depart), days - i);
            const short = span * colW < 90;
            const label = short ? initials(b) : `${esc(g(b)?.lastName || '')} · ${people(b)}`;
            const cont = b.arrive < calStart ? ' cont' : '';
            cells += `<td colspan="${span}" class="${range.slice(i, i + span).includes(t) ? 'has-today' : ''}"><div class="chip ${b.status}${cont}" data-open="${b.id}" ${b.status === 'checked_out' ? '' : `draggable="true" data-drag="${b.id}"`} title="${esc(b.ref)} · ${esc(HC.guestName(g(b)))} · ${people(b)} guests · ${HC.pretty(b.arrive)} to ${HC.pretty(b.depart)}">${label}</div></td>`;
            i += span;
          } else {
            cells += `<td class="free ${tdCls(d)}" data-new-site="${esc(site.id)}" data-new-date="${d}" title="New booking: ${esc(site.name)} from ${HC.pretty(d)}"></td>`; i++;
          }
        }
        return `<tr>${head}${cells}</tr>`;
      }).join('');
      app.innerHTML = `
        <div class="spread">
          <h1>Calendar</h1>
          <div class="actions" style="margin:0">
            <div class="seg" role="group" aria-label="Days shown">${[7, 14, 30].map((n) => `<button data-days="${n}" aria-pressed="${calDays === n}">${n} days</button>`).join('')}</div>
            <button class="btn secondary small" id="prev" aria-label="Back ${calDays < 14 ? 7 : calDays === 14 ? 7 : 14} days">←</button>
            <button class="btn secondary small" id="todayBtn">Today</button>
            <button class="btn secondary small" id="next" aria-label="Forward">→</button>
          </div>
        </div>
        <p class="muted small">Click a booking to open it. Drag it to another site or day to move it (guests already on site can only change site). Click an empty cell to book there.</p>
        <div class="card tape-wrap" style="padding:0">
          <table class="tape" style="width:${170 + days * colW}px">
            <colgroup><col class="site">${range.map(() => `<col style="width:${colW}px">`).join('')}</colgroup>
            <thead><tr><th class="site-col corner">Site</th>${range.map((d) => `<th class="${tdCls(d)}" scope="col">${HC.parse(d).toLocaleDateString(undefined, { weekday: 'short' }).slice(0, colW > 40 ? 3 : 1)}<br>${HC.parse(d).getDate()}${HC.parse(d).getDate() === 1 || d === range[0] ? `<br><span class="mon">${HC.parse(d).toLocaleDateString(undefined, { month: 'short' })}</span>` : ''}</th>`).join('')}</tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
        <div class="legend">
          <span><i style="background:var(--sun)"></i>Pending</span>
          <span><i style="background:var(--lake)"></i>Confirmed</span>
          <span><i style="background:var(--pine-700)"></i>Checked in</span>
          <span><i style="background:#dcd5c5"></i>Checked out</span>
          <span><i style="background:#eceae6;border:1px solid #c9c6bf"></i>Closed</span>
          <span><i style="background:var(--sun-100);border:1px solid var(--sun)"></i>Today</span>
        </div>`;
      const step = calDays === 30 ? 14 : 7;
      document.getElementById('prev').onclick = () => { calStart = HC.addDays(calStart, -step); route(); };
      document.getElementById('next').onclick = () => { calStart = HC.addDays(calStart, step); route(); };
      document.getElementById('todayBtn').onclick = () => { calStart = HC.addDays(HC.today(), -1); route(); };
      app.querySelectorAll('[data-days]').forEach((b) => b.addEventListener('click', () => { calDays = +b.dataset.days; route(); }));
      app.querySelectorAll('[data-new-site]').forEach((td) => td.addEventListener('click', () =>
        bookingForm({ siteId: td.dataset.newSite, arrive: td.dataset.newDate, depart: HC.addDays(td.dataset.newDate, 2) })));
      bindDrag();
      bindCommon();
    },

    bookings() {
      const q = filters.q.toLowerCase();
      const t = HC.today();
      const ranges = { all: ['All dates', null, null], today: ['Arriving today', t, HC.addDays(t, 1)], week: ['Next 7 days', t, HC.addDays(t, 7)], month: ['Next 30 days', t, HC.addDays(t, 30)], past: ['Past stays', '0000-01-01', t] };
      const [, rFrom, rTo] = ranges[filters.range];
      const cols = [
        ['ref', 'Ref', (b) => b.ref], ['guest', 'Guest', (b) => HC.guestName(g(b))], ['site', 'Site', (b) => s(b)?.name || ''],
        ['arrive', 'Arrive', (b) => b.arrive], ['nights', 'Nights', (b) => HC.nights(b.arrive, b.depart)], ['people', 'Guests', (b) => people(b)],
        ['source', 'Source', (b) => b.source], ['status', 'Status', (b) => b.status],
      ];
      const sortFn = cols.find(([k]) => k === filters.sort)[2];
      const list = db.bookings.filter((b) => {
        if (filters.status === 'active' && !['pending', 'confirmed', 'checked_in'].includes(b.status)) return false;
        if (!['all', 'active'].includes(filters.status) && b.status !== filters.status) return false;
        if (rFrom && !(b.arrive >= rFrom && b.arrive < rTo)) return false;
        if (!q) return true;
        const hay = `${b.ref} ${HC.guestName(g(b))} ${g(b)?.email} ${s(b)?.name} ${b.vehicleReg} ${b.vehicles.map((v) => v.driver).join(' ')}`.toLowerCase();
        return hay.includes(q);
      }).sort((a, b) => { const x = sortFn(a), y = sortFn(b); return (x > y ? 1 : x < y ? -1 : 0) * filters.dir; });
      app.innerHTML = `
        <div class="spread"><h1>Bookings</h1><button class="btn" id="newB">+ New booking</button></div>
        <div class="card filter-bar">
          <div class="row">
            <div><label for="q">Filter this list</label><input id="q" placeholder="Reference, name, email, site, plate" value="${esc(filters.q)}"></div>
            <div style="flex:0 0 200px"><label for="rg">Arriving</label><select id="rg">${Object.entries(ranges).map(([k, [l]]) => `<option value="${k}">${l}</option>`).join('')}</select></div>
            <div style="flex:0 0 200px"><label for="st">Status</label><select id="st">
              <option value="active">Upcoming & on site</option><option value="all">Any status</option>
              ${Object.entries(HC.STATUS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}
            </select></div>
            <div style="flex:0 0 auto"><button class="btn secondary" id="csvB">Export ${list.length} as CSV</button></div>
          </div>
        </div>
        <p class="muted small">${plural(list.length, 'booking')}. Click a column heading to sort.</p>
        <div class="card table-wrap scroll-table">
          <table>
            <thead><tr>${cols.map(([k, l]) => `<th aria-sort="${filters.sort === k ? (filters.dir > 0 ? 'ascending' : 'descending') : 'none'}"><button class="sort" data-sort="${k}">${l}${filters.sort === k ? (filters.dir > 0 ? ' ↑' : ' ↓') : ''}</button></th>`).join('')}</tr></thead>
            <tbody>${list.map((b) => `
              <tr class="clickable" data-open="${b.id}">
                <td><strong>${esc(b.ref)}</strong></td><td>${esc(HC.guestName(g(b)))}</td><td>${esc(s(b)?.name)}</td>
                <td>${HC.pretty(b.arrive)}</td><td>${HC.nights(b.arrive, b.depart)}</td><td>${people(b)}</td>
                <td>${esc(b.source)}</td><td>${badge(b.status)}${carsLeft(b) ? ` <span class="badge pending">${HC.carsIn(b)} of ${b.vehicles.length} cars in</span>` : ''}</td>
              </tr>`).join('') || '<tr><td colspan="8" class="empty">No bookings match. Try another date range or status.</td></tr>'}</tbody>
          </table>
        </div>`;
      document.getElementById('st').value = filters.status;
      document.getElementById('rg').value = filters.range;
      document.getElementById('st').onchange = (e) => { filters.status = e.target.value; route(); };
      document.getElementById('rg').onchange = (e) => { filters.range = e.target.value; if (e.target.value === 'past' && filters.status === 'active') filters.status = 'all'; route(); };
      app.querySelectorAll('[data-sort]').forEach((b) => b.addEventListener('click', () => {
        if (filters.sort === b.dataset.sort) filters.dir *= -1; else { filters.sort = b.dataset.sort; filters.dir = 1; }
        route();
      }));
      const qi = document.getElementById('q');
      qi.oninput = (e) => { filters.q = e.target.value; route(); const n = document.getElementById('q'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
      document.getElementById('newB').onclick = () => bookingForm();
      document.getElementById('csvB').onclick = () => {
        HC.download(`bookings-${HC.today()}.csv`, HC.toCSV([
          ['Ref', 'Status', 'Site', 'Arrive', 'Depart', 'Nights', 'Adults', 'Children', 'Pets', 'Guest', 'Email', 'Phone', 'Vehicle', 'Cars', 'Cars arrived', 'Source', 'Requests', 'Extras', 'Est. value'],
          ...list.map((b) => [b.ref, HC.STATUS[b.status], s(b)?.name, b.arrive, b.depart, HC.nights(b.arrive, b.depart), b.adults, b.children, b.pets,
            HC.guestName(g(b)), g(b)?.email, g(b)?.phone, b.vehicleReg, b.vehicles.length, HC.carsIn(b), b.source, b.requests, HC_EXTRAS.list(b), HC.bookingTotal(db, b)]),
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
        <div class="card filter-bar"><label for="vq">Filter the register</label><input id="vq" placeholder="Name, email, phone, plate, ID number" value="${esc(visitorQ)}"><div class="hint">To find anything, anywhere, use the search in the top bar (press /).</div></div>
        <div class="card table-wrap scroll-table">
          <table>
            <thead><tr><th>Name</th><th>Contact</th><th>Country</th><th>ID</th><th>Vehicle</th><th>Stays</th><th>Last stay</th><th>Next stay</th></tr></thead>
            <tbody>${list.map((x) => {
              const st = stays(x.id);
              const today = HC.today();
              const last = st.filter((b) => b.arrive <= today).sort((a, b) => b.arrive.localeCompare(a.arrive))[0];
              const next = st.filter((b) => b.arrive > today).sort((a, b) => a.arrive.localeCompare(b.arrive))[0];
              return `<tr class="clickable" data-guest="${x.id}">
                <td><strong>${esc(HC.guestName(x))}</strong>${x.erasedAt ? ' <span class="badge cancelled">Erased</span>' : ''}</td>
                <td>${esc(x.email)}<br><span class="muted small">${esc(x.phone)}</span></td>
                <td>${esc(x.country)}</td>
                <td>${x.idNumber ? `${esc(x.idType)}<br><span class="muted small">•••${esc(x.idNumber.slice(-3))}</span>` : '<span class="muted">Not given</span>'}</td>
                <td>${esc(x.vehicleReg || '')}</td><td>${st.length}</td><td>${last ? HC.pretty(last.arrive) : '<span class="muted">None</span>'}</td><td>${next ? HC.pretty(next.arrive) : '<span class="muted">None</span>'}</td>
              </tr>`;
            }).join('') || '<tr><td colspan="8" class="empty">No visitors match.</td></tr>'}</tbody>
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
            <thead><tr><th>Code</th><th>Name</th><th>Type</th><th>Sleeps</th><th>Rate / night</th><th>Amenities</th><th>Tonight</th><th>On map</th><th>Status</th></tr></thead>
            <tbody>${db.sites.map((x) => {
              const tonight = db.bookings.find((b) => b.siteId === x.id && HC.HOLDING.includes(b.status) && b.arrive <= t && t < b.depart);
              return `<tr class="clickable" data-site="${esc(x.id)}">
                <td><strong>${esc(x.id)}</strong></td><td>${esc(x.name)}</td><td>${esc(HC.SITE_TYPES[x.type])}</td><td>${x.capacity}</td>
                <td>${esc(cur())}${x.rate}</td><td>${x.amenities.map((a) => `<span class="tag">${esc(a)}</span>`).join('')}</td>
                <td>${tonight ? esc(HC.guestName(g(tonight))) : '<span class="muted">Free</span>'}</td>
                <td>${HC_ART.pos(x) ? 'Yes' : '<span class="badge pending">Not placed</span>'}</td>
                <td><span class="badge ${x.status}">${x.status === 'active' ? 'Open' : 'Closed'}</span></td>
              </tr>`;
            }).join('')}</tbody>
          </table>
        </div>
        <p class="muted small">Rates are shown to guests as an estimate only. Payment is handled outside this system.</p>`;
      document.getElementById('addSite').onclick = () => siteForm();
      app.querySelectorAll('[data-site]').forEach((tr) => tr.addEventListener('click', () => siteForm(HC.site(db, tr.dataset.site))));
    },

    extras() {
      const t = HC.today();
      const week = Array.from({ length: 7 }, (_, i) => HC.addDays(t, i));
      const used = (x, d) => HC.extrasOn(db, d).filter(({ line }) => line.extraId === x.id).reduce((n, { line }) => n + line.qty, 0);
      app.innerHTML = `
        <div class="spread"><h1>Extras</h1><button class="btn" id="addExtra">+ Add extra</button></div>
        <p class="muted">Things guests can add to a stay, such as hot tubs, kayaks or firewood. They see these when they book, and can't book more than you have.</p>
        ${db.extras.length ? `<div class="card table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Price</th><th>You have</th><th>Out today</th><th>Busiest day this week</th><th>Status</th></tr></thead>
            <tbody>${db.extras.map((x) => {
              const [n, d] = week.map((w) => [used(x, w), w]).reduce((a, b) => (b[0] > a[0] ? b : a));
              return `<tr class="clickable" data-extra="${esc(x.id)}">
                <td class="wraps"><button type="button" class="linklike">${esc(x.name)}</button><br><span class="muted small">${esc(x.description)}</span></td>
                <td class="nowrap">${esc(money(x.price))} ${HC.EXTRA_UNITS[x.unit].short}</td>
                <td>${x.stock ?? 'No limit'}</td><td>${used(x, t)}</td>
                <td>${n ? `${n} on ${HC.pretty(d)}${x.stock != null && n > x.stock ? ' <span class="badge cancelled">Overbooked</span>' : n === x.stock ? ' <span class="badge pending">Fully booked</span>' : ''}` : '<span class="muted">None booked</span>'}</td>
                <td><span class="badge ${x.status === 'active' ? 'active' : 'checked_out'}">${x.status === 'active' ? 'On offer' : 'Hidden'}</span></td>
              </tr>`;
            }).join('')}</tbody>
          </table>
        </div>` : '<div class="card empty">No extras yet. Add one and guests can choose it when they book.</div>'}
        <p class="muted small">Guests pay you for extras at the site. They don't change your Happy Campers fee.</p>`;
      document.getElementById('addExtra').onclick = () => extraForm();
      app.querySelectorAll('[data-extra]').forEach((tr) => tr.addEventListener('click', () => extraForm(HC.extra(db, tr.dataset.extra))));
    },

    async billing() {
      app.innerHTML = '<h1>Plan & billing</h1><p class="muted">Loading…</p>';
      let P;
      try { P = await import('./pricing.js?v=dev'); } catch (e) { app.innerHTML = `<div class="alert error">Could not load pricing module: ${esc(e.message)}</div>`; return; }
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
          <fieldset><legend>Your campsite</legend>
            <div class="row">
              <div class="field"><label for="sName">Property name</label><input id="sName" name="name" value="${esc(st.name)}"></div>
              <div class="field"><label for="sTag">Tagline</label><input id="sTag" name="tagline" value="${esc(st.tagline)}"></div>
            </div>
            <div class="row">
              <div class="field"><label for="sPhone">Phone</label><input id="sPhone" name="phone" type="tel" value="${esc(st.phone)}"></div>
              <div class="field"><label for="sEmail">Email</label><input id="sEmail" name="email" type="email" value="${esc(st.email)}"></div>
            </div>
            <div class="field"><label for="sAddr">Address</label><input id="sAddr" name="address" value="${esc(st.address)}"></div>
            <div class="hint" style="margin-top:-.4rem">Shown to guests on the booking site, their booking page and calendar file.</div>
          </fieldset>
          <fieldset><legend>Stays</legend>
            <div class="row">
              <div class="field"><label for="sIn">Check-in from</label><input id="sIn" type="time" name="checkInTime" value="${esc(st.checkInTime)}"></div>
              <div class="field"><label for="sOut">Check-out by</label><input id="sOut" type="time" name="checkOutTime" value="${esc(st.checkOutTime)}"></div>
              <div class="field"><label for="sMax">Longest stay (nights)</label><input id="sMax" type="number" min="1" name="maxNights" value="${st.maxNights}"></div>
              <div class="field"><label for="sCur">Currency</label><input id="sCur" name="currency" value="${esc(cur())}"></div>
            </div>
            <label class="check"><input type="checkbox" name="requireApproval" ${st.requireApproval ? 'checked' : ''}> <span>Online bookings need approval before they're confirmed</span></label>
          </fieldset>
          <fieldset><legend>Policies shown to guests</legend>
            <div class="field"><label for="sCancel">Cancellation policy</label><input id="sCancel" name="cancellationPolicy" value="${esc(st.cancellationPolicy)}"></div>
            <div class="field"><label for="sPets">Pet policy</label><input id="sPets" name="petPolicy" value="${esc(st.petPolicy)}"></div>
            <div class="field"><label for="sRules">House rules</label><textarea id="sRules" name="houseRules">${esc(st.houseRules)}</textarea></div>
          </fieldset>
          <fieldset><legend>Privacy</legend>
            <div class="row">
              <div class="field" style="flex:0 0 240px"><label for="sKeep">Keep records (months)</label><input id="sKeep" type="number" min="1" name="retentionMonths" value="${st.retentionMonths}"><div class="hint">How long visitor records are kept before deletion.</div></div>
            </div>
          </fieldset>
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
          phone: f.phone.value.trim(), email: f.email.value.trim(), address: f.address.value.trim(),
          cancellationPolicy: f.cancellationPolicy.value.trim(), petPolicy: f.petPolicy.value.trim(),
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
        const before = { siteId: b.siteId, arrive: b.arrive, depart: b.depart, extras: b.extras };
        const to = target(td);
        const extras = HC.refitExtras(b.extras, b, to);
        const short = HC.checkExtras(db, extras, to.arrive, to.depart, b.id);
        if (short) { toast(`Not moved. ${short}`); return; }
        Object.assign(b, to, { extras });
        HC.log(b, `Moved on calendar: ${before.siteId} ${before.arrive} → ${b.siteId} ${b.arrive}`);
        HC.save(db); route();
        toast(`${b.ref} moved to ${HC.site(db, b.siteId).name}, ${HC.pretty(b.arrive)}`, () => {
          if (!HC.isAvailable(db, before.siteId, before.arrive, before.depart, b.id)) { toast('Can\'t undo: the old slot has been taken.'); return; }
          const gone = HC.checkExtras(db, before.extras, before.arrive, before.depart, b.id);
          if (gone) { toast(`Can't undo. ${gone}`); return; }
          Object.assign(b, before); HC.log(b, 'Move undone'); commit('Move undone');
        });
      });
    });
  }

  // ---------- fast check-in ----------
  // `carIds` are the cars at the gate; left out, it means every car in the group.
  function quickCheckIn(b, carIds = b.vehicles.map((v) => v.id)) {
    const guest = g(b);
    if (b.onlineCheckIn && guest?.idNumber) { arrive(b, carIds); return; }
    const m = modal(`
      <h2>Check in ${esc(HC.guestName(guest))}</h2>
      <p class="muted">${esc(s(b).name)} · ${people(b)} guests · leaves ${HC.pretty(b.depart)}</p>
      <form id="qci">
        <div class="row">
          <div class="field"><label for="qIdType">ID seen</label><select id="qIdType" name="idType">${HC.ID_TYPES.map((t) => `<option ${guest?.idType === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
          <div class="field"><label for="qIdNumber">${HC.idNumberLabel(guest?.idType || HC.ID_TYPES[0])}</label><input id="qIdNumber" name="idNumber" value="${esc(guest?.idNumber || '')}" autofocus></div>
        </div>
        <div class="field"><label>Cars</label>${HC_CARS.markup(b.vehicles.map((v) => ({ ...v, here: carIds.includes(v.id) })), { here: true })}</div>
        ${b.requests ? `<div class="alert info">Request: ${esc(b.requests)}</div>` : ''}
        <div class="actions"><button class="btn" type="submit">Check in</button><button class="btn secondary" type="button" id="qciSkip">Check in without ID</button></div>
      </form>`);
    HC_CARS.bind(m);
    HC.bindIdLabel(m.querySelector('#qIdType'), m.querySelector('#qIdNumber'));
    m.querySelector('#qIdNumber').focus();
    const finish = (withId) => {
      const f = m.querySelector('#qci');
      if (withId && guest) Object.assign(guest, { idType: f.idType.value, idNumber: f.idNumber.value.trim() || guest.idNumber });
      const cars = HC_CARS.read(f).map((v) => ({ ...v, id: v.id || HC.uid('v') }));
      HC.setVehicles(b, cars);
      closeModal(); arrive(b, cars.filter((v) => v.here).map((v) => v.id));
    };
    m.querySelector('#qci').addEventListener('submit', (e) => { e.preventDefault(); finish(true); });
    m.querySelector('#qciSkip').addEventListener('click', () => finish(false));
  }

  /** Mark cars as arrived, with an undo for a mis-tap. */
  function arrive(b, carIds) {
    const wasConfirmed = b.status === 'confirmed';
    const cars = HC.checkInCars(db, b, carIds);
    commit();
    if (!cars.length) { toast(`${b.ref}: ${HC.STATUS.checked_in}`); return; }
    const left = carsLeft(b);
    toast(`${cars.length === 1 ? HC.carName(cars[0]) : plural(cars.length, 'car')} checked in${left ? `, ${left} to come` : b.vehicles.length > 1 ? ', everyone is here' : ''}`, () => {
      const now = db.bookings.find((x) => x.id === b.id);
      if (now.status !== 'checked_in') { toast(`Can't undo: the booking is now ${HC.STATUS[now.status].toLowerCase()}.`); return; }
      HC.undoCarCheckIn(db, now, cars.map((v) => v.id));
      if (document.getElementById('modal')?.dataset.booking === b.id) bookingModal(now);
      commit(wasConfirmed ? 'Check-in undone' : 'Car check-in undone');
    });
  }
  function bindCars(root, after = () => {}) {
    root.querySelectorAll('[data-caract]').forEach((el) => el.addEventListener('click', () => {
      const b = db.bookings.find((x) => x.id === el.dataset.b);
      if (el.dataset.caract === 'undo') { HC.undoCarCheckIn(db, b, [el.dataset.car]); commit('Car check-in undone'); after(b); return; }
      if (b.status === 'confirmed') quickCheckIn(b, [el.dataset.car]); else arrive(b, [el.dataset.car]);
      if (b.status === 'checked_in') after(b);
    }));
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
        return norm(b.ref).includes(qn) || HC.guestName(gg).toLowerCase().includes(q) || b.vehicles.some((v) => norm(v.reg).includes(qn) || v.driver.toLowerCase().includes(q)) || (gg?.email || '').includes(q) || norm(gg?.phone).includes(qn);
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
    bindCars(app);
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
        <dt>Stay</dt><dd>${HC.pretty(b.arrive)} → ${HC.pretty(b.depart)} · ${plural(HC.nights(b.arrive, b.depart), 'night')}</dd>
        <dt>Party</dt><dd>${b.adults} adults, ${b.children} children${b.pets ? `, ${b.pets} pet(s)` : ''}${b.party.length ? `<br><span class="muted small">${b.party.map((p) => `${esc(p.name)}${p.age ? ` (${esc(p.age)})` : ''}`).join(', ')}</span>` : ''}</dd>
        <dt>Cars</dt><dd>${b.vehicles.length ? `${HC.carsIn(b)} of ${b.vehicles.length} arrived<div class="car-lines">${carRows(b)}</div>` : 'None'}</dd>
        <dt>ETA</dt><dd>${esc(b.eta || 'Not given')}${b.onlineCheckIn ? ' · ✅ checked in online' : ''}</dd>
        <dt>Requests</dt><dd>${esc(b.requests || 'None')}</dd>
        <dt>Extras</dt><dd>${b.extras.map((l) => esc(HC_EXTRAS.label(l))).join('<br>') || 'None'}</dd>
        <dt>Source</dt><dd>${esc(b.source)} · booked ${new Date(b.createdAt).toLocaleDateString()}</dd>
        <dt>Est. value</dt><dd>${esc(money(HC.bookingTotal(db, b)))} <span class="muted small">(${b.extras.length ? `${esc(money(HC.extrasTotal(b.extras, b.arrive, b.depart)))} of it extras, ` : ''}settled outside the system)</span></dd>
      </dl>
      <div class="actions">${next.map(([st, label, cls]) => `<button class="btn ${cls}" data-to="${st}">${label}</button>`).join('')}
        ${['pending', 'confirmed', 'checked_in'].includes(b.status) ? '<button class="btn secondary" id="edit">Edit / move</button>' : ''}</div>
      <div class="field" style="margin-top:1rem"><label>Staff notes</label><textarea id="notes">${esc(b.notes)}</textarea>
        <button class="btn small secondary" id="saveNotes" style="margin-top:.4rem">Save notes</button></div>
      <h3>History</h3>
      <ul class="history">${b.history.map((h) => `<li>${new Date(h.at).toLocaleString()} · ${esc(h.what)}</li>`).join('')}</ul>`);
    document.getElementById('modal').dataset.booking = b.id;
    bindCars(m, bookingModal);
    m.querySelectorAll('[data-to]').forEach((btn) => btn.addEventListener('click', () => {
      if (btn.dataset.to === 'confirmed' && b.status !== 'pending' && !HC.isAvailable(db, b.siteId, b.arrive, b.depart, b.id)) {
        toast('That site has been rebooked for those dates. Edit the booking to move it.'); return;
      }
      if (btn.dataset.to === 'confirmed' && b.status !== 'pending') {
        const short = HC.checkExtras(db, b.extras, b.arrive, b.depart, b.id);
        if (short) { toast(`Can't reinstate. ${short}`); return; }
      }
      if (btn.dataset.to === 'checked_in') { quickCheckIn(b); if (b.status === 'checked_in') bookingModal(b); return; }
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
        </div>`}
        <div class="field"><label>Cars in the group</label>${HC_CARS.markup(d.vehicles || [])}</div>
        <div class="field"><label>Requests</label><input name="requests" value="${esc(d.requests || '')}"></div>
        ${db.extras.some((x) => x.status === 'active') || d.extras?.length ? '<fieldset><legend>Extras</legend><div id="bfExtras"></div></fieldset>' : ''}
        <div id="bfErr"></div>
        <div class="actions"><button class="btn" type="submit">${isEdit ? 'Save changes' : 'Create booking'}</button></div>
      </form>`);
    const f = m.querySelector('#bf');
    HC_CARS.bind(f);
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
    const box = m.querySelector('#bfExtras');
    const picker = box && HC_EXTRAS.picker(box, { db, arrive: d.arrive, depart: d.depart, lines: d.extras, ignoreId: existing.id });
    ['arrive', 'depart'].forEach((k) => f[k].addEventListener('change', () => picker?.setStay(f.arrive.value, f.depart.value)));
    if (f.source) f.source.value = d.source;
    if (f.guestId) f.guestId.addEventListener('change', () => m.querySelector('#newGuest').classList.toggle('hidden', !!f.guestId.value));
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const err = (msg) => { m.querySelector('#bfErr').innerHTML = `<div class="alert error">${esc(msg)}</div>`; };
      const data = {
        siteId: f.siteId.value, arrive: f.arrive.value, depart: f.depart.value,
        adults: Math.max(1, +f.adults.value || 1), children: Math.max(0, +f.children.value || 0), pets: Math.max(0, +f.pets.value || 0),
        requests: f.requests.value.trim(), extras: picker ? picker.get() : [],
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
          const short = HC.checkExtras(db, data.extras, data.arrive, data.depart, existing.id);
          if (short) return err(short);
          const wasExtras = HC_EXTRAS.list(existing), nowExtras = HC_EXTRAS.list(data);
          if (wasExtras !== nowExtras) changes.push(`extras ${wasExtras || 'none'} → ${nowExtras || 'none'}`);
          Object.assign(existing, data);
          HC.setVehicles(existing, HC_CARS.read(f));
          HC.log(existing, `Edited by manager${changes.length ? `: ${changes.join(', ')}` : ''}`);
          commit('Booking updated'); bookingModal(existing);
        } else {
          let guestId = f.guestId.value;
          const cars = HC_CARS.read(f);
          if (!guestId) {
            if (!f.firstName.value.trim() || !f.lastName.value.trim()) return err('Enter the guest name or pick an existing visitor.');
            const email = f.email.value.trim() || `${HC.uid('walkin')}@no-email.invalid`;
            guestId = HC.upsertGuest(db, {
              firstName: f.firstName.value.trim(), lastName: f.lastName.value.trim(), email,
              phone: f.phone.value.trim(), country: f.country.value.trim(), vehicleReg: cars[0]?.reg || '',
            }).id;
          }
          const b = HC.createBooking(db, { ...data, guestId, source: f.source.value, vehicles: cars.length ? cars : [{ reg: HC.guest(db, guestId).vehicleReg }] }, { by: 'manager' });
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
      ${HC.accountByEmail(db, x.email) ? '<p class="muted">Has a guest account and can sign in to see their own bookings.</p>' : ''}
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
    x = x || { id: '', name: '', type: 'tent', capacity: 4, rate: 200, amenities: [], status: 'active', notes: '', description: '', photo: '', map: null };
    let mapPos = HC_ART.pos(x);
    let photo = x.photo || '';
    const others = db.sites.filter((y) => y.id !== x.id && HC_ART.pos(y));
    const drawMap = () => `${HC_ART.mapBase()}${others.map((y) => { const [px, py] = HC_ART.pos(y); const sh = HC_ART.pinShape(y.type, px, py); return `<g class="pin filtered">${sh.d}<text x="${px}" y="${sh.ty}" text-anchor="middle">${esc(y.id)}</text></g>`; }).join('')}
      ${mapPos ? (() => { const sh = HC_ART.pinShape(document.querySelector('#sf [name=type]')?.value || x.type, mapPos[0], mapPos[1]); return `<g class="pin selected">${sh.d}<text x="${mapPos[0]}" y="${sh.ty}" text-anchor="middle">${esc(document.querySelector('#sf [name=id]')?.value.toUpperCase() || x.id || 'NEW')}</text></g>`; })() : ''}`;
    const m = modal(`
      <h2>${isEdit ? `Edit ${esc(x.name)}` : 'Add site'}</h2>
      <form id="sf">
        <div class="row">
          <div class="field"><label for="fId">Code</label><input id="fId" name="id" required value="${esc(x.id)}" ${isEdit ? 'readonly' : ''} placeholder="e.g. T6"></div>
          <div class="field"><label for="fName">Name</label><input id="fName" name="name" required value="${esc(x.name)}"></div>
          <div class="field"><label for="fType">Type</label><select id="fType" name="type">${Object.entries(HC.SITE_TYPES).map(([k, v]) => `<option value="${k}" ${x.type === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        </div>
        <div class="row">
          <div class="field"><label for="fCap">Sleeps</label><input id="fCap" type="number" name="capacity" min="1" value="${x.capacity}"></div>
          <div class="field"><label for="fRate">Rate per night (${esc(cur())})</label><input id="fRate" type="number" name="rate" min="0" value="${x.rate}"></div>
          <div class="field"><label for="fStatus">Status</label><select id="fStatus" name="status"><option value="active">Open</option><option value="maintenance" ${x.status === 'maintenance' ? 'selected' : ''}>Closed for maintenance</option></select></div>
        </div>
        <div class="field"><label for="fDesc">Description for guests</label><textarea id="fDesc" name="description">${esc(x.description || '')}</textarea></div>
        <div class="field"><label for="fAm">Amenities (comma separated)</label><input id="fAm" name="amenities" value="${esc(x.amenities.join(', '))}"></div>
        <div class="field"><label for="fPhoto">Photo</label>
          <div class="photo-row"><div id="photoPrev" class="photo-prev">${photo ? `<img src="${esc(photo)}" alt="">` : HC_ART.band(x.type)}</div>
            <div><input id="fPhoto" type="file" accept="image/*"><div class="hint">Resized in your browser to keep the demo small.</div>
            <button class="btn small secondary" type="button" id="rmPhoto" ${photo ? '' : 'hidden'}>Remove photo</button></div></div>
        </div>
        <div class="field"><label>Place on the guest map</label>
          <svg class="sitemap placing" id="placeMap" viewBox="0 0 800 480" aria-label="Click to place this site on the map">${drawMap()}</svg>
          <div class="hint" id="placeHint">${mapPos ? 'Click the map to move the pin.' : 'Click the map where this site is. Until then it shows under "Also free" on the guest map.'}</div>
        </div>
        <div class="field"><label for="fNotes">Staff notes</label><input id="fNotes" name="notes" value="${esc(x.notes)}"></div>
        <div id="sfErr"></div>
        <div class="actions"><button class="btn" type="submit">Save</button></div>
      </form>`);
    const svg = m.querySelector('#placeMap');
    const redraw = () => { svg.innerHTML = drawMap(); };
    svg.addEventListener('click', (e) => {
      const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
      const p = pt.matrixTransform(svg.getScreenCTM().inverse());
      mapPos = [Math.round(Math.max(24, Math.min(776, p.x))), Math.round(Math.max(24, Math.min(456, p.y)))];
      m.querySelector('#placeHint').textContent = 'Pin placed. Click again to move it.';
      redraw();
    });
    m.querySelector('[name=type]').addEventListener('change', redraw);
    m.querySelector('[name=id]').addEventListener('input', redraw);
    m.querySelector('#fPhoto').addEventListener('change', (e) => {
      const file = e.target.files[0]; if (!file) return;
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 900 / img.width);
        const c = document.createElement('canvas'); c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        photo = c.toDataURL('image/jpeg', 0.72);
        URL.revokeObjectURL(img.src);
        m.querySelector('#photoPrev').innerHTML = `<img src="${photo}" alt="">`;
        m.querySelector('#rmPhoto').hidden = false;
      };
      img.src = URL.createObjectURL(file);
    });
    m.querySelector('#rmPhoto').addEventListener('click', (e) => { photo = ''; m.querySelector('#photoPrev').innerHTML = HC_ART.band(m.querySelector('[name=type]').value); e.target.hidden = true; });
    m.querySelector('#sf').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = e.target;
      const id = f.id.value.trim().toUpperCase();
      const err = (msg) => { m.querySelector('#sfErr').innerHTML = `<div class="alert error">${esc(msg)}</div>`; };
      if (!id || !f.name.value.trim()) return err('Give the site a code and a name.');
      if (!isEdit && db.sites.some((y) => y.id === id)) return err('That code is already used.');
      const upcoming = db.bookings.filter((b) => b.siteId === id && ['pending', 'confirmed'].includes(b.status) && b.depart > HC.today());
      Object.assign(x, {
        id, name: f.name.value.trim(), type: f.type.value, capacity: Math.max(1, +f.capacity.value || 1), rate: Math.max(0, +f.rate.value || 0),
        status: f.status.value, notes: f.notes.value.trim(), amenities: f.amenities.value.split(',').map((a) => a.trim()).filter(Boolean),
        description: f.description.value.trim(), photo,
        map: mapPos ? { x: mapPos[0], y: mapPos[1] } : null,
      });
      if (!isEdit) db.sites.push(x);
      closeModal();
      try { commit(x.status === 'maintenance' && upcoming.length ? `Saved. ${upcoming.length} upcoming booking(s) on this site need moving.` : 'Site saved'); }
      catch (ex) { toast('Could not save: the photo may be too large for browser storage.'); }
    });
  }

  // ---------- extras ----------
  function extraForm(x) {
    const isEdit = !!x;
    x = x || { id: HC.uid('x'), name: '', description: '', unit: 'night', price: 0, stock: 1, status: 'active' };
    const upcoming = db.bookings.filter((b) => ['pending', 'confirmed', 'checked_in'].includes(b.status) && b.depart > HC.today() && b.extras.some((l) => l.extraId === x.id)).length;
    const m = modal(`
      <h2>${isEdit ? `Edit ${esc(x.name)}` : 'Add an extra'}</h2>
      <form id="xf">
        <div class="field"><label for="xName">Name</label><input id="xName" name="name" required value="${esc(x.name)}" placeholder="e.g. Wood-fired hot tub"></div>
        <div class="field"><label for="xDesc">Description for guests</label><input id="xDesc" name="description" value="${esc(x.description)}" placeholder="What's included"></div>
        <div class="row">
          <div class="field"><label for="xPrice">Price (${esc(cur())})</label><input id="xPrice" name="price" type="number" inputmode="numeric" min="0" step="1" required value="${isEdit ? x.price : ''}"></div>
          <div class="field" style="flex:2 1 240px"><label for="xUnit">Charged</label><select id="xUnit" name="unit">${Object.entries(HC.EXTRA_UNITS).map(([k, u]) => `<option value="${k}" ${x.unit === k ? 'selected' : ''}>${u.label}</option>`).join('')}</select></div>
        </div>
        <div class="row">
          <div class="field"><label for="xStock">How many you have</label><input id="xStock" name="stock" type="number" inputmode="numeric" min="0" step="1" value="${x.stock ?? ''}"><div class="hint">Leave blank if you never run out, such as firewood.</div></div>
          <div class="field"><label for="xStatus">Status</label><select id="xStatus" name="status"><option value="active">On offer to guests</option><option value="hidden" ${x.status === 'hidden' ? 'selected' : ''}>Hidden</option></select></div>
        </div>
        ${upcoming ? `<p class="muted small">${plural(upcoming, 'current or upcoming booking')} ${upcoming === 1 ? 'includes' : 'include'} this. They keep the price they were booked at.</p>` : ''}
        <div class="actions"><button class="btn" type="submit">Save</button>
          ${isEdit ? '<button class="btn danger" type="button" id="xDel">Delete</button>' : ''}</div>
      </form>`);
    m.querySelector('#xName').focus();
    m.querySelector('#xf').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = e.target;
      const name = f.name.value.trim();
      if (!name) { f.name.focus(); return; }
      Object.assign(x, {
        name, description: f.description.value.trim(), unit: f.unit.value, status: f.status.value,
        price: Math.max(0, Math.round(+f.price.value || 0)),
        stock: f.stock.value.trim() === '' ? null : Math.max(0, Math.round(+f.stock.value || 0)),
      });
      if (!isEdit) db.extras.push(x);
      closeModal(); commit('Extra saved');
    });
    m.querySelector('#xDel')?.addEventListener('click', (e) => {
      if (!e.target.dataset.armed) { e.target.dataset.armed = '1'; e.target.textContent = upcoming ? 'Click again to delete. Bookings keep it' : 'Click again to delete'; return; }
      db.extras = db.extras.filter((y) => y !== x);
      closeModal(); commit('Extra deleted');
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
  window.addEventListener('hashchange', () => { closeModal(); route(); window.scrollTo(0, 0); });
  HC_USAGE.page('manager');
  route();
})();
