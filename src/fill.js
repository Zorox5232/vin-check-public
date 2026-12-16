// Runs inside the site shown on the right: types the VIN and the number plate into its search form.
// It presses Search unless the page shows a robot check the user has to answer (a tick box, a picture code).
// Invisible checks that need no answer are left to run as the site intends.
module.exports = ({ vin, plate, doc, submit }) => `(() => {
  const VIN = ${JSON.stringify(vin)}, PLATE = ${JSON.stringify(plate || '')}, DOC = ${JSON.stringify(doc || '')}, SUBMIT = ${submit ? 'true' : 'false'};
  const seen = e => { const r = e.getBoundingClientRect(); return r.width > 20 && r.height > 8 && getComputedStyle(e).visibility !== 'hidden'; };
  const about = e => {
    const L = [e.id, e.name, e.placeholder, e.getAttribute('aria-label'), e.getAttribute('formcontrolname'), e.title];
    for (const l of e.labels || []) L.push(l.innerText);
    const by = e.getAttribute('aria-labelledby'); if (by) for (const id of by.split(/\\s+/)) L.push(document.getElementById(id)?.innerText);
    let p = e.parentElement;
    for (let i = 0; i < 4 && p; i++, p = p.parentElement) { if (p.querySelectorAll('input:not([type=hidden]),select,textarea').length > 1) break; const t = p.innerText || ''; if (t.trim()) { L.push(t.slice(0, 120)); break; } }
    return L.filter(Boolean).join(' ').toLowerCase();
  };
  const put = (e, v) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, v);
    for (const t of ['input', 'change', 'blur']) e.dispatchEvent(new Event(t, { bubbles: true }));
  };
  const boxes = [...document.querySelectorAll('input')].filter(e => /^(text|search|)$/.test(e.getAttribute('type') || '') && !e.disabled && !e.readOnly && seen(e));
  let v = null, p = null, d = null;
  for (const e of boxes) {
    const a = about(e);
    if (!d && /registracijos dokumento numer|liudijimo numer|registration (document|certificate) n/.test(a)) d = e;
    else if (!v && /\\bvin\\b|identifikavimo (numer|nr)|identifikacinis numer|kėbulo numer/.test(a)) v = e;
    else if (!p && /plate|valstybinis (numer|nr)|valstybinio numer|valst\\. ?(numer|nr)|registracijos numer|numerio ženkl/.test(a)) p = e;
  }
  const done = []; let changed = false;
  if (v) { if (v.value.toUpperCase() !== VIN) { put(v, VIN); changed = true; } done.push('vin'); }
  if (p && PLATE) { if (p.value.toUpperCase() !== PLATE) { put(p, PLATE); changed = true; } done.push('plate'); }
  if (d && DOC) { if (d.value.toUpperCase() !== DOC) { put(d, DOC); changed = true; } done.push('doc'); }
  // Regitra only shows inspection, insurance and wanted-register data when these are ticked
  if (v) for (const c of document.querySelectorAll('input[type=checkbox]')) {
    const l = (c.closest('label')?.innerText || '').toLowerCase();
    if (!c.checked && /techninės apžiūros|privalomojo draudimo|ieškomų transporto/.test(l)) { c.click(); changed = true; }
  }
  const robot = [...document.querySelectorAll('iframe')].some(f => /recaptcha\\/api2\\/(anchor|bframe)|hcaptcha|challenges\\.cloudflare/.test(f.src) && !/size=invisible/.test(f.src) && seen(f))
    || [...document.querySelectorAll('.g-recaptcha,.h-captcha,.cf-turnstile')].some(e => e.dataset.size !== 'invisible' && seen(e))
    || boxes.some(e => e !== v && e !== p && e !== d && /captcha|kodas|kodą|code|paveiksl|simbol/.test(about(e)));
  // Search is pressed on a later pass, once the site has taken in what was typed
  let sent = false, stuck = false;
  if (v && SUBMIT && !robot && !changed && !(p && !PLATE)) {
    const B = [...(v.form || document).querySelectorAll('button,input[type=submit]')].filter(seen);
    const after = b => v.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING;
    const b = (v.form && B.find(b => b.type === 'submit')) || B.find(b => after(b) && /^(ieškoti|paieška|search|tikrinti|patikrinti|check( vin)?)$/i.test((b.innerText || b.value || '').trim()));
    if (b) { b.click(); sent = true; } else stuck = true;
  }
  (v || p)?.scrollIntoView({ block: 'center' });
  return { done, robot, sent, stuck };
})()`;
