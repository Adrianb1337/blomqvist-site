// The form posts JSON to the address in its data-endpoint attribute (the Google script in
// google-script/). It only says thank you once the script confirms that the e-mail was sent.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.BlomqvistContactForm = factory();
})(typeof window !== 'undefined' ? window : this, function () {
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const FIELDS = ['name', 'email', 'message'];
  const TEXT = {
    sending: 'Skickar…',
    sent: 'Tack! Vi hör av oss inom kort.',
    demo: 'Förhandsvisning: inget skickades, formuläret är inte kopplat än.',
    failed: 'Meddelandet kunde inte skickas. Det du skrev finns kvar, så försök igen eller mejla addeb04@gmail.com.',
  };

  function validateContactForm(values) {
    const errors = {};
    const name = (values.name || '').trim();
    const email = (values.email || '').trim();
    const message = (values.message || '').trim();

    if (!name) errors.name = 'Ange ditt namn.';
    if (!email || !EMAIL_RE.test(email)) errors.email = 'Ange en giltig e-postadress.';
    if (!message) errors.message = 'Skriv ett meddelande.';

    return { valid: Object.keys(errors).length === 0, errors };
  }

  // hp (a field people never see) and fillMs let the receiver sort out robots.
  function buildPayload(values, openedAt, now) {
    return {
      name: values.name.trim(),
      email: values.email.trim(),
      message: values.message.trim(),
      hp: values.hp || '',
      fillMs: now - openedAt,
      source: 'blomqvist-webbplats',
      submittedAt: new Date(now).toISOString(),
    };
  }

  async function submitContact(endpoint, payload, { fetchFn = fetch, timeoutMs = 15000 } = {}) {
    if (!endpoint) return 'unconnected';
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(new Error('timeout')), timeoutMs);
    try {
      const response = await fetchFn(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // Apps Script cannot answer a preflight
        body: JSON.stringify(payload),
        signal: abort.signal,
      });
      return response.ok && (await response.json()).ok === true ? 'sent' : 'failed';
    } catch {
      return 'failed';
    } finally {
      clearTimeout(timer);
    }
  }

  function setFieldError(form, field, message) {
    const input = form.elements[field];
    const id = `${input.id}-error`;
    const existing = document.getElementById(id);
    if (!message) {
      if (existing) existing.remove();
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
      return;
    }
    const span = existing || document.createElement('span');
    span.id = id;
    span.className = 'field-error';
    span.textContent = message;
    if (!existing) input.insertAdjacentElement('afterend', span);
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', id);
  }

  function showDone(form, isDemo) {
    form.style.minHeight = `${form.offsetHeight}px`; // the page must not jump
    const done = document.createElement('div');
    done.className = 'form-done';
    done.tabIndex = -1;
    const thanks = document.createElement('p');
    thanks.textContent = TEXT.sent;
    done.append(thanks);
    if (isDemo) {
      const note = document.createElement('p');
      note.className = 'form-demo';
      note.textContent = TEXT.demo;
      done.append(note);
    }
    form.replaceChildren(done);
    form.classList.add('is-done');
    done.focus({ preventScroll: true });
    const box = form.getBoundingClientRect();
    if (box.top < 0) form.scrollIntoView({ block: 'start' });
  }

  function attachContactForm(form) {
    if (!form) return;
    const openedAt = Date.now();
    // A part that was just priced on rakna-pris.html is written into the message.
    try {
      const part = sessionStorage.getItem('blomqvist-del');
      if (part && !form.elements.message.value) form.elements.message.value = part;
      sessionStorage.removeItem('blomqvist-del');
    } catch { /* storage is blocked: the message starts empty */ }
    const button = form.querySelector('button[type="submit"]');
    const label = button.textContent;
    const status = form.querySelector('[role="status"]');
    let busy = false;
    const values = () => Object.fromEntries([...FIELDS, 'hp'].map((field) => [field, form.elements[field].value]));

    // A corrected field is cleared at once; nobody is scolded while still typing the first time.
    FIELDS.forEach((field) => form.elements[field].addEventListener('input', () => {
      if (!form.elements[field].hasAttribute('aria-invalid')) return;
      if (!validateContactForm(values()).errors[field]) setFieldError(form, field, '');
    }));

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (busy) return;
      status.textContent = '';

      const { valid, errors } = validateContactForm(values());
      FIELDS.forEach((field) => setFieldError(form, field, errors[field]));
      if (!valid) {
        form.elements[FIELDS.find((field) => errors[field])].focus();
        return;
      }

      busy = true;
      button.style.minWidth = `${button.offsetWidth}px`;
      button.classList.add('is-busy');
      button.setAttribute('aria-disabled', 'true');
      button.textContent = TEXT.sending;

      const outcome = await submitContact(form.dataset.endpoint, buildPayload(values(), openedAt, Date.now()));
      // Previews (this computer, or a page marked data-demo) show the thank-you card and say nothing was sent.
      const isPreview = 'demo' in form.dataset || ['localhost', '127.0.0.1'].includes(location.hostname);
      const isDemo = outcome === 'unconnected' && isPreview;
      if (outcome === 'sent' || isDemo) { showDone(form, isDemo); return; }

      busy = false;
      button.classList.remove('is-busy');
      button.removeAttribute('aria-disabled');
      button.textContent = label;
      status.textContent = TEXT.failed;
    });
  }

  return { validateContactForm, buildPayload, submitContact, attachContactForm };
});
