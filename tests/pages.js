// Όλες οι σελίδες, μνήμη 15 λεπτών, παύση, διακοπή, μπάρα προόδου
const { listPage, html, open, ok, main, car, js } = require('./lib');
const N = 274, PER = 24, cars = Array.from({ length: N }, (_, i) => car(1001 + i, { price: 6000 + i * 5 })), pageOf = k => cars.slice((k - 1) * PER, k * PER);
main(async b => {
  const run = async (mode, ctx, pager) => { const c = ctx || await b.newContext({ viewport: { width: 1700, height: 900 } }); let req = [], bad = 0; const seen = new Set();
    const p = await open(c, cars, { fast: true, store: { 'axia-v3': { all: true, mig: 100 } }, handler: (u, r) => { if (u.host !== 'www.car.gr' || /\/\d+$/.test(u.pathname)) { r.abort(); return true; } const k = +(u.searchParams.get('pg') || 1); if (r.request().resourceType() === 'fetch' && u.searchParams.has('pg')) req.push(k);
      if (mode === 'pause' && k === 3 && !bad++) { r.fulfill({ status: 429, body: '' }); return true; } if (mode === 'stop' && k === 3) { r.fulfill({ status: 403, body: '' }); return true; }
      const body = pageOf(k); if (!body.length) { r.fulfill({ status: 404, body: '' }); return true; } r.fulfill(html(listPage(body, { total: N, pager: pager ? '<a href="?pg=2">2</a><a href="?pg=12">12</a>' : '' }))); return true; } });
    const end = Date.now() + 15000; let last = ''; while (Date.now() < end) { last = await p.$eval('.ax-prog', e => e.hidden ? '' : e.className + '|' + e.textContent); if (last) seen.add(last); if (/done|stop/.test(last)) break; await p.waitForTimeout(40); }
    const ids = await p.$$eval('main li a', x => new Set(x.map(a => a.href)).size); return { p, c, ids, req, seen: [...seen], last }; };
  await Promise.all([
    (async () => { const few = cars.slice(0, 25), c = await b.newContext(), p = await open(c, few, { fast: true, store: { 'axia-v3': { all: true, mig: 100 } }, handler: (u, r) => { if (/\/\d+$/.test(u.pathname) || u.host !== 'www.car.gr') { r.abort(); return true; } r.fulfill(html(listPage(u.searchParams.get('pg') === '2' ? few.slice(24) : few.slice(0, 24), { total: 25 }))); return true; } }); await p.waitForTimeout(1200); ok('25 αγγελίες, 24 στην πρώτη σελίδα', (await p.$$eval('main li', x => x.length)) === 25); })(),
    (async () => { const x = await run('', null, true); ok('και οι 274 αγγελίες (12 σελίδες)', x.ids === N, x.ids); ok('λέει πόσες', /274 από 274/.test(x.last), x.last); ok('χωρίς σφάλματα', !x.p.errors.length, x.p.errors);
      const y = await run('', x.c, true); ok('F5: καμία λήψη σελίδας', y.req.length === 0 && y.ids === N, [y.req, y.ids]); ok('F5: λέει ότι είναι από τη μνήμη', /από τη μνήμη/.test(y.last), y.last);
      await y.p.click('label:has(#ax-all)'); await y.p.click('label:has(#ax-all)'); await y.p.waitForTimeout(300); const z = await run('', x.c, true); ok('κλείσιμο, άνοιγμα και F5: τις ξαναφέρνει', z.req.length === 11 && z.ids === N, [z.req, z.ids]); })(),
    (async () => { const x = await run('', null, false); ok('και χωρίς αριθμούς σελίδων στη σελίδα', x.ids === N && !/stop/.test(x.last), [x.ids, x.last]); })(),
    (async () => { const x = await run('pause'); ok('παύση εξηγείται', x.seen.some(t => /wait/.test(t) && /παύση/.test(t) && !/\d+''/.test(t))); ok('μετά την παύση συνεχίζει', x.ids === N, x.ids); })(),
    (async () => { const x = await run('stop'); ok('διακοπή εξηγείται', /stop/.test(x.last) && /Σταμάτησε/.test(x.last), x.last); await x.p.waitForTimeout(600); ok('το μήνυμα διακοπής μένει', /Σταμάτησε/.test(await x.p.textContent('.ax-prog'))); })()]);
});
