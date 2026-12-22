'use strict';
// ---------- scores an advert inside the app, without any AI: price, mileage, inspection, the advert's own words and known
// weak engines. Gives the same fields as the AI quick check. It can't see photos, so it never says "good to buy".

// Known weak points by engine: [test(car), points off, likely first-year repairs in euros, what to say]
const WEAK = [
  [x => x.bmw && x.diesel && x.cc > 1900 && x.cc < 2100 && x.y >= 2007 && x.y <= 2011, 14, 900, 'N47 diesel: the timing chain can fail and destroy the engine. Listen for a rattle at a cold start.'],
  [x => x.bmw && x.petrol && x.cc > 1900 && x.cc < 2100 && x.kw >= 115 && x.y >= 2012 && x.y <= 2016, 10, 900, 'N20 turbo engine: timing chain and oil pump drive are known to wear.'],
  [x => x.bmw && x.petrol && x.cc < 2100 && x.y >= 2005 && x.y <= 2011, 9, 700, 'Four-cylinder BMW petrol of these years (N43, N45, N46): timing chain, injectors and oil leaks.'],
  [x => x.bmw && x.petrol && x.cc >= 2900 && x.kw >= 220 && x.y >= 2006 && x.y <= 2010, 10, 1200, 'Turbo six (N54): fuel pump, injectors and turbo wear.'],
  [x => x.bmw && x.petrol && x.cc >= 2900 && x.y >= 2007 && x.y <= 2013 && !x.us && [160, 200].includes(x.kw), 7, 900, 'Probably the N53 engine: expensive injectors, fuel pump and NOx sensor.'],
  [x => x.bmw && x.petrol && x.cc >= 2400 && x.y >= 2005 && x.y <= 2013, 2, 500, 'Six-cylinder BMW of these years: water pump, valve cover and oil filter housing leaks.'],
  [x => x.bmw && x.petrol && x.cc >= 2100 && x.y < 2005, 3, 500, 'Older BMW six: check the cooling system, VANOS and, on the E46, cracks around the rear subframe.'],
  [x => x.merc && x.petrol && x.cc > 1500 && x.cc < 1900 && x.y >= 2002 && x.y <= 2014, 8, 800, 'M271 engine: the timing chain stretches. Listen for a rattle at a cold start.'],
  [x => x.merc && x.petrol && x.cc >= 2400 && x.y >= 2004 && x.y <= 2008, 7, 700, 'M272 V6 of these years: balance shaft gear and intake manifold faults.'],
  [x => /audi|volkswagen|skoda|seat/.test(x.t) && x.petrol && x.cc > 1700 && x.cc < 2000 && x.y >= 2008 && x.y <= 2012, 8, 900, 'TFSI/TSI engine of these years: high oil use and timing chain tensioner.'],
  [x => /350 ?z/.test(x.t), 2, 500, '350Z: check oil use, the clutch and tyre wear.'],
  [x => /lexus is/.test(x.t), 1, 300, 'IS 250: carbon build-up in the direct-injection engine.'],
  [x => /mx-?5/.test(x.t), 2, 400, 'MX-5: look for rust in the sills and rear arches.'],
];
const REAR = /^bmw (\d{3}|[1357] |m[3-6]|z\d)|mercedes-benz (c|e|s|slk|clk|cls)\s?\d|lexus (is|gs)|3[57]0 ?z|mx-?5|gt ?86|brz/;

// A phrase in the description, unless the seller says "without" it ("be rūdžių", "nėra defektų", "nedaužtas")
function said(text, re) {
  for (const m of text.matchAll(new RegExp(re.source, 'g'))) if (!/\b(be|nera|nebuvo|nebuves|niekada|jokiu|neturi)\s+(\w+\s+){0,2}$/.test(text.slice(Math.max(0, m.index - 40), m.index))) return true;
  return false;
}
const BAD_WORDS = [
  [/\brudys|\brudziu|\brudij\w*|\bsurudij\w*|\bpuvin\w*/, 6, 300, 'The seller mentions rust.'],
  [/variklis\s+(kala|bilda|stuk|neuzsived)|check engine|\bdega\s+(\w+\s+)?(check|lemput)|varva\s+tepal|tepal\w*\s+(varva|bega|sunkiasi|deg)/, 14, 800, 'The seller mentions an engine problem or warning light.'],
  [/(deze|pavar\w*)\s+(\w+\s+)?(trukcio|trankosi|slysta|neisijung|kapoja|bloga)/, 14, 900, 'The seller mentions a gearbox problem.'],
  [/\breik(ia|es|etu|alinga|alauja)\s+(\w+\s+){0,3}(remont|keisti|pakeisti|pasikeisti|sutvark|taisy|dazy|investicij)|(?<!(smulk\w*|minimal\w*|kebul\w*|nedidel\w*)\s+)\bdefekt\w*/, 8, 500, 'The seller says something needs repair.'],
  [/(smulk\w*|minimal\w*|kebul\w*|nedidel\w*)\s+defekt\w*|pabraiz\w*/, 2, 150, 'The seller mentions small bodywork marks.'],
  [/\bdauzt\w*|\bavarij\w*/, 12, 400, 'The seller mentions an accident.'],
  [/parduod\w* dalimis|\bardom\w*|\bardym\w*/, 40, 0, 'Sold for parts.'],
];

// c = the car from the search, L = the advert as read by readListing, use = what the buyer wants it for
function scoreAd(c, L, seller, buyer, now = new Date()) {
  const P = L.params || {}, par = re => { const k = Object.keys(P).find(k => re.test(hnorm(k))); return k ? String(P[k]) : ''; };
  const eng = L.eng || c.eng || '', fuel = hnorm(L.fuel || c.fuel || par(/^kuro tipas/)), text = hnorm(L.desc), land = hnorm(par(/registracijos salis/)), drive = hnorm(par(/^varantieji/));
  const litres = (hnorm(c.t + ' ' + eng).match(/\b(\d\.\d)\b/) || [])[1];
  const x = { t: hnorm(c.t), y: L.year || c.year || 0, km: L.km || c.km || 0, price: L.price || c.price, kw: +(eng.match(/(\d+)\s*kW/i) || [])[1] || c.kw || 0, cc: +(eng.match(/(\d{3,5})\s*cm/i) || [])[1] || L.cc || (litres ? litres * 1000 : 0), us: /\bjav\b|amerik/.test(land) };
  x.bmw = /^bmw/.test(x.t); x.merc = /^mercedes/.test(x.t); x.diesel = /^dyzel/.test(fuel); x.petrol = /^benzin/.test(fuel);
  const manual = /mechanin/i.test(L.gear || c.gear), age = Math.max(1, now.getFullYear() - x.y);
  let score = 52, repairs = 250; const bad = [], flags = [], good = [];
  const minus = (n, cost, why) => { score -= n; repairs += cost; bad.push([n, why]); };

  // Price: the "far too cheap" warning is made elsewhere, so a very low price earns nothing here
  if (c.market) { const p = c.market.pct; if (p > -30) score += Math.max(-12, Math.min(12, -p * .6)); if (p >= 12) bad.push([p * .6, 'Priced ' + p + '% above similar cars.']); else if (p <= -5 && p > -30) good.push(-p + '% cheaper than similar cars'); }
  // Mileage and age
  if (!x.km) minus(6, 0, 'No mileage in the advert.');
  else {
    const km = Math.round(x.km / 1000) + ' 000 km';
    if (x.km > 300000) minus(x.km > 350000 ? 26 : 18, 700, 'Very high mileage: ' + km + '.'); else if (x.km > 250000) minus(12, 500, 'High mileage: ' + km + '.'); else if (x.km > 200000) minus(6, 300, 'Mileage over 200 000 km.');
    else { score += x.km < 120000 ? 9 : x.km < 160000 ? 5 : 0; repairs += x.km > 150000 ? 150 : 0; if (x.km < 160000) good.push('fairly low mileage'); }
    if (age >= 8 && x.km / age < 6500) minus(3, 0, 'Very few kilometres for its age: ask for proof.');
  }
  score += Math.max(-7, Math.min(7, (x.y - 2008) * .8)); if (age > 15) repairs += 150;
  // Technical inspection
  const ta = par(/apziura/).match(/(\d{4})-(\d\d)/);
  if (!ta) minus(4, 60, 'No inspection date in the advert.');
  else { const left = (ta[1] - now.getFullYear()) * 12 + +ta[2] - now.getMonth() - 1; if (left < 0) minus(8, 150, 'The inspection has expired.'); else if (left < 3) minus(3, 80, 'The inspection ends in ' + ta[0] + '.'); else if (left >= 12) { score += 4; good.push('inspection until ' + ta[0]); } }
  // Damage, steering wheel side, country, VIN
  const def = hnorm(par(/defekt/)); if (def && !/^be /.test(def)) minus(18, 700, 'Listed with damage: ' + par(/defekt/) + '.');
  if (/desin/.test(hnorm(par(/vair\w* (padet|pus)/)))) minus(15, 0, 'Right-hand drive.');
  if (x.us) minus(4, 100, 'First registered in the USA: check the auction photos for old damage.');
  if (!Object.keys(P).some(k => /vin/i.test(k))) minus(5, 0, 'No VIN in the advert.');
  // The engine, then the seller's own words
  const weak = WEAK.find(w => w[0](x)); if (weak) minus(weak[1], weak[2], weak[3]);
  for (const [re, n, cost, why] of BAD_WORDS) if (said(text, re)) minus(n, cost, why);
  if (text.length < 80) minus(3, 0, 'Almost no description.');
  if (/serviso (knyg|istor)|pilna istorija|aptarnau\w* (pas|bmw|atstov|oficial)|fakturos|saskaitos/.test(text)) { score += 5; good.push('service history mentioned'); }
  if (/\b(vienas|pirmas|1) savinink/.test(text)) { score += 3; good.push('one owner'); }
  if (/\bavans\w*|siunc\w* kurjer|western union|(esu|gyvenu) uzsien/.test(text)) flags.push('The description mentions paying in advance, a courier or a seller abroad.');
  if (seller?.private && /\blizing\w*|issimoketin\w*/.test(text)) flags.push('Listed as a private seller but offers leasing, like a dealer.');
  // Budget, repairs included
  repairs = Math.round(repairs / 50) * 50;
  const over = buyer.budget ? x.price + repairs - buyer.budget : 0;
  if (over > 0) minus(Math.min(15, 3 + over / 100), 0, 'With about ' + eur(repairs) + ' of repairs it goes ' + eur(Math.round(over)) + ' over your budget.');

  // Drift: rear-wheel drive, manual, enough power
  let drift = null; const dn = [];
  if (/drift|track|sport/i.test(buyer.use || '')) {
    const rear = drive ? /galin/.test(drive) : REAR.test(x.t);
    drift = rear ? 38 : 0; dn.push(rear ? 'Rear-wheel drive' : drive ? 'Not rear-wheel drive' : 'Drive not given');
    if (rear) {
      drift += manual ? 24 : 0; dn.push(manual ? 'manual gearbox' : 'automatic gearbox');
      drift += x.kw >= 110 && x.kw <= 225 ? 18 : x.kw > 225 ? 10 : x.kw >= 90 ? 8 : 0; if (x.kw) dn.push(Math.round(x.kw * 1.36) + ' hp');
      if (x.cc >= 2400 && x.petrol) drift += 8;
      if (/\blsd\b|blokuot\w* (diferencial|tilt)|suvirint\w* (tilt|diferencial|reduktor)/.test(text) || /350 ?z/.test(x.t)) { drift += 8; dn.push('may have a limited-slip or welded differential'); }
      if (x.diesel) { drift -= 16; dn.push('diesel'); }
      else if (x.cc && x.cc < 2100 && !/mx-?5|gt ?86|brz/.test(x.t)) { drift -= 24; dn.push('small four-cylinder engine'); }
      if (weak && weak[1] >= 9) drift -= 8;
    }
    drift = Math.max(0, Math.min(100, drift)); score = score * .7 + drift * .3;
  }
  score = Math.round(Math.max(3, Math.min(95, score - flags.length * 8)));
  const verdict = score < 25 || flags.length > 1 || bad.some(b => b[0] >= 40) ? 'avoid' : 'check first';
  const concerns = bad.sort((a, b) => b[0] - a[0]).slice(0, 4).map(b => b[1]);
  const l = (x.cc || 2000) / 1000, l100 = x.diesel ? 3.8 + l * 1.2 : 4.6 + l * 1.7 + (manual ? 0 : .4);
  return {
    score, verdict, concerns, red_flags: flags, repairs_eur: repairs,
    summary: (good.length ? 'In its favour: ' + good.slice(0, 3).join(', ') + '.' : 'Nothing stands out in its favour.') + ' Scored by the app from the advert text, without looking at the photos.',
    ...(drift != null ? { drift_score: Math.round(drift), drift_notes: dn } : {}),
    fuel_l_100km: Math.round(l100 * 10) / 10, insurance_eur_year: Math.round((110 + Math.min(x.kw || 110, 250)) / 10) * 10,
  };
}
async function autoScreen(c) {
  const html = await getUrl(c.url), L = readListing(html);
  if (!L) throw new Error('autoplius did not show the advert');
  c.seller = await sellerOf(html).catch(() => null);
  return { ...scoreAd(c, L, c.seller, profile), auto: true, at: today(), vinp: L.vinp || '', l100: num(L.params, /s[aą]naudos/i) || 0 };
}
