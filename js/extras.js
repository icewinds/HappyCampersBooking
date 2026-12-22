/*
 * Extras picker: quantity steppers (and day chips for things hired by the day).
 * Shared by the guest site and the manager's booking form. Stock rules live in store.js.
 */
const HC_EXTRAS = (() => {
  const { esc } = HC;
  const NO_LIMIT = 20; // most of one unlimited extra on a single booking

  const money = (db, n) => `${db.settings.currency ?? 'R'}${n.toLocaleString('en-ZA').replace(/,/g, ' ')}`;
  const day = (d) => `${HC.pretty(d, { weekday: 'short' })} ${HC.parse(d).getDate()}`;

  /** "2 × Double kayak (Sat 3, Sun 4)" */
  function label(line) {
    return `${line.qty} × ${line.name}${line.unit === 'day' ? ` (${line.days.map(day).join(', ')})` : ''}`;
  }
  const list = (b) => b.extras.map(label).join(', ');

  /** Summary rows with prices, for receipts and the booking sidebar. */
  function summaryLines(db, lines, arrive, depart) {
    return lines.map((l) => `<div class="summary-line"><span>${esc(label(l))}</span><span>${esc(money(db, HC.extraCost(l, arrive, depart)))}</span></div>`).join('');
  }

  /**
   * Render a picker into el. Existing lines keep the price they were booked at.
   * opts: { db, arrive, depart, lines, ignoreId, onChange }
   * Returns { get, setStay, refresh }.
   */
  function picker(el, { db, arrive, depart, lines = [], ignoreId, onChange = () => {} }) {
    const copy = (ls) => ls.map((l) => ({ ...l, ...(l.days ? { days: [...l.days] } : {}) }));
    let stay = { arrive, depart };
    let chosen = copy(lines);
    // What the person last chose, and for which dates. Date changes are always worked
    // out from here, so editing arrival and then departure doesn't lose hire days.
    let base = { ...stay, lines: copy(chosen) };
    let notes = [];

    // Everything on offer, plus anything already on the booking that has since been withdrawn.
    const offered = () => [
      ...db.extras.filter((x) => x.status === 'active' || base.lines.some((l) => l.extraId === x.id)),
      ...base.lines.filter((l) => !HC.extra(db, l.extraId)).map((l) => ({ id: l.extraId, name: l.name, price: l.price, unit: l.unit, stock: null, description: '' })),
    ];
    const line = (id) => chosen.find((l) => l.extraId === id);
    const booked = (id) => base.lines.find((l) => l.extraId === id) || line(id);
    const dates = () => HC.stayDates(stay.arrive, stay.depart);
    const freeOn = (x, d) => Math.min(NO_LIMIT, HC.extraFree(db, x.id, d, ignoreId));
    const maxQty = (x, unit) => {
      const free = dates().map((d) => freeOn(x, d));
      return free.length ? (unit === 'day' ? Math.max(...free) : Math.min(...free)) : 0;
    };

    // Bring the chosen lines back inside what is free, noting anything that changed.
    function fit() {
      notes = [];
      const kept = HC.refitExtras(base.lines, base, stay);
      base.lines.forEach((l) => { if (!kept.some((k) => k.extraId === l.extraId)) notes.push(`${l.name} was removed because its hire days are outside these dates.`); });
      chosen = copy(kept).filter((l) => {
        const x = HC.extra(db, l.extraId);
        if (!x) return true;
        const max = maxQty(x, l.unit);
        if (l.qty > max) {
          notes.push(max ? `${l.name} was reduced to ${max}, all that's free on these dates.` : `${l.name} was removed because none are free on these dates.`);
          l.qty = max;
        }
        if (l.unit === 'day' && l.qty) {
          const days = l.days.filter((d) => freeOn(x, d) >= l.qty);
          if (!days.length) notes.push(`${l.name} was removed because it's taken on those days.`);
          else if (days.length < l.days.length) notes.push(`${l.name} now covers fewer days because some are taken.`);
          l.days = days;
          return days.length > 0;
        }
        return l.qty > 0;
      });
    }

    function row(x) {
      const l = line(x.id);
      const { unit, price } = booked(x.id) || x;
      const max = maxQty(x, unit);
      const qty = l?.qty || 0;
      const left = x.stock == null ? '' : max === 0 ? 'None free for these dates' : unit === 'day' ? `Up to ${max} free a day` : `${max} free for these dates`;
      return `
        <div class="extra ${qty ? 'on' : ''}">
          <div class="extra-main">
            <div>
              <strong>${esc(x.name)}</strong> <span class="nowrap">${esc(money(db, price))} <span class="muted small">${esc(HC.EXTRA_UNITS[unit].short)}</span></span>
              <div class="muted small">${esc(x.description)}${x.description && left ? ' ' : ''}${left ? `<span class="nowrap">${left}.</span>` : ''}</div>
            </div>
            <div class="stepper" role="group" aria-label="${esc(x.name)}">
              <button type="button" data-step="-1" data-x="${esc(x.id)}" aria-label="One less ${esc(x.name)}" ${qty ? '' : 'disabled'}>−</button>
              <output aria-live="polite">${qty}</output>
              <button type="button" data-step="1" data-x="${esc(x.id)}" aria-label="One more ${esc(x.name)}" ${qty < max ? '' : 'disabled'}>+</button>
            </div>
          </div>
          ${qty && unit === 'day' ? `<div class="extra-days" role="group" aria-label="Days for ${esc(x.name)}"><span class="muted small">Which days?</span>
            ${dates().map((d) => `<button type="button" class="chip-toggle" data-date="${d}" data-x="${esc(x.id)}" aria-pressed="${l.days.includes(d)}" ${freeOn(x, d) >= qty ? '' : 'disabled title="Not enough free on this day"'}>${day(d)}</button>`).join('')}</div>` : ''}
        </div>`;
    }

    function draw() {
      const items = offered();
      el.innerHTML = `${notes.map((n) => `<div class="alert info" role="status">${esc(n)}</div>`).join('')}
        ${items.map(row).join('') || '<p class="muted small">No extras on offer.</p>'}`;
    }
    function touched() {
      notes = [];
      base = { ...stay, lines: copy(chosen) };
      draw(); onChange(get());
    }

    function step(id, by) {
      const x = offered().find((o) => o.id === id);
      let l = line(id);
      if (!l) {
        const { name, unit, price } = booked(id) || x;
        l = { extraId: id, name, unit, price, qty: 0, ...(unit === 'day' ? { days: [] } : {}) };
        chosen.push(l);
      }
      l.qty = Math.max(0, Math.min(maxQty(x, l.unit), l.qty + by));
      if (l.unit === 'day') {
        l.days = l.days.filter((d) => freeOn(x, d) >= l.qty);
        if (!l.days.length) l.days = dates().filter((d) => freeOn(x, d) >= l.qty).slice(0, 1);
      }
      if (!l.qty) chosen = chosen.filter((c) => c !== l);
    }

    el.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-x]');
      if (!btn) return;
      const { x: id, step: by, date } = btn.dataset;
      if (by) step(id, +by);
      else {
        const l = line(id);
        l.days = l.days.includes(date) ? l.days.filter((d) => d !== date) : [...l.days, date].sort();
        if (!l.days.length) chosen = chosen.filter((c) => c !== l); // no days left means no hire
      }
      touched();
      // The buttons were redrawn, so put keyboard focus back where it was.
      const same = `button[data-x="${CSS.escape(id)}"]`;
      const again = el.querySelector(by ? `${same}[data-step="${by}"]:not([disabled])` : `${same}[data-date="${date}"]`);
      (again || el.querySelector(`${same}:not([disabled])`))?.focus();
    });

    const get = () => copy(chosen);
    const setStay = (a, d) => {
      if (!a || !d || d <= a) return;
      stay = { arrive: a, depart: d };
      fit(); draw(); onChange(get());
    };
    fit(); draw();
    return { get, setStay, refresh(newDb) { db = newDb; fit(); draw(); onChange(get()); } };
  }

  return { picker, label, list, summaryLines, money };
})();
