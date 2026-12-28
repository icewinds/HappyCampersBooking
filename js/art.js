/* Inline SVG artwork: the Campelo logo, icons, stay-type bands, scenery, site-map layout. */
const HC_ART = (() => {
  // Logo 8, "All booked": a tick that turns into a tent. The brand allows these versions only.
  const TONES = {
    dark: ['#F2B83E', '#F7F4EB', '#F7F4EB'], // on forest: gold tick, cream tent
    colour: ['#E65F2B', '#1B4332', '#182620'], // on white or cream
  };
  const WORD = 'M144.57 75.89Q137.61 75.89 132.47 72.93Q127.32 69.97 124.51 64.12Q121.7 58.28 121.7 49.54Q121.7 40.81 124.51 34.78Q127.32 28.75 132.47 25.61Q137.61 22.46 144.57 22.46Q151.67 22.46 156.37 25.42Q161.07 28.38 163.88 34.6L154.19 39.63Q153.22 36.37 150.97 34.41Q148.71 32.45 144.57 32.45Q139.61 32.45 136.61 35.67Q133.61 38.89 133.61 45.03V53.32Q133.61 59.39 136.61 62.64Q139.61 65.9 144.57 65.9Q148.71 65.9 151.19 63.64Q153.67 61.38 154.85 58.2L164.03 63.53Q161.14 69.38 156.41 72.63Q151.67 75.89 144.57 75.89ZM205.06 75H198.99Q196.99 75 195.25 74Q193.52 73 192.48 71.04Q191.44 69.08 191.44 66.34V65.38L193.81 68.19H191.15Q190.26 71.97 187.23 73.93Q184.19 75.89 179.75 75.89Q173.91 75.89 170.8 72.74Q167.69 69.6 167.69 64.57Q167.69 60.42 169.73 57.76Q171.76 55.09 175.5 53.76Q179.23 52.43 184.34 52.43H190.48V49.99Q190.48 47.18 189 45.51Q187.52 43.85 184.04 43.85Q180.79 43.85 178.86 45.25Q176.94 46.66 175.68 48.43L169.17 42.66Q171.54 39.18 175.16 37.22Q178.79 35.26 184.86 35.26Q193.07 35.26 197.25 38.92Q201.43 42.59 201.43 49.47V66.49H205.06ZM190.48 58.65H185.15Q181.97 58.65 180.34 59.76Q178.72 60.87 178.72 63.01V64.12Q178.72 66.19 180.05 67.23Q181.38 68.27 183.82 68.27Q185.67 68.27 187.15 67.75Q188.63 67.23 189.56 66.12Q190.48 65.01 190.48 63.23ZM222.34 75H211.39V36.15H222.34V42.74H222.78Q223.82 39.63 226.37 37.45Q228.92 35.26 233.22 35.26Q237.21 35.26 240.02 37.26Q242.84 39.26 244.09 43.11H244.32Q245.35 39.85 248.53 37.56Q251.72 35.26 256.16 35.26Q261.78 35.26 264.78 39.3Q267.77 43.33 267.77 50.65V75H256.82V51.54Q256.82 47.77 255.53 45.95Q254.23 44.14 251.49 44.14Q249.87 44.14 248.39 44.77Q246.91 45.4 245.98 46.66Q245.06 47.92 245.06 49.84V75H234.1V51.54Q234.1 47.77 232.77 45.95Q231.44 44.14 228.78 44.14Q227.22 44.14 225.74 44.77Q224.26 45.4 223.3 46.66Q222.34 47.92 222.34 49.84ZM276.54 89.8V36.15H287.49V42.66H287.86Q288.68 39.41 291.6 37.33Q294.52 35.26 298.3 35.26Q303.26 35.26 306.55 37.59Q309.84 39.92 311.54 44.44Q313.25 48.95 313.25 55.54Q313.25 62.12 311.54 66.67Q309.84 71.23 306.55 73.56Q303.26 75.89 298.3 75.89Q294.52 75.89 291.6 73.78Q288.68 71.67 287.86 68.49H287.49V89.8ZM294.67 67.01Q297.78 67.01 299.81 64.79Q301.85 62.57 301.85 58.94V52.21Q301.85 48.51 299.81 46.33Q297.78 44.14 294.67 44.14Q292.6 44.14 290.97 44.81Q289.34 45.47 288.42 46.77Q287.49 48.06 287.49 49.84V61.31Q287.49 63.09 288.42 64.38Q289.34 65.68 290.97 66.34Q292.6 67.01 294.67 67.01ZM336.74 75.89Q330.82 75.89 326.64 73.41Q322.46 70.93 320.27 66.34Q318.09 61.75 318.09 55.54Q318.09 49.4 320.2 44.84Q322.31 40.29 326.38 37.78Q330.45 35.26 336.3 35.26Q342.73 35.26 346.69 38.04Q350.65 40.81 352.5 45.33Q354.35 49.84 354.35 55.09V58.35H329.41V58.94Q329.41 62.79 331.52 65.05Q333.63 67.3 338 67.3Q341.48 67.3 343.59 65.9Q345.69 64.49 347.54 62.64L353.02 69.45Q350.43 72.41 346.25 74.15Q342.07 75.89 336.74 75.89ZM336.52 43.33Q334.3 43.33 332.71 44.33Q331.12 45.33 330.26 47.1Q329.41 48.88 329.41 51.32V51.91H343.03V51.25Q343.03 48.88 342.33 47.1Q341.62 45.33 340.18 44.33Q338.74 43.33 336.52 43.33ZM376.96 75H372Q366.38 75 363.75 72.26Q361.12 69.52 361.12 64.34V20.24H372.07V66.49H376.96ZM398.31 75.89Q392.61 75.89 388.54 73.41Q384.47 70.93 382.29 66.34Q380.1 61.75 380.1 55.54Q380.1 49.25 382.29 44.73Q384.47 40.22 388.54 37.74Q392.61 35.26 398.31 35.26Q404 35.26 408.07 37.74Q412.14 40.22 414.33 44.73Q416.51 49.25 416.51 55.54Q416.51 61.75 414.33 66.34Q412.14 70.93 408.07 73.41Q404 75.89 398.31 75.89ZM398.31 67.23Q401.56 67.23 403.34 65.19Q405.11 63.16 405.11 59.53V51.62Q405.11 47.92 403.34 45.92Q401.56 43.92 398.31 43.92Q395.12 43.92 393.31 45.92Q391.5 47.92 391.5 51.62V59.53Q391.5 63.16 393.31 65.19Q395.12 67.23 398.31 67.23Z';
  let marks = 0;
  /** The mark on a 100 x 100 grid. Each copy needs its own mask id. */
  const mark = (tone = 'dark') => {
    const [tick, tent] = TONES[tone], id = `tick${++marks}`;
    return `<mask id="${id}" maskUnits="userSpaceOnUse" x="-5" y="-5" width="110" height="110"><path d="M-5 -5H105V105H-5Z" fill="#fff"/><path d="M8 54L25 80L58 20" fill="none" stroke="#000" stroke-width="25" stroke-linecap="round" stroke-linejoin="round"/></mask>
      <path d="M58 20L92 80" fill="none" stroke="${tent}" stroke-width="15" stroke-linecap="round" mask="url(#${id})"/>
      <path d="M8 54L25 80L58 20" fill="none" stroke="${tick}" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>`;
  };
  /** The full logo, never narrower than the 100px the guidelines ask for. */
  const logo = (tone = 'dark', height = 28) => `
    <svg height="${height}" width="${Math.round((height * 418) / 80)}" viewBox="0 11 418 80" role="img" aria-label="Campelo">${mark(tone)}<path d="${WORD}" fill="${TONES[tone][2]}"/></svg>`;

  // Line icons on a 100 x 100 grid, in the style of the brand's own set. "hi" is the accent.
  const ICONS = {
    sun: '<circle class="hi" cx="50" cy="50" r="17"/><path d="M50 10V18M50 82V90M10 50H18M82 50H90M22 22L27 27M73 73L78 78M78 22L73 27M27 73L22 78"/>',
    tent: '<path d="M12 80L50 20L88 80"/><path class="hi" d="M38 80L50 60L62 80"/>',
    calendar: '<path d="M14 26H86V84H14ZM14 46H86"/><path d="M32 14V30M68 14V30"/><path class="hi" d="M32 65H56"/>',
    booked: '<path d="M14 26H86V84H14Z"/><path d="M32 14V30M68 14V30"/><path class="hi" d="M34 58L46 69L66 46"/>',
    group: '<circle cx="36" cy="32" r="14"/><path d="M10 82C10 50 62 50 62 82"/><path class="hi" d="M72 40V64M60 52H84"/>',
    fire: '<path class="hi" d="M50 12C54 28 72 34 72 52A22 22 0 0 1 28 52C28 42 36 38 38 28C44 32 48 26 50 12Z"/><path d="M16 88L84 78M16 78L84 88"/>',
    page: '<path d="M20 14H80V86H20Z"/><path class="hi" d="M36 40H64M36 60H54"/>',
    settings: '<path d="M12 32H52M76 32H88M12 68H24M48 68H88"/><circle class="hi" cx="64" cy="32" r="11"/><circle class="hi" cx="36" cy="68" r="11"/>',
    trend: '<path d="M14 14V86H88"/><path class="hi" d="M30 66L46 46L60 56L84 26"/>',
    bars: '<path d="M14 86H88"/><path d="M28 86V58M74 86V40"/><path class="hi" d="M51 86V22"/>',
    flag: '<path d="M24 90V12"/><path class="hi" d="M24 18H80L66 36L80 54H24"/>',
  };
  const icon = (name, size = 18) => `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 100 100" fill="none" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
  const VIEW_ICONS = {
    dashboard: 'sun', calendar: 'calendar', bookings: 'booked', visitors: 'group', sites: 'tent', extras: 'fire', billing: 'page', settings: 'settings',
    overview: 'sun', usage: 'trend', onboarding: 'flag', statistics: 'bars',
  };
  const navIcons = () => document.querySelectorAll('.side [data-view]').forEach((a) => a.insertAdjacentHTML('afterbegin', icon(VIEW_ICONS[a.dataset.view])));

  // A small landscape band per stay type, used on site cards: soft hills, flat colour, no
  // outlines, and the mark as the tent.
  const hills = (far, near) => `<path d="M0 58C60 38 120 44 180 54S270 60 300 46V92H0Z" fill="${far}"/><path d="M0 78C80 62 190 62 300 76V92H0Z" fill="${near}"/>`;
  const bands = {
    tent: `<rect width="300" height="92" fill="#2B7A7B"/><circle cx="236" cy="24" r="11" fill="#F7F4EB"/>${hills('#235f5c', '#1B4332')}<g transform="translate(118 12) scale(.72)">${'@MARK@'}</g>`,
    rv: `<rect width="300" height="92" fill="#cfe5e4"/><circle cx="52" cy="24" r="11" fill="#F2B83E"/>${hills('#7fb3a4', '#3d7a5f')}
      <path d="M100 34h78a14 14 0 0 1 14 14v22H92V42a8 8 0 0 1 8-8Z" fill="#F7F4EB"/><path d="M92 58h100v5H92Z" fill="#E65F2B"/>
      <rect x="104" y="42" width="22" height="11" rx="2" fill="#2B7A7B"/><rect x="134" y="42" width="22" height="11" rx="2" fill="#2B7A7B"/><rect x="166" y="42" width="14" height="28" rx="2" fill="#1B4332"/>
      <circle cx="128" cy="71" r="8" fill="#182620"/><circle cx="128" cy="71" r="3" fill="#F7F4EB"/><path d="M192 66h16v4h-16Z" fill="#182620"/>`,
    cabin: `<rect width="300" height="92" fill="#F2B83E"/><circle cx="238" cy="26" r="11" fill="#F7F4EB"/>${hills('#5d8a55', '#1B4332')}
      <path d="M122 44h56v28h-56Z" fill="#F7F4EB"/><path d="M112 46L150 20L188 46Z" fill="#E65F2B"/><path d="M143 54h14v18h-14Z" fill="#1B4332"/><path d="M128 52h9v9h-9ZM163 52h9v9h-9Z" fill="#2B7A7B"/>`,
    glamping: `<rect width="300" height="92" fill="#1B4332"/><circle cx="240" cy="22" r="10" fill="#F7F4EB"/>
      <g fill="#F7F4EB"><circle cx="40" cy="18" r="1.5"/><circle cx="90" cy="28" r="1.2"/><circle cx="200" cy="14" r="1.4"/><circle cx="66" cy="36" r="1"/></g>${hills('#255a44', '#13301f')}
      <path d="M106 74C120 62 138 44 150 22C162 44 180 62 194 74Z" fill="#F7F4EB"/><path d="M150 40L138 74H162Z" fill="#F2B83E"/>`,
    lodge: `<rect width="300" height="92" fill="#cfe5e4"/><circle cx="56" cy="24" r="11" fill="#F2B83E"/><path d="M0 58C60 38 120 44 180 54S270 60 300 46V92H0Z" fill="#3d7a5f"/><path d="M0 74C80 66 190 66 300 72V92H0Z" fill="#2B7A7B"/>
      <path d="M98 42h104v28H98Z" fill="#F7F4EB"/><path d="M86 44L122 18H178L214 44Z" fill="#1B4332"/><path d="M142 50h16v20h-16Z" fill="#E65F2B"/><path d="M108 50h24v10h-24ZM168 50h24v10h-24Z" fill="#F2B83E"/>`,
  };
  const band = (type) => `<svg class="art" viewBox="0 0 300 92" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${(bands[type] || bands.tent).replace('@MARK@', mark())}</svg>`;

  // Hills, moon and the mark behind the heading of the guest pages.
  const hero = () => `
    <svg viewBox="0 0 1440 300" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
      <circle class="deco" cx="1290" cy="66" r="30" fill="#F7F4EB"/>
      <path d="M0 210C260 120 520 150 800 190S1240 190 1440 110V300H0Z" fill="#255a44"/>
      <path d="M0 262C420 190 940 180 1440 226V300H0Z" fill="#13301f"/>
      <g class="deco" transform="translate(1010 84) scale(1.35)">${mark()}</g>
    </svg>`;

  const scene = () => {
    const stars = Array.from({ length: 40 }, (_, i) => {
      const x = (i * 137.5) % 1440, y = (i * 53.3) % 230;
      const tw = i % 3 === 0 ? ` class="twinkle" style="animation-delay:${((i * 0.37) % 4).toFixed(2)}s"` : '';
      return `<circle${tw} cx="${x.toFixed(0)}" cy="${(y + 10).toFixed(0)}" r="${(i % 3) * .5 + .8}" fill="#F7F4EB" opacity="${.3 + (i % 4) * .14}"/>`;
    }).join('');
    // Shooting stars: a streak that runs down-left, each on its own long cycle
    const shoot = [[420, 40, 9, 1], [900, 20, 13, 5.5], [1300, 70, 17, 10]].map(([x, y, dur, delay]) =>
      `<g class="shoot" style="animation-duration:${dur}s;animation-delay:${delay}s"><line x1="${x}" y1="${y}" x2="${x + 90}" y2="${y - 34}" stroke="url(#streak)" stroke-width="2.2" stroke-linecap="round"/></g>`).join('');
    const embers = Array.from({ length: 7 }, (_, i) =>
      `<circle class="ember" cx="${1282 + ((i * 7) % 18)}" cy="452" r="${1.4 + (i % 3) * .5}" fill="#F2B83E" style="animation-delay:${(i * .55).toFixed(2)}s;animation-duration:${(3 + (i % 3)).toFixed(1)}s"/>`).join('');
    // The small field: curved rows across the front hill
    const rows = [0, 1, 2, 3].map((i) => `<path d="M0 ${540 + i * 26}C420 ${452 + i * 30} 980 ${440 + i * 30} 1440 ${500 + i * 26}" stroke="#255a44" stroke-width="4" fill="none"/>`).join('');
    return `
    <svg class="scene" viewBox="0 0 1440 640" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
      <defs>
        <radialGradient id="glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#F2B83E" stop-opacity=".45"/><stop offset="1" stop-color="#E65F2B" stop-opacity="0"/></radialGradient>
        <linearGradient id="streak" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      </defs>
      <g data-depth=".1">${stars}${shoot}</g>
      <g data-depth=".18"><circle cx="1236" cy="120" r="46" fill="#F7F4EB"/></g>
      <g data-depth=".3"><path d="M-40 420C200 300 480 300 760 370S1240 380 1480 270V680H-40Z" fill="#235f5c"/></g>
      <g data-depth=".45"><path d="M-40 470C240 390 560 360 860 420S1300 440 1480 360V680H-40Z" fill="#255a44"/></g>
      <g data-depth=".6"><path d="M-40 520C400 420 980 410 1480 480V700H-40Z" fill="#13301f"/>${rows}
        <circle class="glow" cx="1290" cy="452" r="130" fill="url(#glow)"/>
        <g transform="translate(980 236) scale(2.75)">${mark()}</g>
        <g transform="translate(1290 474) scale(2) translate(-1060 -478)">
          <path d="M1044 480l32 -6M1046 474l30 6" stroke="#F7F4EB" stroke-width="4" stroke-linecap="round"/>
          <path class="flame f1" d="M1060 476C1046 468 1050 454 1056 446C1057 456 1062 456 1062 448C1068 456 1074 466 1060 476Z" fill="#E65F2B"/>
          <path class="flame f2" d="M1060 476C1052 470 1054 460 1058 454C1060 461 1064 460 1064 455C1068 462 1068 470 1060 476Z" fill="#F2B83E"/>
        </g>${embers}
      </g>
      <path d="M0 640C260 566 1080 560 1440 628V660H0Z" fill="#F7F4EB"/>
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

  return { logo, icon, navIcons, band, hero, scene, animateScene, reveal, MAP_POS, mapBase, pos, pinShape, mobileNav };
})();
