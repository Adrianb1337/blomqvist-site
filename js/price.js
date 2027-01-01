// Asks our price server for a rough price. How it is calculated is not in this file, or anywhere on the site.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.BlomqvistPrice = factory();
})(typeof window !== 'undefined' ? window : this, function () {
  const MATERIAL = { cnc: 'metal', mould: 'plastic', print: 'filament' };
  const QUANTITY = { cnc: 100, mould: 5000, print: 10 };
  const HINT = {
    cnc: { simple: 'Bearbetas från ett håll, få hål.', medium: 'Bearbetas från två håll, med fickor och hål.', advanced: 'Många sidor, tunna väggar eller krökta ytor.' },
    mould: { simple: 'Enkel form utan detaljer.', medium: 'Ribbor, skruvtorn eller snäppen.', advanced: 'Många detaljer eller höga krav på ytan.' },
    print: { simple: 'Står stadigt utan stöd under utskriften.', medium: 'Några överhäng som behöver stöd.', advanced: 'Många överhäng eller små detaljer.' },
  };
  const FAILED = 'Det gick inte att räkna ut priset just nu. Försök igen om en stund, eller skicka en förfrågan så räknar vi åt er.';
  const KEEP = 'blomqvist-del';
  const number = new Intl.NumberFormat('sv-SE', { maximumFractionDigits: 1 });

  function parse(text) {
    const clean = String(text).replace(/\s/g, '').replace(',', '.');
    return /^\d+(\.\d+)?$/.test(clean) ? Number(clean) : null;
  }

  // values: the fields of the form as text
  function readPart(values) {
    return {
      kind: values.kind, material: values[MATERIAL[values.kind]], complexity: values.complexity,
      length: parse(values.long), width: parse(values.width), height: parse(values.height), wall: parse(values.wall),
      removal: values.removal, tolerance: values.tolerance, finish: values.finish, slides: Number(values.slides),
      filling: values.filling, quality: values.quality, quantity: parse(values.quantity),
    };
  }

  function check(part) {
    const errors = {};
    for (const [field, key, name] of [['long', 'length', 'längden'], ['width', 'width', 'bredden'], ['height', 'height', 'höjden']]) {
      if (!(part[key] > 0)) errors[field] = `Fyll i ${name}.`;
    }
    if (part.kind === 'mould' && !(part.wall > 0)) errors.wall = 'Fyll i väggtjockleken.';
    if (!Number.isInteger(part.quantity) || part.quantity < 1) errors.quantity = 'Fyll i ett helt antal.';
    return errors;
  }

  const range = ([low, high]) => `${number.format(low)}\u2060–\u2060${number.format(high)}\u00a0kr`;
  const pieces = (quantity) => `${number.format(quantity)}\u00a0st`;

  async function askPrice(endpoint, part, { fetchFn = fetch, timeoutMs = 15000 } = {}) {
    try {
      const response = await fetchFn(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(part), signal: AbortSignal.timeout(timeoutMs),
      });
      const answer = await response.json();
      if (response.ok && Array.isArray(answer.unit)) return { price: answer };
      return { message: answer.message || FAILED };
    } catch {
      return { message: FAILED };
    }
  }

  // The text that waits in the contact form if the visitor goes on and asks for an offer
  function request(lines, price) {
    const tool = price.tool ? ` Formverktyg, en gång: ${range(price.tool)}.` : '';
    return ['Hej! Vi vill ha en offert på den här delen:', '', ...lines, '', `Riktpris på webbplatsen: ${range(price.unit)} per del.${tool}`].join('\n').replace(/\u2060/g, '').replace(/\u00a0/g, ' ');
  }

  function attachPrice(form, result) {
    const answer = result.querySelector('.price-answer');
    const button = form.querySelector('button[type="submit"]');
    const label = button.textContent;
    const status = form.querySelector('.form-status');
    const fields = form.elements;
    let busy = false;
    let usual = true; // the number of parts is ours until the visitor changes it
    let round = 0;

    const values = () => Object.fromEntries(new FormData(form));
    const element = (tag, text, className) => {
      const node = document.createElement(tag);
      if (text) node.textContent = text;
      if (className) node.className = className;
      return node;
    };

    function setError(name, message) {
      const input = fields[name];
      const id = `${input.id}-error`;
      const old = document.getElementById(id);
      if (old) old.remove();
      input.toggleAttribute('aria-invalid', false);
      input.removeAttribute('aria-describedby');
      if (!message) return;
      const note = element('span', message, 'field-error');
      note.id = id;
      input.after(note);
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', id);
    }

    function arrange() {
      const { kind, complexity, metal } = values();
      form.querySelectorAll('[data-for]').forEach((node) => { node.hidden = node.dataset.for !== kind; });
      form.querySelector('.price-hint').textContent = HINT[kind][complexity];
      if (usual) fields.quantity.value = QUANTITY[kind];
      for (const option of fields.finish.options) option.disabled = !!option.dataset.on && !option.dataset.on.split(' ').includes(metal);
      if (fields.finish.selectedOptions[0].disabled) fields.finish.value = 'none';
    }

    // What the visitor has chosen, in the words of the form
    function summary(part) {
      const size = [part.length, part.width, part.height].map((value) => number.format(value)).join(' × ');
      const chosen = (name) => fields[name] instanceof RadioNodeList ? form.querySelector(`[name="${name}"]:checked + span`).textContent : fields[name].selectedOptions[0].textContent;
      const lines = [`${chosen('kind')}, ${chosen(MATERIAL[part.kind])}`, `Mått: ${size} mm`];
      if (part.kind === 'mould') lines.push(`Väggtjocklek: ${number.format(part.wall)} mm`);
      lines.push(`Antal: ${number.format(part.quantity)}`, `Komplexitet: ${chosen('complexity').toLowerCase()}`);
      form.querySelectorAll('.price-more [data-for]:not([hidden])').forEach((node) => {
        lines.push(`${node.querySelector('legend, label').textContent}: ${chosen(node.querySelector('input, select').name).toLowerCase()}`);
      });
      return lines;
    }

    function show(part, price) {
      const lines = summary(part);
      const about = element('p', `${lines[0]}, ${pieces(part.quantity)}`, 'price-part');
      const unit = element('p', range(price.unit), 'price-unit');
      const details = [element('p', 'per del'), element('p', `Hela ordern: ${range(price.order)}`)];
      if (price.tool) details.push(element('p', `Formverktyg, en gång: ${range(price.tool)}`));
      if (price.more) details.push(element('p', `Vid ${pieces(price.more.quantity)}: ${range(price.more.unit)} per del`));
      const terms = element('p', 'Riktpris, ej bindande, exkl. moms. Slutligt pris lämnas efter ritningsgenomgång.', 'price-terms');
      const next = element('a', 'Be om en offert', 'button button--red');
      next.href = 'index.html#kontakt';
      next.addEventListener('click', () => {
        try { sessionStorage.setItem(KEEP, request(lines, price)); } catch { /* the form is then simply empty */ }
      });
      answer.replaceChildren(about, unit, ...details, next, terms);
    }

    form.addEventListener('input', ({ target }) => {
      if (target.name === 'quantity') usual = false;
      if (target.hasAttribute('aria-invalid')) setError(target.name, check(readPart(values()))[target.name]);
      arrange();
      round += 1; // an answer on its way is no longer about this part
      status.textContent = '';
      if (answer.querySelector('.price-unit')) answer.replaceChildren(element('p', 'Ni har ändrat något. Räkna ut priset igen.'));
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (busy) return;
      const part = readPart(values());
      const errors = check(part);
      ['long', 'width', 'height', 'wall', 'quantity'].forEach((name) => setError(name, errors[name]));
      const [first] = Object.keys(errors);
      status.textContent = '';
      if (first) { fields[first].focus(); return; }

      busy = true;
      round += 1;
      const mine = round;
      button.style.minWidth = `${button.offsetWidth}px`;
      button.classList.add('is-busy');
      button.textContent = 'Räknar…';
      const { price, message } = await askPrice(form.dataset.endpoint, part);
      busy = false;
      button.classList.remove('is-busy');
      button.textContent = label;
      if (mine !== round) return;
      if (!price) { status.textContent = message; return; }
      show(part, price);
      result.focus({ preventScroll: true });
      const box = result.getBoundingClientRect();
      if (box.top < 0 || box.bottom > innerHeight) result.scrollIntoView({ block: 'start' });
    });

    arrange();
  }

  if (typeof document !== 'undefined') {
    const form = document.getElementById('price-form');
    if (form) attachPrice(form, document.getElementById('price-result'));
  }
  return { parse, readPart, check, range, askPrice, request };
});
