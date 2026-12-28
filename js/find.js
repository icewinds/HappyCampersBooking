// Campsite finder: pick where you are, set a drive-time range, see campsites in reach.
(() => {
  const { esc } = HC;
  const D = HC_DIRECTORY;
  const app = document.getElementById('app');
  document.getElementById('logo').innerHTML = HC_ART.logo();
  HC_ART.mobileNav();
  const KEY = 'happy-campers-finder';
  const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
  const state = Object.assign({ from: 'Cape Town', lat: null, lng: null, min: 0, max: 4, q: '', sort: 'drive' }, saved);
  const persist = () => localStorage.setItem(KEY, JSON.stringify(state));

  // Straight-line distance times a road factor, at an average open-road speed.
  // A real version would ask a routing service; this is an estimate for the demo.
  const ROAD_FACTOR = 1.3, KMH = 80;
  const km = (a, b) => {
    const r = (x) => (x * Math.PI) / 180, R = 6371;
    const dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  };
  const drive = (a, b) => { const road = km(a, b) * ROAD_FACTOR; return { km: road, h: road / KMH }; };
  const hm = (h) => { const m = Math.max(5, Math.round((h * 60) / 5) * 5); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}`; };

  const origin = () => {
    if (state.from === 'here' && state.lat != null) return { name: 'your location', lat: state.lat, lng: state.lng };
    return D.places.find((p) => p.name === state.from) || D.places[0];
  };

  function ownSite() {
    const st = HC.load().settings;
    return { own: true, name: st.name, area: 'Swellendam', lat: -34.03, lng: 20.45, kinds: ['Tents', 'Caravans', 'Cabins', 'Glamping'], tagline: st.tagline };
  }

  function render() {
    const o = origin();
    const hours = [0, 1, 2, 3, 4, 5, 6];
    app.innerHTML = `
      <section class="guest-hero">${HC_ART.hero()}<div class="inner">
        <h1>Say hello to your next campsite</h1>
        <p>Choose where you're starting from and how far you're happy to drive.</p>
      </div></section>
      <div class="searchbar">
        <form id="finder" aria-label="Find a campsite">
          <div class="wide"><label for="from">Starting from</label>
            <select id="from">
              <option value="here" ${state.from === 'here' ? 'selected' : ''}>${state.lat != null ? 'My current location' : 'Use my current location'}</option>
              ${D.places.map((p) => `<option ${p.name === state.from ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
            </select></div>
          <div><label for="min">Drive at least</label>
            <select id="min">${hours.slice(0, 6).map((h) => `<option value="${h}" ${h === state.min ? 'selected' : ''}>${h ? h + (h === 1 ? ' hour' : ' hours') : 'Any time'}</option>`).join('')}</select></div>
          <div><label for="max">Drive at most</label>
            <select id="max">${hours.slice(1).map((h) => `<option value="${h}" ${h === state.max ? 'selected' : ''}>${h} ${h === 1 ? 'hour' : 'hours'}</option>`).join('')}<option value="99" ${state.max === 99 ? 'selected' : ''}>No limit</option></select></div>
          <div class="wide"><label for="q">Name or town</label><input id="q" type="search" placeholder="e.g. Montagu, river" value="${esc(state.q)}"></div>
        </form>
      </div>
      <div class="wrap">
        <p class="demo-note" role="note"><strong>Demo listings.</strong> These are real Western Cape campsites, shown only to demonstrate location search. They are not Campelo partners and can't be booked here. Ratings are from Google as of ${esc(D.asOf)}. Drive times are rough estimates.</p>
        <div id="locMsg" role="status" class="muted small"></div>
        <div id="list"></div>
      </div>`;
    const f = document.getElementById('finder');
    f.from.addEventListener('change', () => {
      if (f.from.value === 'here') return locate();
      state.from = f.from.value; persist(); renderList();
    });
    f.min.addEventListener('change', () => { state.min = +f.min.value; if (state.max <= state.min) { state.max = state.min + 1; f.max.value = String(state.max); } persist(); renderList(); });
    f.max.addEventListener('change', () => { state.max = +f.max.value; if (state.min >= state.max) { state.min = 0; f.min.value = '0'; } persist(); renderList(); });
    f.q.addEventListener('input', () => { state.q = f.q.value; persist(); renderList(); });
    f.addEventListener('submit', (e) => e.preventDefault());
    if (state.from === 'here' && state.lat == null) state.from = 'Cape Town';
    renderList();
  }

  function locate() {
    const msg = document.getElementById('locMsg');
    const fail = (why) => { msg.textContent = `${why} Pick a town instead.`; document.getElementById('from').value = state.from === 'here' ? 'here' : state.from; };
    if (!navigator.geolocation) return fail("This browser can't share your location.");
    msg.textContent = 'Finding your location…';
    navigator.geolocation.getCurrentPosition((p) => {
      Object.assign(state, { from: 'here', lat: +p.coords.latitude.toFixed(3), lng: +p.coords.longitude.toFixed(3) });
      persist(); msg.textContent = 'Using your current location. It stays in this browser.';
      document.getElementById('from').options[0].textContent = 'My current location';
      renderList();
    }, () => fail("We couldn't get your location."), { timeout: 10000, maximumAge: 600000 });
  }

  function card(x) {
    const kinds = x.kinds.map((k) => `<span class="chip">${esc(k)}</span>`).join('');
    const time = `<span class="drive"><strong>about ${hm(x.d.h)}</strong> drive · ${Math.round(x.d.km)} km</span>`;
    if (x.own) return `
      <article class="find-card own">
        <div class="top"><span class="badge checked_in">Bookable demo</span>${time}</div>
        <h2 class="h3">${esc(x.name)}</h2>
        <p class="muted">${esc(x.area)} · ${esc(x.tagline)}</p>
        <div class="chips">${kinds}</div>
        <div class="actions"><a class="btn cta" href="guest.html#book">See dates and book</a></div>
      </article>`;
    return `
      <article class="find-card">
        <div class="top"><span class="badge">Demo listing</span>${time}</div>
        <h2 class="h3">${esc(x.name)}</h2>
        <p class="muted">${esc(x.area)} · <span class="rating">${x.rating.toFixed(1)} on Google</span> (${x.reviews} reviews)</p>
        <div class="chips">${kinds}</div>
        <div class="actions"><a class="btn secondary" href="${esc(x.maps)}" target="_blank" rel="noopener">View on Google Maps ↗</a><span class="muted small">Not on Campelo yet</span></div>
      </article>`;
  }

  function renderList() {
    const o = origin();
    const q = state.q.trim().toLowerCase();
    const all = [ownSite(), ...D.listings].map((x) => ({ ...x, d: drive(o, x) }));
    const match = all.filter((x) => !q || (x.name + ' ' + x.area + ' ' + x.kinds.join(' ')).toLowerCase().includes(q));
    const inRange = match.filter((x) => x.d.h >= state.min && x.d.h <= state.max).sort((a, b) => a.d.h - b.d.h);
    const outside = match.filter((x) => !inRange.includes(x)).sort((a, b) => a.d.h - b.d.h);
    const range = state.max === 99 ? (state.min ? `over ${state.min} h` : 'any distance') : state.min ? `${state.min} to ${state.max} h` : `within ${state.max} h`;
    const list = document.getElementById('list');
    list.innerHTML = `
      <div class="results-head"><div><h2>${inRange.length} ${inRange.length === 1 ? 'campsite' : 'campsites'} ${esc(range)} from ${esc(o.name)}</h2>
        <p class="muted small">Closest first</p></div></div>
      ${inRange.length ? `<div class="grid grid-3">${inRange.map(card).join('')}</div>` : `<div class="card"><h3>Nothing in that range</h3><p class="muted">Try a longer drive, or clear the name search.</p></div>`}
      ${outside.length && !q ? `<details class="more"><summary>${outside.length} more outside your drive time</summary><div class="grid grid-3">${outside.map(card).join('')}</div></details>` : ''}
      ${outside.length && q ? `<h3 class="sub">Also matching, outside your drive time</h3><div class="grid grid-3">${outside.map(card).join('')}</div>` : ''}`;
  }

  if (HC.currentAccount(HC.load())) document.getElementById('accountLink').textContent = 'My account';
  HC_USAGE.page('find');
  render();
})();
