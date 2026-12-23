/* Inline SVG artwork: logo, stay-type bands, landing scene, site-map layout. */
const HC_ART = (() => {
  const logo = (size = 28) => `
    <svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="16" fill="#f2b38f"/>
      <path d="M4 26 L16 7 L28 26 Z" fill="#1B4332"/>
      <path d="M16 7 L12.5 26 H19.5 Z" fill="#E65F2B"/>
      <path d="M16 15 L14.2 26 H17.8 Z" fill="#fcefd2"/>
    </svg>`;

  // A small landscape band per stay type, used on site cards.
  const bands = {
    tent: `<rect width="300" height="92" fill="#cfe0d6"/><path d="M0 70 Q80 52 160 66 T300 60 V92 H0Z" fill="#3d7a5f"/>
      <path d="M118 74 L150 30 L182 74Z" fill="#E65F2B"/><path d="M150 30 L142 74 H158Z" fill="#fcefd2"/>
      <path d="M40 74 l12 -34 l12 34z M230 70 l10 -30 l10 30z M255 72 l8 -24 l8 24z" fill="#255a44"/>`,
    rv: `<rect width="300" height="92" fill="#dceeee"/><path d="M0 72 H300 V92 H0Z" fill="#3d7a5f"/>
      <rect x="92" y="38" width="96" height="32" rx="8" fill="#fff" stroke="#2B7A7B" stroke-width="3"/>
      <rect x="104" y="46" width="22" height="12" rx="2" fill="#2B7A7B"/><rect x="134" y="46" width="22" height="12" rx="2" fill="#2B7A7B"/>
      <circle cx="116" cy="72" r="7" fill="#182620"/><circle cx="164" cy="72" r="7" fill="#182620"/>
      <path d="M200 70 v-26 M200 44 h14" stroke="#F2B83E" stroke-width="3"/>`,
    cabin: `<rect width="300" height="92" fill="#fcefd2"/><path d="M0 74 Q120 60 300 72 V92 H0Z" fill="#3d7a5f"/>
      <path d="M112 48 L150 22 L188 48Z" fill="#1B4332"/><rect x="120" y="48" width="60" height="28" fill="#9c5b33"/>
      <rect x="143" y="58" width="14" height="18" fill="#1B4332"/><rect x="126" y="54" width="12" height="10" fill="#f2b38f"/>
      <path d="M40 76 l14 -40 l14 40z M228 74 l12 -36 l12 36z" fill="#255a44"/>`,
    glamping: `<rect width="300" height="92" fill="#1B4332"/><circle cx="240" cy="22" r="9" fill="#fcefd2"/>
      <circle cx="40" cy="18" r="1.5" fill="#fff"/><circle cx="90" cy="30" r="1.2" fill="#fff"/><circle cx="190" cy="14" r="1.4" fill="#fff"/>
      <path d="M0 76 H300 V92 H0Z" fill="#255a44"/><path d="M110 76 Q150 18 190 76Z" fill="#fcefd2"/><path d="M150 32 V76" stroke="#E65F2B" stroke-width="2"/>
      <path d="M100 40 q50 14 100 0" stroke="#F2B83E" stroke-width="1.5" fill="none" stroke-dasharray="2 5"/>`,
    lodge: `<rect width="300" height="92" fill="#dceeee"/><path d="M0 68 H300 V92 H0Z" fill="#2B7A7B"/>
      <path d="M0 64 Q150 58 300 64 V70 H0Z" fill="#3d7a5f"/>
      <path d="M90 42 L150 14 L210 42Z" fill="#1B4332"/><rect x="100" y="42" width="100" height="24" fill="#9c5b33"/>
      <rect x="110" y="48" width="18" height="10" fill="#f2b38f"/><rect x="172" y="48" width="18" height="10" fill="#f2b38f"/><rect x="142" y="48" width="16" height="18" fill="#1B4332"/>`,
  };
  const band = (type) => `<svg class="art" viewBox="0 0 300 92" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${bands[type] || bands.tent}</svg>`;

  const scene = () => {
    const stars = Array.from({ length: 48 }, (_, i) => {
      const x = (i * 137.5) % 1440, y = (i * 53.3) % 230;
      const tw = i % 3 === 0 ? ` class="twinkle" style="animation-delay:${((i * 0.37) % 4).toFixed(2)}s"` : '';
      return `<circle${tw} cx="${x.toFixed(0)}" cy="${(y + 10).toFixed(0)}" r="${(i % 3) * .5 + .8}" fill="#fff" opacity="${.35 + (i % 4) * .15}"/>`;
    }).join('');
    const pines = (x0, n, base, h, col) => Array.from({ length: n }, (_, i) => {
      const x = x0 + i * (h * .55) + ((i * 37) % 17), hh = h * (.75 + ((i * 13) % 10) / 30);
      return `<path d="M${x} ${base} l${hh * .22} -${hh} l${hh * .22} ${hh}z" fill="${col}"/>`;
    }).join('');
    // Shooting stars: a streak that runs down-left, each on its own long cycle
    const shoot = [[420, 40, 9, 1], [900, 20, 13, 5.5], [1300, 70, 17, 10]].map(([x, y, dur, delay]) =>
      `<g class="shoot" style="animation-duration:${dur}s;animation-delay:${delay}s"><line x1="${x}" y1="${y}" x2="${x + 90}" y2="${y - 34}" stroke="url(#streak)" stroke-width="2.2" stroke-linecap="round"/></g>`).join('');
    const embers = Array.from({ length: 7 }, (_, i) =>
      `<circle class="ember" cx="${1052 + ((i * 7) % 18)}" cy="440" r="${1.2 + (i % 3) * .5}" fill="#F2B83E" style="animation-delay:${(i * .55).toFixed(2)}s;animation-duration:${(3 + (i % 3)).toFixed(1)}s"/>`).join('');
    const flies = Array.from({ length: 6 }, (_, i) =>
      `<circle class="firefly" cx="${700 + i * 95}" cy="${430 + ((i * 29) % 50)}" r="1.8" fill="#F2B83E" style="animation-delay:${(i * 1.1).toFixed(1)}s"/>`).join('');
    return `
    <svg class="scene" viewBox="0 0 1440 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1f18"/><stop offset="1" stop-color="#255a44"/></linearGradient>
        <radialGradient id="glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#F2B83E" stop-opacity=".5"/><stop offset=".45" stop-color="#E65F2B" stop-opacity=".18"/><stop offset="1" stop-color="#E65F2B" stop-opacity="0"/></radialGradient>
        <linearGradient id="streak" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      </defs>
      <rect width="1440" height="600" y="-20" fill="url(#sky)"/>
      <g data-depth=".1">${stars}${shoot}</g>
      <g data-depth=".18"><circle cx="1180" cy="110" r="38" fill="#fdf1d4"/><circle cx="1196" cy="100" r="34" fill="#0f2a20"/></g>
      <g data-depth=".3"><path d="M0 360 L180 250 L330 330 L520 210 L700 320 L880 230 L1060 330 L1260 240 L1440 320 V600 H0Z" fill="#1B4332"/></g>
      <g data-depth=".45"><path d="M0 420 Q360 350 720 410 T1440 390 V600 H0Z" fill="#13301f"/>${pines(820, 14, 430, 120, '#0b1f18')}</g>
      <g data-depth=".6">
        <path d="M0 470 Q400 440 760 470 T1440 460 V600 H0Z" fill="#0b1f18"/>
        <circle class="glow" cx="1060" cy="455" r="140" fill="url(#glow)"/>
        <path d="M930 470 L990 380 L1050 470Z" fill="#E65F2B"/><path class="tentlight" d="M990 380 L978 470 H1002Z" fill="#fdf1d4"/>
        <path d="M1100 472 L1150 400 L1200 472Z" fill="#C9481A"/><path class="tentlight" d="M1150 400 L1140 472 H1160Z" fill="#f2b38f"/>
        <g transform="translate(1060 478) scale(1.7) translate(-1060 -478)">
        <path d="M1044 480 l32 -6 M1046 474 l30 6" stroke="#5a3a22" stroke-width="4" stroke-linecap="round"/>
        <g class="fire">
          <path class="flame f1" d="M1060 478 C1046 470 1050 456 1056 448 C1057 458 1062 458 1062 450 C1068 458 1074 468 1060 478Z" fill="#E65F2B"/>
          <path class="flame f2" d="M1060 478 C1052 472 1054 462 1058 456 C1060 463 1064 462 1064 457 C1068 464 1068 472 1060 478Z" fill="#F2B83E"/>
          <path class="flame f3" d="M1060 478 C1057 474 1058 469 1060 465 C1062 469 1064 474 1060 478Z" fill="#fdf1d4"/>
        </g>
        </g>
        ${embers}${flies}
      </g>
    </svg>`;
  };

  // Gentle parallax for the landing scene: layers drift with scroll and pointer.
  // Skipped entirely when the visitor prefers reduced motion.
  const animateScene = (root) => {
    if (!root || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const layers = [...root.querySelectorAll('[data-depth]')].map((g) => ({ g, d: +g.dataset.depth }));
    let px = 0, py = 0, sy = 0, queued = false;
    const paint = () => {
      queued = false;
      layers.forEach(({ g, d }) => { g.style.transform = `translate(${(-px * d * 30).toFixed(1)}px, ${(sy * d * 0.35 - py * d * 14).toFixed(1)}px)`; });
    };
    const ask = () => { if (!queued) { queued = true; requestAnimationFrame(paint); } };
    addEventListener('scroll', () => { sy = Math.min(scrollY, 700); ask(); }, { passive: true });
    root.addEventListener('pointermove', (e) => {
      const r = root.getBoundingClientRect();
      px = (e.clientX - r.left) / r.width - .5; py = (e.clientY - r.top) / r.height - .5; ask();
    });
    root.addEventListener('pointerleave', () => { px = py = 0; ask(); });
  };

  // Fade sections in as they scroll into view.
  const reveal = (sel) => {
    const els = document.querySelectorAll(sel);
    if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .15 });
    els.forEach((el, i) => { el.classList.add('reveal'); el.style.transitionDelay = `${i * 90}ms`; io.observe(el); });
  };

  // Where each seed site sits on the guest site map (viewBox 0 0 800 480).
  const MAP_POS = {
    T1: [110, 128], T2: [196, 100], T3: [140, 250], T4: [232, 272], T5: [70, 368],
    R1: [380, 190], R2: [440, 190], R3: [500, 190], R4: [560, 190],
    C1: [410, 330], C2: [490, 345], C3: [620, 300], G1: [300, 380], L1: [690, 395],
  };
  const mapBase = () => `
    <rect width="800" height="480" fill="#dfe9dc"/>
    <path d="M0 40 C120 60 220 20 320 50 S520 70 600 30 L800 20 V0 H0Z" fill="#9fd0d0"/>
    <path d="M0 40 C120 60 220 20 320 50 S520 70 600 30 L800 20" stroke="#2B7A7B" stroke-width="3" fill="none" opacity=".5"/>
    <ellipse cx="720" cy="450" rx="190" ry="80" fill="#9fd0d0"/>
    <path d="M0 140 C120 150 160 300 30 420" stroke="#c9d9c4" stroke-width="0" fill="none"/>
    <g fill="#9fc09a">${[[40, 300], [80, 420], [30, 220], [260, 440], [330, 130], [600, 110], [700, 160], [760, 260]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="26"/><circle cx="${x + 22}" cy="${y + 10}" r="18"/>`).join('')}</g>
    <path d="M360 0 V110 H700 M360 110 V470 M360 260 H660" stroke="#f6f1df" stroke-width="18" fill="none" stroke-linecap="round"/>
    <path d="M360 0 V110 H700 M360 110 V470 M360 260 H660" stroke="#e2dccb" stroke-width="2" fill="none" stroke-dasharray="8 10"/>
    <g><rect x="380" y="66" width="70" height="30" rx="4" fill="#1B4332"/><text x="415" y="86" text-anchor="middle" font-size="12" font-weight="600" fill="#fff" font-family="IBM Plex Sans, sans-serif">Reception</text></g>
    <g><rect x="250" y="168" width="64" height="26" rx="4" fill="#fff" stroke="#7f8b85"/><text x="282" y="186" text-anchor="middle" font-size="12" fill="#2c3a33" font-family="IBM Plex Sans, sans-serif">Showers</text></g>
    <text class="label" x="120" y="74">River</text><text class="label" x="600" y="460">Lake</text>
    <text class="label" x="366" y="24" font-size="12">Gate</text>`;

  const pos = (site) => (site.map ? [site.map.x, site.map.y] : MAP_POS[site.id] || null);

  // Marker shape per stay type, so a tent reads differently from a cabin on the map.
  const pinShape = (type, x, y) => {
    switch (type) {
      case 'tent': return { d: `<path class="mark" d="M${x} ${y - 20} L${x + 21} ${y + 14} L${x - 21} ${y + 14} Z" stroke-linejoin="round"/>`, ty: y + 9 };
      case 'rv': return { d: `<rect class="mark" x="${x - 23}" y="${y - 14}" width="46" height="28" rx="9"/>`, ty: y + 4 };
      case 'cabin': return { d: `<path class="mark" d="M${x - 18} ${y + 15} V${y - 3} L${x} ${y - 19} L${x + 18} ${y - 3} V${y + 15} Z" stroke-linejoin="round"/>`, ty: y + 8 };
      case 'lodge': return { d: `<path class="mark" d="M${x - 25} ${y + 15} V${y - 3} L${x} ${y - 20} L${x + 25} ${y - 3} V${y + 15} Z" stroke-linejoin="round"/>`, ty: y + 8 };
      default: return { d: `<circle class="mark" cx="${x}" cy="${y}" r="18"/>`, ty: y + 4 };
    }
  };

  // Collapse the top-bar links behind a Menu button on small screens.
  const mobileNav = () => {
    const bar = document.querySelector('.topbar'); const nav = bar?.querySelector('nav');
    if (!nav || bar.querySelector('.menu-btn')) return;
    nav.id = nav.id || 'topnav';
    const btn = document.createElement('button');
    btn.className = 'menu-btn'; btn.type = 'button'; btn.textContent = 'Menu';
    btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', nav.id);
    btn.addEventListener('click', () => {
      const open = nav.classList.toggle('open'); btn.setAttribute('aria-expanded', String(open));
    });
    nav.addEventListener('click', (e) => { if (e.target.closest('a,button')) { nav.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); } });
    bar.insertBefore(btn, nav);
  };

  return { logo, band, scene, animateScene, reveal, MAP_POS, mapBase, pos, pinShape, mobileNav };
})();
