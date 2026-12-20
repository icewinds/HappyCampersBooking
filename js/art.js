/* Inline SVG artwork: logo, stay-type bands, landing scene, site-map layout. */
const HC_ART = (() => {
  const logo = (size = 28) => `
    <svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="16" fill="#f2b38f"/>
      <path d="M4 26 L16 7 L28 26 Z" fill="#173f31"/>
      <path d="M16 7 L12.5 26 H19.5 Z" fill="#b84a17"/>
      <path d="M16 15 L14.2 26 H17.8 Z" fill="#fcefd2"/>
    </svg>`;

  // A small landscape band per stay type, used on site cards.
  const bands = {
    tent: `<rect width="300" height="92" fill="#cfe0d6"/><path d="M0 70 Q80 52 160 66 T300 60 V92 H0Z" fill="#3f7d62"/>
      <path d="M118 74 L150 30 L182 74Z" fill="#b84a17"/><path d="M150 30 L142 74 H158Z" fill="#fcefd2"/>
      <path d="M40 74 l12 -34 l12 34z M230 70 l10 -30 l10 30z M255 72 l8 -24 l8 24z" fill="#1f5340"/>`,
    rv: `<rect width="300" height="92" fill="#e1ecf5"/><path d="M0 72 H300 V92 H0Z" fill="#3f7d62"/>
      <rect x="92" y="38" width="96" height="32" rx="8" fill="#fff" stroke="#2a5f86" stroke-width="3"/>
      <rect x="104" y="46" width="22" height="12" rx="2" fill="#2a5f86"/><rect x="134" y="46" width="22" height="12" rx="2" fill="#2a5f86"/>
      <circle cx="116" cy="72" r="7" fill="#14201b"/><circle cx="164" cy="72" r="7" fill="#14201b"/>
      <path d="M200 70 v-26 M200 44 h14" stroke="#e3a52a" stroke-width="3"/>`,
    cabin: `<rect width="300" height="92" fill="#fcefd2"/><path d="M0 74 Q120 60 300 72 V92 H0Z" fill="#3f7d62"/>
      <path d="M112 48 L150 22 L188 48Z" fill="#173f31"/><rect x="120" y="48" width="60" height="28" fill="#9c5b33"/>
      <rect x="143" y="58" width="14" height="18" fill="#173f31"/><rect x="126" y="54" width="12" height="10" fill="#f2b38f"/>
      <path d="M40 76 l14 -40 l14 40z M228 74 l12 -36 l12 36z" fill="#1f5340"/>`,
    glamping: `<rect width="300" height="92" fill="#173f31"/><circle cx="240" cy="22" r="9" fill="#fcefd2"/>
      <circle cx="40" cy="18" r="1.5" fill="#fff"/><circle cx="90" cy="30" r="1.2" fill="#fff"/><circle cx="190" cy="14" r="1.4" fill="#fff"/>
      <path d="M0 76 H300 V92 H0Z" fill="#1f5340"/><path d="M110 76 Q150 18 190 76Z" fill="#fcefd2"/><path d="M150 32 V76" stroke="#b84a17" stroke-width="2"/>
      <path d="M100 40 q50 14 100 0" stroke="#e3a52a" stroke-width="1.5" fill="none" stroke-dasharray="2 5"/>`,
    lodge: `<rect width="300" height="92" fill="#e1ecf5"/><path d="M0 68 H300 V92 H0Z" fill="#2a5f86"/>
      <path d="M0 64 Q150 58 300 64 V70 H0Z" fill="#3f7d62"/>
      <path d="M90 42 L150 14 L210 42Z" fill="#173f31"/><rect x="100" y="42" width="100" height="24" fill="#9c5b33"/>
      <rect x="110" y="48" width="18" height="10" fill="#f2b38f"/><rect x="172" y="48" width="18" height="10" fill="#f2b38f"/><rect x="142" y="48" width="16" height="18" fill="#173f31"/>`,
  };
  const band = (type) => `<svg class="art" viewBox="0 0 300 92" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${bands[type] || bands.tent}</svg>`;

  const scene = () => {
    const stars = Array.from({ length: 40 }, (_, i) => {
      const x = (i * 137.5) % 1440, y = (i * 53.3) % 230;
      return `<circle cx="${x.toFixed(0)}" cy="${(y + 10).toFixed(0)}" r="${(i % 3) * .5 + .8}" fill="#fff" opacity="${.35 + (i % 4) * .15}"/>`;
    }).join('');
    const pines = (x0, n, base, h, col) => Array.from({ length: n }, (_, i) => {
      const x = x0 + i * (h * .55) + ((i * 37) % 17), hh = h * (.75 + ((i * 13) % 10) / 30);
      return `<path d="M${x} ${base} l${hh * .22} -${hh} l${hh * .22} ${hh}z" fill="${col}"/>`;
    }).join('');
    return `
    <svg class="scene" viewBox="0 0 1440 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1f18"/><stop offset="1" stop-color="#1f5340"/></linearGradient>
        <radialGradient id="glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#f2b38f" stop-opacity=".55"/><stop offset="1" stop-color="#f2b38f" stop-opacity="0"/></radialGradient>
      </defs>
      <rect width="1440" height="560" fill="url(#sky)"/>
      ${stars}
      <circle cx="1180" cy="110" r="38" fill="#fcefd2"/><circle cx="1196" cy="100" r="34" fill="#0f2a20"/>
      <path d="M0 360 L180 250 L330 330 L520 210 L700 320 L880 230 L1060 330 L1260 240 L1440 320 V560 H0Z" fill="#173f31"/>
      <path d="M0 420 Q360 350 720 410 T1440 390 V560 H0Z" fill="#10291f"/>
      ${pines(820, 14, 430, 120, '#0b1f18')}
      <path d="M0 470 Q400 440 760 470 T1440 460 V560 H0Z" fill="#0b1f18"/>
      <circle cx="1040" cy="455" r="130" fill="url(#glow)"/>
      <path d="M930 470 L990 380 L1050 470Z" fill="#b84a17"/><path d="M990 380 L978 470 H1002Z" fill="#fcefd2"/>
      <path d="M1100 472 L1150 400 L1200 472Z" fill="#9c3d11"/><path d="M1150 400 L1140 472 H1160Z" fill="#f2b38f"/>
      <path d="M1046 478 l14 -24 l14 24z" fill="#e3a52a"/><path d="M1053 478 l7 -14 l7 14z" fill="#fcefd2"/>
    </svg>`;
  };

  // Where each seed site sits on the guest site map (viewBox 0 0 800 480).
  const MAP_POS = {
    T1: [110, 128], T2: [196, 100], T3: [140, 250], T4: [232, 272], T5: [70, 368],
    R1: [380, 190], R2: [440, 190], R3: [500, 190], R4: [560, 190],
    C1: [410, 330], C2: [490, 345], C3: [620, 300], G1: [300, 380], L1: [690, 395],
  };
  const mapBase = () => `
    <rect width="800" height="480" fill="#dfe9dc"/>
    <path d="M0 40 C120 60 220 20 320 50 S520 70 600 30 L800 20 V0 H0Z" fill="#a9c7de"/>
    <path d="M0 40 C120 60 220 20 320 50 S520 70 600 30 L800 20" stroke="#2a5f86" stroke-width="3" fill="none" opacity=".5"/>
    <ellipse cx="720" cy="450" rx="190" ry="80" fill="#a9c7de"/>
    <path d="M0 140 C120 150 160 300 30 420" stroke="#c9d9c4" stroke-width="0" fill="none"/>
    <g fill="#9fc09a">${[[40, 300], [80, 420], [30, 220], [260, 440], [330, 130], [600, 110], [700, 160], [760, 260]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="26"/><circle cx="${x + 22}" cy="${y + 10}" r="18"/>`).join('')}</g>
    <path d="M360 0 V110 H700 M360 110 V470 M360 260 H660" stroke="#f6f1df" stroke-width="18" fill="none" stroke-linecap="round"/>
    <path d="M360 0 V110 H700 M360 110 V470 M360 260 H660" stroke="#e2dccb" stroke-width="2" fill="none" stroke-dasharray="8 10"/>
    <g><rect x="380" y="66" width="70" height="30" rx="4" fill="#173f31"/><text x="415" y="86" text-anchor="middle" font-size="12" font-weight="700" fill="#fff" font-family="Public Sans, sans-serif">Reception</text></g>
    <g><rect x="250" y="168" width="64" height="26" rx="4" fill="#fff" stroke="#7f8b85"/><text x="282" y="186" text-anchor="middle" font-size="12" fill="#2c3a33" font-family="Public Sans, sans-serif">Showers</text></g>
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

  return { logo, band, scene, MAP_POS, mapBase, pos, pinShape, mobileNav };
})();
