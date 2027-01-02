// Οι αξίες πρέπει να μένουν ίδιες με την 8.7 (τον πίνακα «Σύγκριση αυτοκινήτων»). values.json = αποτελέσματα της 8.7 με σταθερή ημερομηνία.
// Αλλάζουν ΜΟΝΟ αν αλλάξει ο πίνακας και το ζητήσει ο κάτοχος: node tests/values.js --write
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, 'values.json'), DAY = '2026-12-30T12:00:00';
function load(file, settings) {
  let t = fs.readFileSync(file, 'utf8'); t = t.slice(0, t.indexOf('  // ---------------- Σελίδα ----------------')) + '\n return {value,rule,S};'; t = t.slice(t.indexOf('(() => {') + 8);
  const el = () => ({ style: {}, dataset: {}, appendChild() {} }), document = { getElementById: () => null, createElement: el, head: el(), body: el(), querySelectorAll: () => [] }, window = {}; window.top = window;
  const R = Date; class D extends R { constructor(...a) { a.length ? super(...a) : super(DAY); } static now() { return new R(DAY).getTime(); } }
  return new Function('document', 'window', 'location', 'localStorage', 'fetch', 'Date', 'addEventListener', t)(document, window, { pathname: '/classifieds/cars/', href: 'https://www.car.gr/' }, { getItem: k => k === 'axia-v3' && settings ? JSON.stringify(settings) : null, setItem() {} }, () => {}, D, () => {});
}
const M = [['Toyota', 'Yaris', 1329, 99], ['Toyota', 'Yaris', 1490, 116], ['Toyota', 'Aygo', 998, 72], ['Suzuki', 'Swift', 1197, 83], ['Suzuki', 'Swift', 1242, 90], ['Suzuki', 'Ignis', 1242, 90], ['Hyundai', 'i10', 1197, 84], ['Hyundai', 'i20', 1248, 84], ['Kia', 'Rio', 998, 101], ['Kia', 'Picanto', 1248, 84], ['Mazda', '2', 1496, 90], ['Honda', 'Jazz', 1318, 102], ['Nissan', 'Micra', 1198, 80], ['Mitsubishi', 'Space Star', 1193, 80], ['Toyota', 'Corolla', 1798, 122]];
function* cars() { for (const [make, model, cc, hp] of M) for (const y of [2010, 2012, 2014, 2016, 2018, 2019, 2020, 2021, 2022, 2023, 2024]) for (const km of [20000, 45000, 90000, 114000, 150000, 190000]) for (const fuel of ['petrol', 'hybrid', 'ev']) for (const auto of [false, true]) for (const x of [{}, { imported: true }, { owners: 1, serviceBook: true }])
  yield { id: '1', year: y, price: 9000, km, cc, hp, auto, fuel, slug: make + ' ' + model, pc: 15000, rec: { make, model, reg: '3 / ' + y, co2: NaN, taxField: NaN, ...x } }; }
const all = (file, s) => { const m = load(file, s), out = []; for (const c of cars()) { m.value(c); out.push(Math.round(c.value)); } return out; };
module.exports = { load, all, cars };
if (require.main === module) {
  const file = process.env.AX_FILE || path.join(__dirname, '..', 'cargr-axia.user.js');
  if (process.argv[2] === '--write') { fs.writeFileSync(OUT, JSON.stringify(all(file))); console.log('γράφτηκαν'); process.exit(0); }
  const a = JSON.parse(fs.readFileSync(OUT, 'utf8')), b = all(file), d = a.filter((v, i) => v !== b[i]).length; let bad = a.length !== b.length || d ? 1 : 0;
  // Οι ρυθμίσεις που αλλάζουν τον τύπο πρέπει να δουλεύουν, και μόνο όταν τις ανοίξεις
  const S = (s, c) => { const m = load(file, { mig: 100, ...s }); m.value(c); return c.value; }, [rio] = [...cars()].filter(c => c.rec.model === 'Rio' && c.year === 2021 && c.fuel === 'petrol'), die = { ...rio, fuel: 'diesel', rec: { ...rio.rec } };
  if (!(S({ turboRisk: 1000 }, { ...rio }) < S({}, { ...rio }) - 400)) { bad = 1; console.log('  ✗ το επιπλέον ρίσκο turbo δεν μετράει'); }
  if (!isNaN(S({}, { ...die })) || !(S({ estAll: true }, { ...die }) > 300)) { bad = 1; console.log('  ✗ χοντρική αξία diesel'); }
  console.log(`${bad ? 'ΑΠΕΤΥΧΕ' : 'εντάξει'} values: ${a.length} αυτοκίνητα, ${d} με άλλη αξία από την 8.7`); process.exit(bad);
}
