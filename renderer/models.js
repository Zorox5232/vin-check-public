'use strict';
// ---------- every make and model autoplius.lt knows, the years each model was made, and which have adverts now
// autoplius keeps the whole list on its "more makes" search page (as the data of its own model picker)
const TAX_URL = 'https://autoplius.lt/skelbimai/paieska?category_id=2&filter=makes&type=make_combo';
const TAX_DAYS = 30, LIVE_PAGES = 10;
let apTax = (() => { try { return JSON.parse(localStorage.getItem('apTax') || 'null'); } catch (e) { return null; } })(), taxLoading = null;
const taxYears = (() => { try { return JSON.parse(localStorage.getItem('apYears') || '{}'); } catch (e) { return {}; } })();
const yearsLoading = {};
const compact = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[\s-]+/g, '');

// A model sits in a series when autoplius lists it after the series and its name fits: "325" in "3 serija", "C180" in "C klasė"
function inSeries(name, series) {
  const t = series.split(/\s+/)[0], n = name.trim();
  if (/^\d$/.test(t)) return new RegExp('^M?' + t + '\\d\\d(?!\\d)', 'i').test(n) || new RegExp('^Active Hybrid ' + t + '$', 'i').test(n);
  return new RegExp('^' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\d|\\s|-|$)', 'i').test(n);
}
function parseTax(html) {
  const d = new DOMParser().parseFromString(html, 'text/html'), makes = {};
  for (const e of d.querySelectorAll('#make_id_list option')) {
    const id = e.value, n = e.textContent.replace(/\s+/g, ' ').replace(/\s*\(\d+\)\s*$/, '').trim();
    if (/^\d+$/.test(id) && n && !/^-?kita-?$/i.test(n)) makes[id] = n;
  }
  const s = html.indexOf("FinnCart('make_id', ");
  if (s < 0 || !Object.keys(makes).length) throw new Error('autoplius changed its make list');
  let depth = 0, e = s + 20;
  for (; e < html.length; e++) { if (html[e] === '{') depth++; else if (html[e] === '}' && !--depth) break; }
  const raw = JSON.parse(html.slice(s + 20, e + 1)), models = {};
  for (const [mk, list] of Object.entries(raw)) {
    const series = new Set(Object.keys(list).filter(k => k.startsWith('__')).map(k => k.slice(2)));
    const out = { groups: [], loose: [] };
    let g = null;
    for (const [k, v] of Object.entries(list)) {
      if (k.startsWith('__')) continue;
      const id = k.slice(1), name = String(v).trim();
      if (/^-?kita-?$/i.test(name)) continue;
      if (series.has(id)) { g = { id, name, items: [] }; out.groups.push(g); continue; }
      if (g && inSeries(name, g.name)) g.items.push({ id, name });
      else { g = null; out.loose.push({ id, name }); }
    }
    models[mk] = out;
  }
  return { at: today(), makes, models };
}
async function loadTax(force) {
  if (apTax && !force && apTax.at >= new Date(Date.now() - TAX_DAYS * 864e5).toISOString().slice(0, 10)) return apTax;
  if (!taxLoading) taxLoading = getUrl(TAX_URL).then(h => { apTax = parseTax(h); localStorage.setItem('apTax', JSON.stringify(apTax)); return apTax; })
    .catch(e => { if (apTax) return apTax; throw e; }).finally(() => { taxLoading = null; });
  return taxLoading;
}
const makeList = () => Object.entries(apTax?.makes || {}).sort((a, b) => a[1].localeCompare(b[1], 'lt'));
const modelsOf = makeId => apTax?.models[makeId] || { groups: [], loose: [] };
const allModels = makeId => { const m = modelsOf(makeId); return [...m.groups.flatMap(g => g.items), ...m.loose]; };

// Claude knows when each model was sold new; asked once per make and kept
async function loadYears(makeId) {
  if (taxYears[makeId] || yearsLoading[makeId]) return yearsLoading[makeId];
  const names = [...new Set(allModels(makeId).map(m => m.name))];
  if (!names.length) return;
  yearsLoading[makeId] = (async () => {
    const r = await vin.ai({
      mode: 'years', schema: O({ models: A(O({ name: S, from: D(N, 'First model year sold new'), to: D(N, 'Last model year sold new; 0 if still on sale') })) }),
      system: 'You know car model histories. For each model name of one make, as Lithuania\'s autoplius.lt lists them, give the first and last model year it was sold new in Europe, over all generations. Names may be engine badges (325, C180) or model names. Copy each name exactly. Best estimate when unsure.',
      content: [{ type: 'text', text: 'Make: ' + apTax.makes[makeId] + '\nModels:\n' + names.join('\n') }],
    });
    if (r.error) throw new Error(r.error);
    const m = {}; for (const x of r.ok.models) if (x.from > 1900) m[compact(x.name)] = [x.from, x.to || 0];
    taxYears[makeId] = { at: today(), m }; localStorage.setItem('apYears', JSON.stringify(taxYears));
  })().finally(() => { delete yearsLoading[makeId]; });
  return yearsLoading[makeId];
}
const yearsOf = (makeId, name) => taxYears[makeId]?.m[compact(name)] || null;
const fitsYears = (y, s) => !y || (!s.yTo || y[0] <= s.yTo) && (!s.yFrom || !y[1] || y[1] >= s.yFrom);

// Which models have adverts now for this search's make, years and other filters: one search, up to 10 pages
async function liveModels(s) {
  const href = searchUrls({ ...s, picks: [] })[0], key = href;
  if (s.live?.key === key && s.live.at === today()) return s.live;
  const make = compact(apTax.makes[s.makeId]), found = {}; let n = 0, pages = 0;
  const u = new URL(href);
  for (let p = 1; p <= LIVE_PAGES; p++) {
    u.searchParams.set('page_nr', p); pages = p;
    const got = parseCards(await getUrl(u.href)); n += got.length;
    for (const c of got) { const t = compact(c.t); const m = t.startsWith(make) ? t.slice(make.length) : t; found[m] = (found[m] || 0) + 1; }
    if (got.length < 15) break;
    await wait(700);
  }
  return { key, at: today(), n, full: pages < LIVE_PAGES || n < LIVE_PAGES * 15, found };
}
// Adverts for one model; a series counts its models
const liveCount = (s, m, items) => s.live?.found ? (items || [m]).reduce((a, x) => a + (s.live.found[compact(x.name)] || 0), 0) : null;
