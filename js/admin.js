/* Owners' admin: every campsite on Campelo, for the people who run it. */
(async () => {
  const app = document.getElementById('app');
  const { esc } = HC;
  const P = HC_PLATFORM;
  let pricing;
  try { pricing = await import('./pricing.js?v=dev'); } catch (e) { app.innerHTML = `<div class="alert error">Could not load the pricing rules: ${esc(e.message)}</div>`; return; }

  let db, plat, camps, books;
  function read() {
    db = HC.load(); plat = P.load();
    camps = P.campsites(plat, db); books = P.bookings(plat, db);
  }
  read();

  const PERIODS = { 7: '7 days', 28: '28 days', 91: '13 weeks' };
  let period = 28;
  let usageFrom = 'sample';
  let stageTab = 'all';
  const filters = { campsite: 'all', status: 'all', q: '' };
  const PAGE = 50;
  let shown = PAGE;

  const num = (n) => Math.round(n).toLocaleString('en-ZA').replace(/\u00a0/g, ' ');
  const rand = (n) => `R${num(n)}`;
  const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : 'n/a');
  const plural = (n, one, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`;
  const sum = (list, f) => list.reduce((n, x) => n + f(x), 0);
  const camp = (id) => camps.find((c) => c.id === id);
  const fee = (c) => pricing.monthlyFee(c.heads);
  const short = (d) => HC.pretty(d, { day: 'numeric', month: 'short' });
  const range = (from, n) => Array.from({ length: n }, (_, i) => HC.addDays(from, i));
  const stageBadge = (c) => `<span class="badge stage-${c.stage}">${P.STAGES[c.stage]}</span>`;
  const statusBadge = (s) => `<span class="badge ${s}">${HC.STATUS[s]}</span>`;

  document.getElementById('logo').innerHTML = HC_ART.logo();
  HC_ART.mobileNav();
  HC_ART.navIcons();

  function toast(msg) {
    document.querySelector('.toast')?.remove();
    const t = document.createElement('div');
    t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2600);
  }
  let opener = null;
  function closeModal() {
    if (!document.getElementById('modal')) return;
    document.getElementById('modal').remove();
    if (opener?.isConnected) opener.focus();
  }
  function modal(html, label) {
    closeModal();
    opener = document.activeElement;
    const back = document.createElement('div');
    back.className = 'modal-back'; back.id = 'modal';
    back.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-label="${esc(label)}"><button class="close" aria-label="Close">×</button>${html}</div>`;
    back.addEventListener('click', (e) => { if (e.target === back) closeModal(); });
    back.querySelector('.close').addEventListener('click', closeModal);
    document.body.appendChild(back);
    return back.querySelector('.modal');
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

  // ---------- periods ----------
  const start = (back = 0) => HC.addDays(HC.today(), 1 - period * (back + 1));
  const inPeriod = (day, back = 0) => day >= start(back) && day < HC.addDays(start(back), period);
  const made = (back = 0) => books.filter((b) => inPeriod(b.made, back));
  const periodPicker = () => `<div class="seg" role="group" aria-label="Period">${Object.entries(PERIODS).map(([n, l]) => `<button data-period="${n}" aria-pressed="${period === +n}">${l}</button>`).join('')}</div>`;

  /** Days in the period, or whole weeks for the long one, with a value for each. */
  function series(valueOf) {
    const days = range(start(), period);
    if (period < 91) return days.map((d) => ({ label: short(d), full: HC.pretty(d), value: valueOf(d) }));
    return Array.from({ length: 13 }, (_, w) => days.slice(w * 7, w * 7 + 7)).map((wk) =>
      ({ label: short(wk[0]), full: `${short(wk[0])} to ${short(wk[6])}`, value: sum(wk, valueOf) }));
  }
  const per = () => (period < 91 ? 'per day' : 'per week');

  // ---------- parts ----------
  function delta(now, before) {
    if (!before) return 'No earlier figure to compare';
    const d = Math.round(((now - before) / before) * 100);
    return `${d > 0 ? '▲' : d < 0 ? '▼' : ''} ${d ? `${Math.abs(d)}%` : 'Same as'} ${d ? 'on ' : ''}the ${PERIODS[period]} before`.trim();
  }
  const kpi = (n, label, note = '') => `<div class="kpi"><div class="n">${n}</div><div class="l">${label}</div>${note ? `<div class="d">${note}</div>` : ''}</div>`;
  const sampleNote = () => `<div class="demo-note"><strong>Sample figures.</strong> ${esc(db.settings.name)} shows the demo's own bookings, so one made on the guest site appears here. Every other campsite, and its numbers, is made up.</div>`;

  const asTable = (head, rows) => `<details class="as-table"><summary>Show as a table</summary><div class="table-wrap"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;

  /** A round top for the axis that splits into four whole-number steps or fewer. */
  function axis(max) {
    const raw = Math.max(1, max) / 4;
    const mag = 10 ** Math.floor(Math.log10(raw));
    const step = Math.max(1, [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw));
    return range0(Math.ceil(Math.max(1, max) / step) + 1).map((i) => i * step);
  }
  const range0 = (n) => Array.from({ length: n }, (_, i) => i);

  /** Columns or a line over time, one series. data: [{ label, full, value }] */
  function chart(data, { type = 'columns', unit, fmt = num, name }) {
    const ticks = axis(Math.max(...data.map((d) => d.value)));
    const top = ticks.at(-1);
    const n = data.length;
    const every = Math.ceil(n / 7);
    const y = (v) => 100 - (v / top) * 100;
    const x = (i) => ((i + 0.5) / n) * 100;
    const pts = data.map((d, i) => `${x(i)},${y(d.value)}`);
    return `<div class="chart" role="img" tabindex="0" aria-label="${esc(name)}. Use the arrow keys to read each value, or open the table below." data-points="${esc(JSON.stringify(data.map((d) => [d.full, `${fmt(d.value)}${unit ? ` ${unit}` : ''}`, x(data.indexOf(d)), y(d.value)])))}">
      <div class="axis-y">${ticks.map((t) => `<span style="top:${y(t)}%">${fmt(t)}</span>`).join('')}</div>
      <div class="plot">
        ${ticks.map((t) => `<i class="gridline" style="top:${y(t)}%"></i>`).join('')}
        ${type === 'line'
          ? `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points="${x(0)},100 ${pts.join(' ')} ${x(n - 1)},100"/><polyline points="${pts.join(' ')}" vector-effect="non-scaling-stroke"/></svg>`
          : `<div class="cols">${data.map((d) => `<span><i style="height:${100 - y(d.value)}%"></i></span>`).join('')}</div>`}
        <i class="cross" hidden></i>${type === 'line' ? '<i class="dot" hidden></i>' : ''}
        <div class="tip" hidden></div>
      </div>
      <div class="axis-x${n > 7 ? ' many' : ''}">${data.map((d, i) => `<span class="${(n - 1 - i) % (every * 2) ? 'alt' : ''}">${(n - 1 - i) % every ? '' : esc(d.label)}</span>`).join('')}</div>
    </div>
    ${asTable(['When', esc(name)], data.map((d) => [esc(d.full), fmt(d.value)]))}`;
  }

  function bindCharts() {
    app.querySelectorAll('.chart').forEach((el) => {
      const points = JSON.parse(el.dataset.points);
      const plot = el.querySelector('.plot'), tip = el.querySelector('.tip'), cross = el.querySelector('.cross'), dot = el.querySelector('.dot');
      const cols = el.querySelectorAll('.cols span');
      let at = -1;
      const show = (i) => {
        at = i;
        const [when, value, x, y] = points[i];
        tip.innerHTML = `<strong>${esc(value)}</strong><br>${esc(when)}`;
        [tip, cross, dot].forEach((e) => { if (e) { e.hidden = false; e.style.left = `${x}%`; } });
        if (dot) dot.style.top = `${y}%`;
        tip.classList.toggle('left', x > 60);
        cols.forEach((c, k) => c.classList.toggle('on', k === i));
      };
      const hide = () => { at = -1; [tip, cross, dot].forEach((e) => { if (e) e.hidden = true; }); cols.forEach((c) => c.classList.remove('on')); };
      const move = (e) => {
        const box = plot.getBoundingClientRect();
        show(Math.max(0, Math.min(points.length - 1, Math.floor(((e.clientX - box.left) / box.width) * points.length))));
      };
      plot.addEventListener('pointermove', move);
      plot.addEventListener('pointerdown', move);
      plot.addEventListener('pointerleave', hide);
      el.addEventListener('focus', () => { if (at < 0 && el.matches(':focus-visible')) show(points.length - 1); });
      el.addEventListener('blur', hide);
      el.addEventListener('keydown', (e) => {
        const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (!step) return;
        e.preventDefault();
        show(Math.max(0, Math.min(points.length - 1, (at < 0 ? points.length : at) + step)));
      });
    });
  }

  /** Bars across, for comparing things. rows: [[label, value, text?]] The label may hold HTML. */
  function hbars(rows, { max } = {}) {
    const top = max || Math.max(1, ...rows.map((r) => r[1]));
    return `<div class="hbars">${rows.map(([l, v, text]) => `<div><span class="l">${l}</span><span class="track"><i style="width:${Math.min(100, (v / top) * 100)}%"></i></span><strong>${text ?? num(v)}</strong></div>`).join('') || '<div class="empty">Nothing to show for this period.</div>'}</div>`;
  }
  const tally = (list, key) => list.reduce((o, x) => { o[key(x)] = (o[key(x)] || 0) + 1; return o; }, {});

  // ---------- figures ----------
  let onlineByDay;
  function usageDay(d) {
    if (usageFrom === 'browser') return HC_USAGE.day(d);
    return P.sampleUsage(d, onlineByDay[d] || 0);
  }
  function usageTotals(back = 0) {
    onlineByDay = tally(books.filter((b) => b.source === 'online'), (b) => b.made);
    const t = HC_USAGE.empty();
    range(start(back), period).map(usageDay).forEach((u) => {
      t.visits += u.visits; t.phone += u.phone;
      ['pages', 'sources', 'steps'].forEach((k) => Object.entries(u[k]).forEach(([n, v]) => { t[k][n] = (t[k][n] || 0) + v; }));
    });
    return t;
  }

  const lastMade = (c) => books.filter((b) => b.campsite === c.id).reduce((m, b) => (b.made > m ? b.made : m), '');
  function attention() {
    const list = [];
    camps.forEach((c) => {
      const days = P.daysInStage(c);
      if (P.onboarding(c) && days > 14) list.push([c, `In “${P.STAGES[c.stage]}” for ${days} days`]);
      if (c.stage === 'pilot' && days > 60) list.push([c, `Free pilot has run for ${days} days`]);
      if (P.running(c)) {
        const since = HC.nights(lastMade(c) || c.startedOn, HC.today());
        if (since > 14) list.push([c, `No new bookings for ${since} days`]);
      }
    });
    return list;
  }

  const live = () => camps.filter((c) => c.stage === 'live');

  // ---------- views ----------
  const views = {
    overview() {
      const now = made(), before = made(1);
      const from = usageFrom; usageFrom = 'sample'; // the overview always covers all campsites
      const visits = usageTotals(), visitsBefore = usageTotals(1);
      const visitData = series((d) => usageDay(d).visits);
      usageFrom = from;
      const todo = attention();
      const running = camps.filter(P.running).sort((a, b) => b.heads - a.heads);
      const count = tally(now, (b) => b.campsite);
      app.innerHTML = `
        <div class="spread"><h1>Overview</h1>${periodPicker()}</div>
        ${sampleNote()}
        <div class="kpis">
          ${kpi(num(visits.visits), 'Visits', delta(visits.visits, visitsBefore.visits))}
          ${kpi(num(now.length), 'Bookings made', delta(now.length, before.length))}
          ${kpi(live().length, 'Live campsites', `and ${plural(camps.filter((c) => c.stage === 'pilot').length, 'free pilot')}`)}
          ${kpi(camps.filter(P.onboarding).length, 'Being onboarded', '<a href="#onboarding">See who’s next</a>')}
          ${kpi(rand(sum(live(), fee)), 'Income a month', 'From live campsites')}
        </div>
        <div class="grid grid-2 admin-grid">
          <div class="card"><h2 class="h3">Visits ${per()}</h2>${chart(visitData, { type: 'line', unit: 'visits', name: 'Visits' })}</div>
          <div class="card"><h2 class="h3">Bookings made ${per()}</h2>${chart(series((d) => now.filter((b) => b.made === d).length), { unit: 'bookings', name: 'Bookings made' })}</div>
        </div>
        <div class="card" style="margin-top:var(--s4)"><div class="panel-head"><h2 class="h3">Needs attention</h2><span class="n">${todo.length}</span></div>
          ${todo.map(([c, why]) => `<div class="list-item"><div><strong>${esc(c.name)}</strong> · ${why}${c.next ? `<br><span class="muted small">Next: ${esc(c.next)}</span>` : ''}</div><div class="actions"><button class="btn small secondary" data-camp="${c.id}" aria-label="Open ${esc(c.name)}">Open</button></div></div>`).join('') || '<div class="empty">Nothing is stuck and every campsite is taking bookings.</div>'}
        </div>
        <div class="card"><h2 class="h3">Campsites using Campelo</h2>
          <div class="table-wrap"><table><thead><tr><th>Campsite</th><th>Region</th><th>Stage</th><th class="r">Max occupancy</th><th class="r">Bookings made</th><th>Last booking made</th><th class="r">Pays a month</th></tr></thead>
          <tbody>${running.map((c) => `<tr><td><button class="linklike" data-camp="${c.id}">${esc(c.name)}</button></td><td>${esc(c.region)}</td><td>${stageBadge(c)}</td><td class="r">${num(c.heads)}</td><td class="r">${num(count[c.id] || 0)}</td><td>${lastMade(c) ? short(lastMade(c)) : '<span class="muted">None yet</span>'}</td><td class="r">${c.stage === 'live' ? (fee(c) ? rand(fee(c)) : 'Free') : '<span class="muted">Pilot</span>'}</td></tr>`).join('')}</tbody></table></div>
          <p class="muted small">Campsites that can hold up to ${pricing.FREE_CAMPERS} campers are free. Larger ones pay a flat ${rand(pricing.FEE_ZAR)} a month.</p>
        </div>`;
    },

    usage() {
      const real = usageFrom === 'browser';
      const u = usageTotals(), prev = usageTotals(1);
      const visitData = series((d) => usageDay(d).visits);
      const rows = (names, counts) => Object.entries(names).map(([k, l]) => [l, counts[k] || 0]).sort((a, b) => b[1] - a[1]);
      const steps = [['All visits', u.visits], ...Object.entries(HC_USAGE.STEPS).map(([k, l]) => [l, u.steps[k] || 0])];
      app.innerHTML = `
        <div class="spread"><h1>Site usage</h1><div class="head-controls">
          <div class="seg" role="group" aria-label="Which visits"><button data-from="sample" aria-pressed="${!real}">Sample visits</button><button data-from="browser" aria-pressed="${real}">This browser</button></div>
          ${periodPicker()}</div></div>
        ${real
          ? '<div class="demo-note"><strong>Real visits, from this browser only.</strong> Open the guest site or the manager console and the counts here go up. The demo has no server, so visits by other people can’t be counted yet.</div>'
          : '<div class="demo-note"><strong>Sample figures.</strong> These visits are made up. Choose “This browser” for real counts of your own visits to the demo.</div>'}
        <div class="kpis">
          ${kpi(num(u.visits), 'Visits', delta(u.visits, prev.visits))}
          ${kpi(num(sum(Object.values(u.pages), (n) => n)), 'Pages opened', u.visits ? `${(sum(Object.values(u.pages), (n) => n) / u.visits).toFixed(1)} a visit` : '')}
          ${kpi(pct(u.phone, u.visits), 'On a phone')}
          ${kpi(pct(u.steps.done || 0, u.visits), 'Visits that led to a booking', delta((u.steps.done || 0) / (u.visits || 1), (prev.steps.done || 0) / (prev.visits || 1)))}
        </div>
        <div class="card" style="margin-top:var(--s4)"><h2 class="h3">Visits ${per()}</h2>${chart(visitData, { type: 'line', unit: 'visits', name: 'Visits' })}</div>
        <div class="grid grid-2 admin-grid">
          <div class="card"><h2 class="h3">How far visits get</h2>${hbars(steps)}<p class="muted small">${u.steps.start ? `${pct(u.steps.done || 0, u.steps.start)} of the visits that start a booking finish it.` : 'No bookings started in this period.'}</p></div>
          <div class="card"><h2 class="h3">Where visits come from</h2>${hbars(rows(HC_USAGE.SOURCES, u.sources))}</div>
          <div class="card full"><h2 class="h3">Pages opened</h2>${hbars(rows(HC_USAGE.PAGES, u.pages))}</div>
        </div>
        ${real ? '<div class="actions"><button class="btn secondary" id="clearUsage">Clear this browser’s counts</button></div>' : ''}`;
      app.querySelectorAll('[data-from]').forEach((b) => b.addEventListener('click', () => { usageFrom = b.dataset.from; route(); focusOn(`[data-from="${usageFrom}"]`); }));
      document.getElementById('clearUsage')?.addEventListener('click', (e) => {
        if (!e.target.dataset.armed) { e.target.dataset.armed = '1'; e.target.textContent = 'Click again to clear the counts'; return; }
        HC_USAGE.clear(); route(); toast('Counts cleared');
      });
    },

    bookings() {
      const now = made(), before = made(1);
      const t = HC.today();
      const coming = books.filter((b) => ['pending', 'confirmed'].includes(b.status) && b.arrive >= t && b.arrive < HC.addDays(t, 7));
      const byCamp = tally(now, (b) => b.campsite);
      const cancelled = (l) => l.filter((b) => b.status === 'cancelled').length;
      const started = camps.filter((c) => c.startedOn);
      if (filters.campsite !== 'all' && !camp(filters.campsite)) filters.campsite = 'all';
      const q = filters.q.trim().toLowerCase();
      const list = now.filter((b) => (filters.campsite === 'all' || b.campsite === filters.campsite) &&
        (filters.status === 'all' || b.status === filters.status) && (!q || b.ref.toLowerCase().includes(q)))
        .sort((a, b) => b.made.localeCompare(a.made) || a.arrive.localeCompare(b.arrive));
      app.innerHTML = `
        <div class="spread"><h1>Bookings</h1>${periodPicker()}</div>
        ${sampleNote()}
        <div class="kpis">
          ${kpi(num(now.length), 'Bookings made', delta(now.length, before.length))}
          ${kpi(num(sum(coming, (b) => b.people)), 'Guests arriving in the next 7 days', plural(coming.length, 'booking'))}
          ${kpi(num(books.filter((b) => b.status === 'pending').length), 'Waiting for a campsite to approve')}
          ${kpi(pct(cancelled(now), now.length), 'Cancelled', `${pct(cancelled(before), before.length)} in the ${PERIODS[period]} before`)}
        </div>
        <div class="grid grid-2 admin-grid">
          <div class="card"><h2 class="h3">Bookings made ${per()}</h2>${chart(series((d) => now.filter((b) => b.made === d).length), { unit: 'bookings', name: 'Bookings made' })}</div>
          <div class="card"><h2 class="h3">Bookings made at each campsite</h2>${hbars(started.map((c) => [esc(c.name), byCamp[c.id] || 0]).sort((a, b) => b[1] - a[1]))}</div>
        </div>
        <div class="card" style="margin-top:var(--s4)">
          <h2 class="h3">All bookings made in this period</h2>
          <div class="row">
            <div><label for="fq">Reference</label><input id="fq" type="search" placeholder="CP-" value="${esc(filters.q)}"></div>
            <div><label for="fc">Campsite</label><select id="fc"><option value="all">All campsites</option>${started.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div>
            <div><label for="fs">Status</label><select id="fs"><option value="all">Any status</option>${Object.entries(HC.STATUS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
            <div style="flex:0 0 auto;align-self:end"><button class="btn secondary" id="csv">Export ${num(list.length)} as CSV</button></div>
          </div>
          <div class="table-wrap" style="margin-top:var(--s3)"><table><thead><tr><th>Ref</th><th>Campsite</th><th>Made</th><th>Arrives</th><th class="r">Nights</th><th class="r">Guests</th><th>Booked by</th><th>Status</th></tr></thead>
          <tbody>${list.slice(0, shown).map((b) => `<tr><td><strong>${esc(b.ref)}</strong></td><td>${esc(camp(b.campsite).name)}</td><td>${short(b.made)}</td><td>${short(b.arrive)}</td><td class="r">${HC.nights(b.arrive, b.depart)}</td><td class="r">${b.people}</td><td>${esc(b.source)}</td><td>${statusBadge(b.status)}</td></tr>`).join('') || '<tr><td colspan="8" class="empty">No bookings match. Try a longer period or another status.</td></tr>'}</tbody></table></div>
          ${list.length > shown ? `<div class="actions"><button class="btn secondary" id="more">Show ${Math.min(PAGE, list.length - shown)} more of ${num(list.length - shown)}</button></div>` : ''}
          <p class="muted small">Guests’ names and contact details stay with each campsite, so they aren’t shown here.</p>
        </div>`;
      document.getElementById('fc').value = filters.campsite;
      document.getElementById('fs').value = filters.status;
      document.getElementById('fc').onchange = (e) => { filters.campsite = e.target.value; shown = PAGE; route(); focusOn('#fc'); };
      document.getElementById('fs').onchange = (e) => { filters.status = e.target.value; shown = PAGE; route(); focusOn('#fs'); };
      document.getElementById('fq').oninput = (e) => { filters.q = e.target.value; shown = PAGE; route(); const i = focusOn('#fq'); i.setSelectionRange(i.value.length, i.value.length); };
      document.getElementById('more')?.addEventListener('click', () => { shown += PAGE; route(); });
      document.getElementById('csv').onclick = () => HC.download(`all-bookings-${t}.csv`, HC.toCSV([
        ['Ref', 'Campsite', 'Made', 'Arrive', 'Depart', 'Nights', 'Guests', 'Booked by', 'Status', 'Sample data'],
        ...list.map((b) => [b.ref, camp(b.campsite).name, b.made, b.arrive, b.depart, HC.nights(b.arrive, b.depart), b.people, b.source, HC.STATUS[b.status], camp(b.campsite).sample ? 'yes' : 'demo campsite']),
      ]));
    },

    onboarding() {
      const total = Object.keys(P.CHECKLIST).length;
      const counts = tally(camps, (c) => c.stage);
      const wentLive = camps.filter((c) => c.dates.live && c.dates.contacted);
      const avg = wentLive.length ? Math.round(sum(wentLive, (c) => HC.nights(c.dates.contacted, c.dates.live)) / wentLive.length) : null;
      const stages = Object.keys(P.STAGES);
      const list = camps.filter((c) => stageTab === 'all' || c.stage === stageTab)
        .sort((a, b) => stages.indexOf(a.stage) - stages.indexOf(b.stage) || P.daysInStage(b) - P.daysInStage(a));
      const waiting = camps.filter(P.onboarding);
      app.innerHTML = `
        <div class="spread"><h1>Onboarding</h1><button class="btn" id="addCamp">+ Add campsite</button></div>
        <div class="demo-note"><strong>Sample campsites.</strong> You can add and change campsites here, but it’s saved in this browser only, so another person or device won’t see it.</div>
        <div class="kpis">
          ${kpi(waiting.length, 'Being onboarded', `room for ${num(sum(waiting, (c) => c.heads))} campers`)}
          ${kpi(waiting.filter((c) => P.daysInStage(c) > 14).length, 'Stuck for over 14 days')}
          ${kpi(counts.pilot || 0, 'On a free pilot')}
          ${kpi(avg === null ? 'n/a' : `${avg}<span class="unit"> days</span>`, 'First contact to live, on average')}
        </div>
        <div class="card" style="margin-top:var(--s4)">
          <div class="type-tabs" role="group" aria-label="Stage">${[['all', 'All'], ...Object.entries(P.STAGES)].map(([k, l]) => `<button class="tab" data-stage="${k}" aria-pressed="${stageTab === k}">${l} ${k === 'all' ? camps.length : counts[k] || 0}</button>`).join('')}</div>
          <div class="table-wrap"><table><thead><tr><th>Campsite</th><th>Stage</th><th class="r">Days in stage</th><th>Setup</th><th>Next step</th><th>Assigned to</th></tr></thead>
          <tbody>${list.map((c) => `<tr>
            <td><button class="linklike" data-camp="${c.id}">${esc(c.name)}</button><br><span class="muted small nowrap">${esc(c.region)}${c.region ? ' · ' : ''}${plural(c.heads, 'camper')}</span></td>
            <td>${c.own ? stageBadge(c) : `<select class="stage-pick" data-move="${c.id}" aria-label="Stage for ${esc(c.name)}">${Object.entries(P.STAGES).map(([k, l]) => `<option value="${k}" ${c.stage === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`}</td>
            <td class="r">${P.daysInStage(c)}${P.onboarding(c) && P.daysInStage(c) > 14 ? '<br><span class="badge pending">Stuck</span>' : ''}</td>
            <td><span class="setup"><span class="week-bar"><i style="width:${(c.done.length / total) * 100}%"></i></span> ${c.done.length} of ${total}</span></td>
            <td class="wraps">${esc(c.next) || '<span class="muted">Nothing planned</span>'}</td>
            <td>${esc(c.owner) || '<span class="muted">Nobody</span>'}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">No campsites at this stage.</td></tr>'}</tbody></table></div>
        </div>
        <div class="actions"><button class="btn secondary" id="resetPlat">Put the sample campsites back</button></div>`;
      document.getElementById('addCamp').onclick = () => campForm();
      app.querySelectorAll('[data-stage]').forEach((b) => b.addEventListener('click', () => { stageTab = b.dataset.stage; route(); focusOn(`[data-stage="${stageTab}"]`); }));
      app.querySelectorAll('[data-move]').forEach((s) => s.addEventListener('change', () => {
        const c = plat.campsites.find((x) => x.id === s.dataset.move);
        P.setStage(c, s.value);
        commit(`${c.name} moved to ${P.STAGES[c.stage]}`);
        app.querySelector(`[data-move="${c.id}"]`)?.focus();
      }));
      document.getElementById('resetPlat').onclick = (e) => {
        if (!e.target.dataset.armed) { e.target.dataset.armed = '1'; e.target.textContent = 'Click again. Your changes here will be lost'; return; }
        P.reset(); stageTab = 'all'; read(); route(); toast('Sample campsites restored');
      };
    },

    statistics() {
      const t = HC.today();
      const d0 = HC.parse(t);
      const months = Array.from({ length: 6 }, (_, i) => {
        const first = new Date(d0.getFullYear(), d0.getMonth() - 5 + i, 1);
        const last = HC.fmt(new Date(first.getFullYear(), first.getMonth() + 1, 0));
        const label = first.toLocaleDateString(undefined, { month: 'short' });
        return { label, full: first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) + (i === 5 ? ', so far' : ''), day: last > t ? t : last };
      });
      const kept = books.filter((b) => !['cancelled', 'no_show'].includes(b.status));
      const nights = range(HC.addDays(t, -7), 7);
      const filled = (c) => sum(kept.filter((b) => b.campsite === c.id && b.arrive < t && b.depart > nights[0]), (b) => b.people * nights.filter((d) => b.arrive <= d && d < b.depart).length) / (c.heads * 7 || 1);
      const running = camps.filter(P.running);
      const now = made();
      const stays = now.filter((b) => !['cancelled', 'no_show'].includes(b.status));
      const avg = (f) => (stays.length ? (sum(stays, f) / stays.length).toFixed(1) : 'n/a');
      const by = tally(now, (b) => b.source);
      const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
      const dow = tally(stays, (b) => (HC.parse(b.arrive).getDay() + 6) % 7);
      const income = sum(live(), fee);
      app.innerHTML = `
        <h1>Statistics</h1>
        ${sampleNote()}
        <h2>The business</h2>
        <div class="kpis">
          ${kpi(live().filter(fee).length, 'Paying campsites', `${plural(live().filter((c) => !fee(c)).length, 'more is', 'more are')} live on the free tier`)}
          ${kpi(num(sum(running, (c) => c.heads)), 'Maximum campers', 'Across live and pilot campsites')}
          ${kpi(rand(income), 'Income a month', `${rand(income * 12)} a year at this level`)}
          ${kpi(rand(sum(camps.filter((c) => c.stage === 'pilot'), fee)), 'More a month if every pilot goes live')}
        </div>
        <div class="grid grid-2 admin-grid">
          <div class="card"><h2 class="h3">Campsites using Campelo</h2>${chart(months.map((m) => ({ ...m, value: camps.filter((c) => P.wasRunning(c, m.day)).length })), { unit: 'campsites', name: 'Campsites' })}</div>
          <div class="card"><h2 class="h3">Income a month</h2>${chart(months.map((m) => ({ ...m, value: sum(camps.filter((c) => P.wasLive(c, m.day)), fee) })), { fmt: rand, name: 'Income a month' })}<p class="muted small">From campsites live at the end of each month, at the size they are today.</p></div>
        </div>
        <div class="spread" style="margin-top:var(--s6)"><h2 style="margin:0">Bookings made in the last ${PERIODS[period]}</h2>${periodPicker()}</div>
        <div class="kpis" style="margin-top:var(--s3)">
          ${kpi(avg((b) => HC.nights(b.arrive, b.depart)), 'Nights in an average stay')}
          ${kpi(avg((b) => b.people), 'Guests in an average booking')}
          ${kpi(avg((b) => Math.max(0, HC.nights(b.made, b.arrive))), 'Days booked ahead, on average')}
          ${kpi(pct(now.filter((b) => b.status === 'cancelled').length, now.length), 'Cancelled')}
        </div>
        <div class="grid grid-2 admin-grid">
          <div class="card"><h2 class="h3">How bookings are made</h2>${hbars([['Online, by the guest', by.online || 0], ['By phone', by.phone || 0], ['Walk-in', by['walk-in'] || 0]].map(([l, v]) => [l, v, pct(v, now.length)]))}</div>
          <div class="card"><h2 class="h3">Day guests arrive</h2>${hbars(days.map((l, i) => [l, dow[i] || 0]))}</div>
        </div>
        <div class="card" style="margin-top:var(--s4)"><h2 class="h3">How full each campsite was, last 7 nights</h2>${hbars(running.map((c) => [esc(c.name), filled(c) * 100, `${Math.round(filled(c) * 100)}%`]).sort((a, b) => b[1] - a[1]), { max: 100 })}<p class="muted small">Guests staying, as a share of the most each campsite can hold.</p></div>`;
    },
  };

  // ---------- campsite details ----------
  function campForm(c) {
    const isNew = !c;
    c ||= { id: HC.uid('c'), name: '', region: '', heads: 0, stage: 'contacted', dates: { contacted: HC.today() }, next: '', owner: '', notes: '', done: [], sample: false, startedOn: null };
    const seen = isNew ? c : camp(c.id); // the demo campsite's name and size come from its own settings
    const steps = [...P.ORDER, 'closed'].filter((s) => c.dates[s]);
    const m = modal(`
      <h2>${isNew ? 'Add a campsite' : esc(seen.name)}</h2>
      ${isNew ? '' : `<p>${stageBadge(c)} <span class="muted small">${steps.map((s) => `${P.STAGES[s]} ${short(c.dates[s])}`).join(' · ')}</span></p>`}
      <form id="cf">
        ${c.own ? `<p class="muted small">This is the demo campsite. Change its name and sites in the <a href="manager.html#sites">manager console</a>.</p>` : `
        <div class="row">
          <div class="field" style="flex:2 1 220px"><label for="cName">Name</label><input id="cName" name="name" required value="${esc(c.name)}"></div>
          <div class="field"><label for="cRegion">Region</label><input id="cRegion" name="region" value="${esc(c.region)}"></div>
        </div>
        <div class="row">
          <div class="field"><label for="cHeads">Max occupancy</label><input id="cHeads" name="heads" type="number" inputmode="numeric" min="0" step="1" value="${c.heads || ''}"><div class="hint" id="feeHint"></div></div>
          <div class="field"><label for="cStage">Stage</label><select id="cStage" name="stage">${Object.entries(P.STAGES).map(([k, l]) => `<option value="${k}" ${c.stage === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        </div>`}
        <div class="row">
          <div class="field" style="flex:2 1 220px"><label for="cNext">Next step</label><input id="cNext" name="next" value="${esc(c.next)}"></div>
          <div class="field"><label for="cOwner">Assigned to</label><input id="cOwner" name="owner" value="${esc(c.owner)}"></div>
        </div>
        <fieldset><legend>Setup checklist</legend>${Object.entries(P.CHECKLIST).map(([k, l]) => `<label class="check"><input type="checkbox" name="done" value="${k}" ${c.done.includes(k) ? 'checked' : ''}> ${l}</label>`).join('')}</fieldset>
        <div class="field"><label for="cNotes">Notes</label><textarea id="cNotes" name="notes">${esc(c.notes)}</textarea></div>
        <div class="actions"><button class="btn" type="submit">Save</button>${isNew || c.own ? '' : '<button class="btn danger" type="button" id="cDel">Remove</button>'}</div>
      </form>`, isNew ? 'Add a campsite' : seen.name);
    const f = m.querySelector('#cf');
    const heads = () => Math.max(0, Math.round(+f.heads.value || 0));
    if (!c.own) {
      const hint = () => { const n = heads(); m.querySelector('#feeHint').textContent = n ? (pricing.monthlyFee(n) ? `${rand(pricing.monthlyFee(n))} a month once live` : 'Free at this size') : 'The most people it can hold'; };
      f.heads.addEventListener('input', hint); hint();
      f.name.focus();
    } else f.next.focus();
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!c.own) {
        const name = f.elements.name.value.trim();
        if (!name) { f.elements.name.focus(); return; }
        Object.assign(c, { name, region: f.region.value.trim(), heads: heads() });
        P.setStage(c, f.stage.value);
      }
      Object.assign(c, {
        next: f.next.value.trim(), owner: f.owner.value.trim(), notes: f.notes.value.trim(),
        done: [...f.querySelectorAll('[name=done]:checked')].map((x) => x.value),
      });
      if (isNew) { plat.campsites.push(c); stageTab = 'all'; }
      closeModal(); commit(isNew ? 'Campsite added' : 'Campsite saved');
    });
    m.querySelector('#cDel')?.addEventListener('click', (e) => {
      if (!e.target.dataset.armed) { e.target.dataset.armed = '1'; e.target.textContent = 'Click again to remove'; return; }
      plat.campsites = plat.campsites.filter((x) => x !== c);
      closeModal(); commit('Campsite removed');
    });
  }

  function commit(msg) { P.save(plat); read(); route(); toast(msg); }
  const focusOn = (sel) => { const el = app.querySelector(sel); el?.focus(); return el; };

  // ---------- router ----------
  function route() {
    const name = location.hash.slice(1);
    const view = Object.hasOwn(views, name) ? name : 'overview';
    document.querySelectorAll('[data-view]').forEach((a) => {
      a.classList.toggle('active', a.dataset.view === view);
      if (a.dataset.view === view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    views[view]();
    app.querySelectorAll('[data-period]').forEach((b) => b.addEventListener('click', () => { period = +b.dataset.period; shown = PAGE; route(); focusOn(`[data-period="${period}"]`); }));
    app.querySelectorAll('[data-camp]').forEach((b) => b.addEventListener('click', () => campForm(plat.campsites.find((c) => c.id === b.dataset.camp))));
    bindCharts();
  }
  window.addEventListener('hashchange', () => { closeModal(); route(); window.scrollTo(0, 0); });
  // Another tab made a booking, visited a page or changed onboarding. Leave an open form alone.
  window.addEventListener('storage', (e) => {
    if (![HC.KEY, P.KEY, HC_USAGE.KEY].includes(e.key)) return;
    if (document.getElementById('modal')) return;
    read(); route();
  });
  route();
})();
