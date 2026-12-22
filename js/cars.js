/* Car list editor shared by the guest site and the manager console. */
const HC_CARS = (() => {
  const { esc } = HC;

  // `here` adds a "Here now" tick box to each car, for staff checking in a group at the gate.
  const row = (v, here) => `
    <div class="car-edit" data-car-id="${esc(v.id || '')}">
      ${here ? `<label class="check car-here"><input type="checkbox" data-k="here" ${v.here === false ? '' : 'checked'}> <span>Here now</span></label>` : ''}
      <input data-k="reg" value="${esc(v.reg || '')}" placeholder="Number plate" aria-label="Number plate" autocomplete="off">
      <input data-k="driver" value="${esc(v.driver || '')}" placeholder="Driver (optional)" aria-label="Driver" autocomplete="off">
      <button type="button" class="btn small secondary" data-rmcar aria-label="Remove this car">Remove</button>
    </div>`;

  const markup = (cars, { here = false } = {}) => `
    <div class="cars-edit" data-cars ${here ? 'data-here' : ''}>
      <div data-rows>${(cars.length ? cars : [{}]).map((v) => row(v, here)).join('')}</div>
      <button type="button" class="btn small secondary" data-addcar>+ Add another car</button>
    </div>`;

  function bind(root) {
    const el = root.querySelector('[data-cars]');
    const rows = el.querySelector('[data-rows]');
    el.querySelector('[data-addcar]').addEventListener('click', () => {
      rows.insertAdjacentHTML('beforeend', row({}, 'here' in el.dataset));
      rows.lastElementChild.querySelector('[data-k="reg"]').focus();
    });
    rows.addEventListener('click', (e) => {
      if (!e.target.closest('[data-rmcar]')) return;
      e.target.closest('.car-edit').remove();
      if (!rows.children.length) rows.innerHTML = row({}, 'here' in el.dataset);
      rows.querySelector('[data-k="reg"]').focus();
    });
  }

  /** Cars as entered. Rows with neither a plate nor a driver are left out. */
  function read(root) {
    return [...root.querySelectorAll('.car-edit')].map((r) => {
      const get = (k) => r.querySelector(`[data-k="${k}"]`);
      return { id: r.dataset.carId, reg: get('reg').value.trim().toUpperCase(), driver: get('driver').value.trim(), here: !!get('here')?.checked };
    }).filter((v) => v.reg || v.driver);
  }

  return { markup, bind, read };
})();
