// Κοινά για τους ελέγχους. Όλα τρέχουν σε ψεύτικες σελίδες· κανένας έλεγχος δεν ζητάει τίποτα από το car.gr.
const fs = require('fs'), path = require('path');
const FILE = path.join(__dirname, '..', 'cargr-axia.user.js');
const js = fs.readFileSync(process.env.AX_FILE || FILE, 'utf8');
const LIST = 'https://www.car.gr/classifieds/cars/';
// Η επίπεδη μορφή του __NUXT_DATA__
const flat = roots => { const A = [null]; const add = v => { const i = A.length; A.push(0);
  if (Array.isArray(v)) A[i] = v.map(add); else if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = add(v[k]); A[i] = o; } else A[i] = v === undefined ? null : v; return i; };
  roots.forEach(add); return JSON.stringify(A); };
const nuxt = roots => `<script type="application/json" id="__NUXT_DATA__">${flat(roots)}</script>`;
const car = (id, x = {}) => ({ id, make: 'Toyota', model: 'Yaris', reg: '6 / 2016', price: 7000, km: 90000, cc: 1329, hp: 99, fuel: 'Βενζίνη', gear: 'Χειροκίνητο', pc: '15000', ...x });
const listRec = c => ({ id: c.id, fueltype: c.fuel, mileage: c.km, engineSize: c.cc, registration: c.reg, rawPrice: c.price, keyFeatures: [{ key: 'engine_power', value: c.hp }, { key: 'gearbox_type', value: c.gear }], titleParts: { make: c.make, model: c.model, variant: '' }, seller: { type: 'Dealer' }, leasing: { onlyLeasing: false }, crashed: !!c.crashed, foreignNumberPlate: false, dealersOnly: false, isNew: false, offertype: 'sale', address: 'X ' + c.pc, modified: '2026-12-20 10:00:00', created: '2026-12-01 10:00:00' });
const card = c => `<li style="list-style:none;margin:0 0 20px"><div style="display:flex;gap:16px;background:#fff;padding:14px;border-radius:12px;min-height:150px"><a href="/classifieds/cars/view/${c.id}-x" style="flex:none;width:200px;background:#cbd5e1">φωτό</a><div style="min-width:0"><a href="/classifieds/cars/view/${c.id}-x"><h3 style="margin:0">${c.make} ${c.model} ${c.reg.slice(-4)}</h3></a><p><span style="font-size:22px;font-weight:600">${c.price.toLocaleString('el-GR')} €</span></p><p>${c.km.toLocaleString('el-GR')} Km • ${c.cc.toLocaleString('el-GR')} cc • ${c.hp} hp • ${c.gear} • ${c.fuel}</p></div></div></li>`;
// Λίστα με κεφαλίδα, φίλτρα αριστερά και 1146px αγγελίες, όπως στο car.gr σε υπολογιστή
const listPage = (cars, { total = cars.length, pager = '' } = {}) => `<!doctype html><html><head><meta name="viewport" content="width=device-width"><style>body{margin:0;background:#eee;font-family:system-ui}.w{max-width:1536px;margin:0 auto;display:flex;gap:24px}.f{width:366px;flex:none;background:#fff;height:2000px}main{flex:1;min-width:0}ul{padding:0;margin:0}@media(max-width:1000px){.f{display:none}}</style></head><body><header style="height:60px;background:#0b5394"></header><div class="w"><div class="f">Φίλτρα</div><main><p>(${total} αγγελίες)</p><nav>${pager}</nav><ul>${cars.map(card).join('')}</ul></main></div>${nuxt(cars.map(listRec))}</body></html>`;
const adPage = (c, d = {}) => `<!doctype html><html><head></head><body><header>car.gr</header><h1>${c.make} ${c.model} ${c.reg.slice(-4)}</h1><div><div><span>Χρονολογία</span></div><div><span style="font-size:30px">${c.price.toLocaleString('el-GR')} €</span></div><div><h2>Χαρακτηριστικά</h2><div>Μάρκα - μοντέλο</div><div>${c.make} ${c.model}</div></div><div><h2>Περιγραφή</h2><p>κείμενο</p></div></div>${nuxt([{ postcode: c.pc, city: 'X' }, ...Object.entries({ emissions_co2: null, previous_owners: '1', service_book: true, ...d }).map(([name, value]) => ({ name, value })), { id: c.id, specifications: [['registration', c.reg], ['mileage', c.km], ['engine_size', c.cc], ['engine_power', c.hp], ['fuel_type', c.fuel], ['gearbox_type', c.gear], ['drive_type', '']].map(([name, value]) => ({ name, value })), titleParts: { make: c.make, model: c.model, variant: '' }, price: { extra: { rawPrice: c.price, foreignNumbers: false } }, states: { dealersOnly: false }, condition: { isNew: false }, crashed: false, offertype: 'sale', leasing: { onlyLeasing: false }, modified: '2026-12-20 10:00:00', created: '2026-12-01 10:00:00' }])}</body></html>`;
const html = body => ({ contentType: 'text/html; charset=utf-8', body });
const idIn = u => (u.pathname.match(/(?:view\/|^\/)(\d+)/) || [])[1];
// Ανοίγει τη λίστα με τις αγγελίες· handler(url, route) μπορεί να απαντήσει αλλιώς (επιστρέφει true).
async function open(ctx, cars, { handler, store = {}, run = true, url = LIST, fast = false, code = js } = {}) {
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message)); p.setDefaultTimeout(5000);
  await p.route('**/*', async r => { const u = new URL(r.request().url());
    if (handler && await handler(u, r)) return;
    if (u.host !== 'www.car.gr') return r.abort();
    const id = idIn(u), c = cars.find(x => String(x.id) === id);
    return r.fulfill(c ? html(adPage(c)) : html(listPage(cars))); });
  if (fast) await p.addInitScript(() => { const st = window.setTimeout; window.setTimeout = (f, t, ...a) => st(f, t >= 1000 ? t / 10 : t, ...a); });
  await p.goto(url);
  await p.evaluate(s => Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v))), store);
  if (run) { await p.addScriptTag({ content: code }); await p.waitForTimeout(500); }
  return p;
}
let bad = 0, n = 0;
const ok = (name, cond, info = '') => { n++; if (!cond) { bad++; console.log('  ✗ ' + name, info === '' ? '' : JSON.stringify(info)); } };
async function main(fn) {
  const { chromium } = require('playwright'); const b = await chromium.launch();
  try { await fn(b); } catch (e) { bad++; console.log('  ✗ ' + String(e.stack || e).slice(0, 900)); }
  await b.close(); console.log(`${bad ? 'ΑΠΕΤΥΧΕ' : 'εντάξει'} ${path.basename(process.argv[1], '.js')}: ${n - bad}/${n}`); process.exit(bad ? 1 : 0);
}
module.exports = { js, LIST, FILE, flat, nuxt, car, listRec, card, listPage, adPage, html, idIn, open, ok, main };
