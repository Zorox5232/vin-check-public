// Self-tests of the advert readers. Run on saved pages by "npm test", and on live pages at the start of each night,
// so a change on autoplius shows up as a health alert instead of a quiet run that finds nothing.
function selfTest(pages) {
  const fails = [], ok = (cond, what) => { if (!cond) fails.push(what); };
  const tryIt = (what, fn) => { try { fn(); } catch (e) { fails.push(what + ': ' + e.message); } };
  if (pages.search) tryIt('search page', () => {
    const cards = parseCards(pages.search);
    ok(cards.length >= 10, 'search page: only ' + cards.length + ' adverts read');
    const good = cards.filter(c => c.id && c.url && c.price > 0 && c.year > 1980 && c.km > 0 && c.t);
    ok(good.length >= cards.length * .8, 'search page: ' + (cards.length - good.length) + ' of ' + cards.length + ' adverts without price, year, mileage or title');
    ok(cards.filter(c => c.photo).length >= cards.length * .8, 'search page: adverts without photos');
  });
  if (pages.listing) tryIt('advert page', () => {
    const L = readListing(pages.listing) || {};
    for (const k of ['title', 'price', 'year', 'km', 'fuel', 'gear']) ok(L[k], 'advert page: no ' + k);
    ok(Object.keys(L.params || {}).length >= 8, 'advert page: car details not read');
    ok((L.photos || []).length >= 3, 'advert page: photos not read');
    const s = scoreAd({ t: L.title || '', price: L.price }, L, null, { budget: 8000, use: 'drift' });
    ok(s.score > 0 && s.score < 96 && s.drift_score >= 0 && s.repairs_eur > 0 && s.summary, 'advert page: could not be scored');
  });
  if (pages.tax) tryIt('make list', () => {
    const t = parseTax(pages.tax), bmw = t.models[97];
    ok(Object.keys(t.makes).length >= 150, 'make list: only ' + Object.keys(t.makes).length + ' makes');
    ok(bmw && bmw.groups.some(g => /^3 serija$/i.test(g.name) && g.items.some(m => m.id === '10947')), 'make list: BMW 3 series or 325 missing');
  });
  if (pages.units) tryIt('units', () => {
    ok(inSeries('325', '3 serija') && inSeries('M340i', '3 serija') && !inSeries('X3', '3 serija') && inSeries('X3 M', 'X3'), 'series rule');
    ok(compact('Mercedes-Benz C klasė') === 'mercedesbenzcklase', 'compact');
    const u = searchUrls({ ...SEARCH0, makeId: '97', picks: [{ id: '10947', name: '325' }, { id: '10977', name: '328' }] });
    ok(u.length === 2 && u.every(x => /make_id=97/.test(x)) && /model_id=10947/.test(u[0]), 'search links: ' + u.join(' '));
    ok(hamming('ffff000000000000', 'fffe000000000001') === 2, 'photo fingerprint distance');
    ok(medianOf([5, 1, 3]) === 3 && medianOf([4, 1, 3, 2]) === 3, 'middle price');
  });
  return fails;
}

// Night: the same checks on today's real pages
async function liveSelfTest() {
  const s = hunt.searches.find(s => s.on);
  const search = s ? await getUrl(searchUrls(s)[0]) : '';
  const first = search ? parseCards(search)[0] : null;
  const pages = { tax: await getUrl(TAX_URL), units: 1 };
  if (search && first) { pages.search = search; pages.listing = await getUrl(first.url); }
  return selfTest(pages);
}
