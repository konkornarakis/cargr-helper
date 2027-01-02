// Αυτόματη ενημέρωση: τρέχει η νεότερη από το GitHub, και αν είναι χαλασμένη γυρνάει στην εγκατεστημένη.
const { js, open, ok, main, car } = require('./lib');
const V = js.match(/@version\s+(\S+)/)[1], as = v => js.replace(/(@version\s+)\S+/, '$1' + v).replace(`VERSION = '${V}'`, `VERSION = '${v}'`);
main(async b => { const cars = [car(1)], raw = { now: js, hits: 0 };
  ok('ίδια έκδοση σε κεφαλίδα και κώδικα', js.includes(`VERSION = '${V}'`), V);
  const c = await b.newContext(), handler = (u, r) => { if (u.host !== 'raw.githubusercontent.com') return; raw.hits++; raw.now === null ? r.abort() : r.fulfill({ headers: { 'access-control-allow-origin': '*' }, body: raw.now }); return true; };
  const visit = async (age = true) => { const p = await open(c, cars, { handler, run: false }); if (age) await p.evaluate(() => { const c = JSON.parse(localStorage['axia-code'] || '{}'); c.at = 0; localStorage['axia-code'] = JSON.stringify(c); });
    await p.addScriptTag({ content: js }); await p.waitForTimeout(700); const t = await p.textContent('.ax-ver').catch(() => 'ΤΙΠΟΤΑ'), n = await p.$$eval('#ax-bar', x => x.length); const e = p.errors.slice(); const st = await p.evaluate(() => JSON.parse(localStorage['axia-code'] || '{}')); await p.close(); return { t, n, e, st }; };
  let x = await visit(); ok('ίδια έκδοση στο GitHub: τίποτα', x.t === 'έκδοση ' + V, x.t);
  raw.now = as('98.0'); x = await visit(); ok('βρίσκει νεότερη', /98\.0 είναι έτοιμη/.test(x.t), x.t);
  x = await visit(); ok('στην επόμενη φόρτωση τρέχει η νεότερη', x.t === 'έκδοση 98.0' && x.n === 1, [x.t, x.n]);
  x = await visit(); ok('και στην τρίτη (δεν σβήνει τον εαυτό της)', x.t === 'έκδοση 98.0', x.t);
  const h = raw.hits; x = await visit(false); ok('δεν ρωτάει σε κάθε φόρτωση', raw.hits === h);
  raw.now = null; x = await visit(); ok('χωρίς GitHub συνεχίζει η νεότερη', x.t === 'έκδοση 98.0', x.t);
  raw.now = '<html>404</html>'; x = await visit(); ok('άκυρο αρχείο αγνοείται', x.t === 'έκδοση 98.0', x.t);
  raw.now = as('98.1').slice(0, 30000); x = await visit(); ok('μισοκατεβασμένο αρχείο αγνοείται', x.st.v === '98.0', x.st.v);
  raw.now = as('98.2').replace("const cars = new Map();", "const cars = new Map(); throw new Error('χαλασμένη');"); await visit();
  const p = await open(c, cars, { handler, run: false }); await p.addScriptTag({ content: js }).catch(() => {}); await p.waitForTimeout(800); const st = await p.evaluate(() => JSON.parse(localStorage['axia-code'])); ok('χαλασμένη έκδοση σημειώνεται', st.bad === '98.2' && !st.code, [st.bad, st.err]); await p.close();
  x = await visit(); ok('και τρέχει ξανά η εγκατεστημένη', x.t === 'έκδοση ' + V && x.n === 1, [x.t, x.n]);
  raw.now = as('98.3'); await visit(); x = await visit(); ok('η διορθωμένη επόμενη περνάει', x.t === 'έκδοση 98.3', x.t);
  // σελίδα που απαγορεύει κώδικα από κείμενο (CSP χωρίς unsafe-eval)
  const c2 = await b.newContext(); const p2 = await c2.newPage(); const { listPage } = require('./lib');
  // Το script μέσα στη σελίδα και όχι από το Playwright, που παρακάμπτει την απαγόρευση.
  let inline = ''; await p2.route('**/*', r => r.request().url().includes('www.car.gr') ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: listPage(cars).replace('<head>', () => `<head><meta http-equiv="Content-Security-Policy" content="script-src 'unsafe-inline'">`).replace('</body>', () => `<script>${inline.replace(/<\/script/g, '<\\/script')}</script></body>`) }) : r.abort());
  await p2.goto('https://www.car.gr/classifieds/cars/'); await p2.evaluate(code => localStorage.setItem('axia-code', JSON.stringify({ v: '98.0', code, at: Date.now() })), as('98.0'));
  inline = js; await p2.reload(); await p2.waitForTimeout(600); ok('αν η σελίδα το απαγορεύει, τρέχει η εγκατεστημένη', (await p2.textContent('.ax-ver')) === 'έκδοση ' + V, await p2.evaluate(() => [document.querySelector('.ax-ver')?.textContent, window.__axRun, localStorage['axia-code'].slice(-120)]));
});
