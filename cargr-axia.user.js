// ==UserScript==
// @name         car.gr – Αξία για μένα
// @namespace    axia-cargr
// @version      9.3
// @description  Ευκαιρίες με μια ματιά: σήμα αξίας δίπλα στην τιμή, κρυμμένα τα ακατάλληλα, όλες οι σελίδες σε μία λίστα.
// @match        https://www.car.gr/*
// @grant        none
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/konkornarakis/cargr-helper/main/cargr-axia.user.js
// @downloadURL  https://raw.githubusercontent.com/konkornarakis/cargr-helper/main/cargr-axia.user.js
// ==/UserScript==

(() => {
  // Το car.gr αλλάζει σελίδα χωρίς νέα φόρτωση, άρα το script φορτώνει παντού και δουλεύει μόνο σε λίστες/αγγελίες αυτοκινήτων.
  const onView = () => /^\/classifieds\/cars\/view\//.test(location.pathname);
  const onCars = () => /^\/(classifieds\/cars|used-cars|cars)(\/|$)/.test(location.pathname);
  const IS_VIEW = onView();
  // Κουτιά «Χώρος Διαφήμισης»: κρύβονται παντού (λίστα, αγγελία, πάνελ).
  function hideAds(D = document) {
    D.querySelectorAll('div,span,p').forEach(x => {
      if (x.children.length || x.textContent.trim() !== 'Χώρος Διαφήμισης' || x.closest('[data-axad]')) return;
      let q = x; while (q.parentElement && q.parentElement !== D.body && q.parentElement.textContent.trim() === 'Χώρος Διαφήμισης') q = q.parentElement;
      q.dataset.axad = '1'; q.style.setProperty('display', 'none', 'important');
    });
  }
  // Δάνειο / ασφάλεια / μεταφορά / «Στείλε τον ειδικό»: κλειστά παντού (σελίδα αγγελίας και πάνελ), ανοίγουν με κλικ στον τίτλο.
  const EXTRA = /^(Υπολογισμός δανείου|Online Χρηματοδότηση|Ασφάλεια οχήματος|Μεταφορά οχήματος|Στείλε τον ειδικό)/;
  const COL_CSS = '[data-axcol]{position:relative}[data-axcol]:not([data-axopen]){max-height:60px;overflow:hidden;cursor:pointer}[data-axcol]:not([data-axopen]):hover{background:#f6f8fc}' +
    '[data-axcol]::after{content:"▾";position:absolute;right:6px;top:18px;font-size:13px;color:#5b6b85;pointer-events:none}[data-axcol]:not([data-axopen])::after{content:"▸"}';
  function collapseExtras(D = document) {
    if (!D.getElementById('ax-colcss')) { const st = D.createElement('style'); st.id = 'ax-colcss'; st.textContent = COL_CSS; D.head.appendChild(st); }
    D.querySelectorAll('h2,h3,h4,div,span,p').forEach(h => {
      if (h.children.length || !EXTRA.test(h.textContent.trim()) || !h.getBoundingClientRect().width || h.closest('button,a')) return; // όχι κουμπιά
      const head = h.textContent.trim();
      // η κάρτα = ο πιο εξωτερικός πρόγονος που ακόμα ξεκινά με τον τίτλο (και όχι ολόκληρη η στήλη)
      let card = h; while (card.parentElement && card.parentElement !== D.body && card.parentElement.textContent.trim().startsWith(head)) card = card.parentElement;
      if (card === h || card.__axcol || card.closest('[data-axcol]') !== null && card.closest('[data-axcol]') !== card) return;
      if (card.getBoundingClientRect().height < 70) return; // ήδη μικρό
      card.__axcol = true; card.dataset.axcol = '1'; // κατάσταση σε data-* (το car.gr ξαναγράφει τις κλάσεις)
      card.addEventListener('click', ev => {
        if (!card.dataset.axopen) { ev.preventDefault(); ev.stopPropagation(); card.dataset.axopen = '1'; }
        else if (ev.clientY - card.getBoundingClientRect().top < 56) { ev.preventDefault(); ev.stopPropagation(); delete card.dataset.axopen; }
      }, true);
    });
  }
  // Πάνελ: μία στήλη (τιμή & πωλητής δίπλα-δίπλα κάτω από τα χαρακτηριστικά, μετά η περιγραφή, δάνειο/ασφάλεια κλειστά).
  // Καλείται από τη λίστα πάνω στο iframe (δεν βασιζόμαστε στο αν το Tampermonkey τρέχει μέσα σε iframes).
  function paneSetup(D, done) {
    if (!D) return;
    if (D.__axPane) { done && done(); return; } // το έχει ήδη τακτοποιήσει το script μέσα στο παράθυρο
    D.__axPane = true;
    const W = D.defaultView;
    const vis = el => el && el.getBoundingClientRect().width > 0;
    const layout = () => {
      // Διάταξη «κινητού» του car.gr: όλα σε μία στήλη. Βρίσκουμε τη στήλη (κοινός γονέας «Χρονολογία» & «Ιδιαιτερότητες/Περιγραφή»).
      const lab = t => [...D.querySelectorAll('div,span,p,h2,h3')].find(x => !x.children.length && vis(x) && x.textContent.trim() === t);
      const a1 = lab('Χρονολογία'), a2 = lab('Περιγραφή') || lab('Ιδιαιτερότητες') || lab('Χαρακτηριστικά');
      if (!a1 || !a2) return false;
      const anc = el => { const r = []; while (el) { r.push(el); el = el.parentElement; } return r; };
      const A2 = anc(a2), col = anc(a1).find(x => A2.includes(x)); if (!col || col.children.length < 3) return false;
      col.dataset.axg = '1';
      [...col.children].forEach((c, i) => {
        const t = c.textContent.trim();
        if (i === 0) c.dataset.axfirst = '1';
        else if (/^Περιγραφή/.test(t)) c.dataset.axdesc = '1';
      });
      return true;
    };
    const st = D.createElement('style');
    // Σειρά: φωτογραφίες+τιμή+χαρακτηριστικά · περιγραφή · τα υπόλοιπα (δάνειο/ασφάλεια/μεταφορά κλειστά).
    st.textContent = '[data-axg]{display:flex!important;flex-direction:column}[data-axg]>*{order:3}[data-axg]>[data-axfirst]{order:0}[data-axg]>[data-axdesc]{order:1}' +
      '[data-axad]{display:none!important}';
    (D.head || D.documentElement).appendChild(st);
    let t = 0; const iv = setInterval(() => { const ok = layout(); if (ok) { collapseExtras(D); thumbs(); } if (ok || ++t > 60) { clearInterval(iv); done && done(ok); } }, 100);
    hideAds(D);
    // Τα μικρά thumbnails κάτω από τη φωτογραφία: το car.gr τα κρύβει στη διάταξη κινητού – τα εμφανίζουμε (το κλικ αλλάζει φωτογραφία).
    const thumbs = () => { D.querySelectorAll('.thumbs-section').forEach(x => x.style.setProperty('display', 'flex', 'important'));
      D.querySelectorAll('.thumbs-container').forEach(x => x.style.setProperty('display', 'block', 'important')); };
    thumbs();
    let mt; new W.MutationObserver(() => { clearTimeout(mt); mt = setTimeout(() => { hideAds(D); layout(); collapseExtras(D); thumbs(); }, 120); }).observe(D.body, { childList: true, subtree: true });
  }
  if (window.top !== window) { if (IS_VIEW) paneSetup(document); return; }
  // ---------------- Ρυθμίσεις ----------------
  const RULES = {
    manual: 'Τα έκρυψα εγώ',
    turbo: 'Turbo', crossover: 'Crossover/SUV', robotic: 'Ρομποτικό', fleet: 'Πολλά χλμ/χρόνο', x4: '4x4',
    rental: 'Ενοικίασης', diesel: 'Diesel', phev: 'Plug-in υβριδικό', ev: 'Ηλεκτρικό', region: 'Άλλη περιοχή', damage: 'Με ζημιά',
    suspicious: 'Ύποπτη τιμή', price: 'Χωρίς τιμή', fresh: 'Καινούργιο',
    trade: 'Μόνο για εμπόρους', foreign: 'Ξένα νούμερα', wanted: 'Ζητείται (όχι πώληση)',
  };
  // Ό,τι έχει φίλτρο στο car.gr το αποφασίζει το car.gr: το script δεν το κρύβει, εκτός αν το ζητήσεις από τις «κρυμμένες».
  // SOFT: κανονικές αγγελίες, αξιολογούνται όπως όλες. LAST: φαίνονται, αλλά ξεθωριασμένες στο τέλος με τον λόγο.
  const SOFT = ['region', 'diesel', 'phev', 'ev', 'x4', 'crossover', 'fresh'];
  const LAST = ['damage', 'price', 'trade', 'foreign', 'wanted', 'rental'];
  const DEFAULTS = {
    hide: Object.fromEntries(Object.keys(RULES).map(k => [k, !SOFT.includes(k) && !LAST.includes(k)])), mig: 88,
    kmYr: 7000, petrol: 1.994, fleetKm: 20000, suspiciousPct: 60, okBand: 700, newCapPct: 85,
    pcFrom: 10000, pcTo: 20799, all: false, maxAds: 600, sort: true,
  };
  const KEY = 'axia-v3';
  const VERSION = '9.3', SRC = 'https://raw.githubusercontent.com/konkornarakis/cargr-helper/main/cargr-axia.user.js';
  let S = (() => { try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); const old = s.mig === 88 ? s.hide || {} : Object.fromEntries(Object.entries(s.hide || {}).filter(([k]) => !SOFT.includes(k) && !LAST.includes(k)));
    return { ...DEFAULTS, ...s, mig: 88, hide: { ...DEFAULTS.hide, ...old } }; } catch { return structuredClone(DEFAULTS); } })();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
  let BAN = (() => { try { return JSON.parse(localStorage.getItem(KEY + '-ban') || '{}'); } catch { return {}; } })();
  const saveBan = () => { try { localStorage.setItem(KEY + '-ban', JSON.stringify(BAN)); } catch {} };
  // Ιστορικό: κάθε αγγελία που έχει αναλυθεί, με τιμή, αξία και αλλαγές τιμής
  let HIST = (() => { try { return JSON.parse(localStorage.getItem(KEY + '-hist') || '{}'); } catch { return {}; } })();
  const HAD_HIST = Object.keys(HIST).length > 0;
  let histT;
  const saveHist = () => { clearTimeout(histT); histT = setTimeout(() => { try { localStorage.setItem(KEY + '-hist', JSON.stringify(HIST)); } catch {} }, 500); };
  const today = () => new Date().toISOString().slice(0, 10);
  function record(e) {
    const c = e.c; if (!c.id || !c.price) return;
    let h = HIST[c.id];
    if (!h) { h = HIST[c.id] = { first: today(), prices: [] }; e.isNew = HAD_HIST; }
    if (h.p && h.p !== c.price) { h.prices.push([today(), h.p]); h.prev = h.p; }
    Object.assign(h, { t: c.title, y: c.year, km: c.km, p: c.price, v: Math.round(c.value) || null, d: isNaN(c.diff) ? null : Math.round(c.diff),
      o: e.out || '', a: c.area || '', last: today(), mod: c.mod || h.mod, cr: c.created || h.cr });
    saveHist();
  }
  // ημερομηνίες καταχώρισης/αλλαγής από τα δεδομένα της σελίδας
  // Δομημένα στοιχεία κάθε αγγελίας από τα δεδομένα της σελίδας του car.gr (ίδια με τον πίνακα «Χαρακτηριστικά»).
  // Λίστα: αντικείμενα με fueltype/engineSize/mileage/keyFeatures… · Σελίδα αγγελίας: αντικείμενο με specifications[].
  const REC = {}, PHOTOS = {};
  // Φωτογραφίες αγγελίας: η πιο μεγάλη λίστα μέσα στα δεδομένα της όπου ΚΑΘΕ στοιχείο έχει εικόνα με τον αριθμό της αγγελίας.
  // Επιστρέφει [[διευθύνσεις της ίδιας φωτογραφίας σε διάφορα μεγέθη], …]
  function photosOf(A, root, id) {
    const isPic = v => typeof v === 'string' && v.length < 400 && v.includes(id) && /\.(jpe?g|webp|avif)(\?|$)/i.test(v);
    const urls = (i, d = 0, out = []) => { const x = typeof i === 'number' ? A[i] : i;
      if (isPic(x)) out.push(x); else if (x && typeof x === 'object' && d < 4) Object.values(x).forEach(v => { if (typeof v === 'number') urls(v, d + 1, out); }); return out; };
    const seen = new Set(); let best = [];
    (function walk(x, d) {
      if (!x || typeof x !== 'object' || seen.has(x) || d > 6) return; seen.add(x);
      if (Array.isArray(x) && x.length > 1) {
        const l = x.map(i => typeof i === 'number' ? urls(i) : []);
        const first = new Set(l.map(u => u[0])), sizes = new Set(l.map(u => stem(u[0] || '')));
        if (l.every(u => u.length) && first.size === l.length && sizes.size > 1 && l.length > best.length) best = l;
      }
      Object.values(x).forEach(v => { if (typeof v === 'number') walk(A[v], d + 1); });
    })(root, 0);
    return best;
  }
  // «…/123_4_b.jpg» → «123_4»: ίδιο για όλα τα μεγέθη της ίδιας φωτογραφίας · size: ό,τι περισσεύει
  const stem = u => u.split('?')[0].split('/').pop().replace(/\.\w+$/, '').replace(/_[a-z]{1,2}$/i, '');
  // Μία διεύθυνση ανά φωτογραφία. Η σελίδα έχει κάθε φωτογραφία σε πολλά μεγέθη· δοκιμάζουμε τρόπους να τα ξεχωρίσουμε
  // και κρατάμε αυτόν που βγάζει ΟΣΕΣ λέει ο μετρητής του car.gr (known).
  function pickPhotos(urls, known, cover) {
    const all = [...new Set(urls)], ext = u => (u.split('?')[0].match(/\.\w+$/) || [''])[0], dir = u => u.slice(0, u.lastIndexOf('/') + 1).replace(/\d{5,}/g, '#');
    const tail = u => (u.split('?')[0].match(/[-_]([a-z]{1,2}|\w*\d+x\d+|[a-z]+)\.\w+$/i) || ['', ''])[1] + ext(u) + (u.split('?')[1] || '');
    const c = [];
    for (const sig of [u => dir(u) + tail(u), dir, tail, ext]) {
      const g = {}; all.forEach(u => { const k = sig(u); (g[k] = g[k] || []).push(u); });
      c.push(...Object.values(g).sort((a, b) => b.includes(cover) - a.includes(cover)));
    }
    const by = new Map(); all.forEach(u => { const k = stem(u); if (!by.has(k)) by.set(k, u); });
    c.push([...by.values()], all);
    const uniq = l => new Set(l.map(stem)).size === l.length; // όχι δύο μεγέθη της ίδιας
    if (known > 1) return c.find(l => l.length === known && uniq(l)) || c.find(l => l.length === known) ||
      c.filter(l => l.length > 1 && l.length < known * 1.5 && uniq(l)).sort((a, b) => Math.abs(a.length - known) - Math.abs(b.length - known))[0] || [];
    return c.filter(uniq).sort((a, b) => b.length - a.length)[0] || [];
  }
  const FUEL = f => !f ? null : /Plug-in/i.test(f) ? 'phev' : /Υβριδικό πετρέλαιο|^Πετρέλαιο/.test(f) ? 'diesel' : /Υβριδικό/.test(f) ? 'hybrid' :
    /^Ηλεκτρικό/.test(f) ? 'ev' : /Υγραέριο|Φυσικό/.test(f) ? 'lpg' : /Βενζίνη/.test(f) ? 'petrol' : null;
  function nuxtDates(text) {
    const out = {};
    try {
      const A = JSON.parse(text);
      const R = (v, d = 0) => { if (d > 5 || typeof v !== 'number') return v; const x = A[v];
        if (Array.isArray(x)) return ['ShallowReactive', 'Reactive', 'Ref'].includes(x[0]) ? R(x[1], d + 1) : x.map(i => R(i, d + 1));
        if (x && typeof x === 'object') { const o = {}; for (const k in x) o[k] = R(x[k], d + 1); return o; } return x; };
      const n = v => v == null ? NaN : parseInt(String(v).replace(/[^\d]/g, ''), 10);
      let vpc = NaN, vcity = ''; const views = [];
      // σελίδα αγγελίας: προαιρετικά πεδία που συμπληρώνει ο πωλητής (CO₂, τέλη, κάτοχοι, βιβλίο σέρβις, εισαγωγή)
      const NV = {};
      for (const o of A) if (o && typeof o === 'object' && !Array.isArray(o) && 'name' in o && 'value' in o && typeof A[o.name] === 'string' && !(A[o.name] in NV)) NV[A[o.name]] = R(o.value);
      for (const o of A) {
        if (o && typeof o === 'object' && !Array.isArray(o) && 'postcode' in o && /^\d{5}$/.test(A[o.postcode]) && isNaN(vpc)) { vpc = +A[o.postcode]; vcity = A[o.city] || ''; }
        if (!o || typeof o !== 'object' || Array.isArray(o) || !('id' in o)) continue;
        const id = A[o.id];
        if ('modified' in o) out[id] = [A[o.modified], A[o.created]];
        let r = null;
        if ('fueltype' in o && 'mileage' in o) { // κάρτα λίστας
          const kf = Object.fromEntries((R(o.keyFeatures) || []).map(f => [f.key, f.value]));
          const tp = R(o.titleParts) || {}, sel = R(o.seller) || {}, lea = R(o.leasing) || {};
          r = { make: tp.make, model: tp.model, variant: tp.variant || '', reg: R(o.registration), price: R(o.rawPrice), km: R(o.mileage), cc: R(o.engineSize),
            hp: kf.engine_power, fuel: R(o.fueltype), gear: kf.gearbox_type || null, crashed: R(o.crashed), foreign: R(o.foreignNumberPlate),
            dealersOnly: R(o.dealersOnly), isNew: R(o.isNew), offer: R(o.offertype), leasingOnly: !!lea.onlyLeasing,
            dealer: sel.type ? sel.type === 'Dealer' : null, pc: n(String(R(o.address) || '').match(/\d{5}/)?.[0]), category: R(o.category) || '' };
        } else if ('specifications' in o) { // σελίδα αγγελίας
          const sp = Object.fromEntries((R(o.specifications) || []).map(x => [x.name, x.value]));
          const tp = R(o.titleParts) || {}, pr = (R(o.price) || {}).extra || {}, st = R(o.states) || {}, cond = R(o.condition) || {};
          r = { make: tp.make, model: tp.model, variant: tp.variant || '', reg: sp.registration, price: pr.rawPrice, km: sp.mileage, cc: sp.engine_size,
            hp: sp.engine_power, fuel: sp.fuel_type, gear: sp.gearbox_type || null, drive: sp.drive_type || '', crashed: R(o.crashed), foreign: pr.foreignNumbers,
            dealersOnly: st.dealersOnly, isNew: cond.isNew, offer: R(o.offertype), leasingOnly: !!(R(o.leasing) || {}).onlyLeasing, dealer: null, pc: NaN, category: '', view: 1 };
        }
        if (r) {
          const ph = photosOf(A, o, String(id)); if (ph.length > (PHOTOS[id] || []).length) PHOTOS[id] = ph;
          const reg = String(r.reg || ''); const y = (reg.match(/(19|20)\d\d/) || [])[0];
          REC[id] = { ...r, year: y ? +y : (R(o.titleParts) || {}).year, price: typeof r.price === 'number' ? r.price : n(r.price), km: n(r.km), cc: n(r.cc), hp: n(r.hp),
            fuelText: r.fuel, fuel: FUEL(r.fuel), auto: r.gear ? /Αυτόματο|Ημιαυτόματο/.test(r.gear) : null, semi: r.gear ? /Ημιαυτόματο/.test(r.gear) : false };
          if (r.view) views.push(id);
        }
      }
      // σελίδα αγγελίας: ο Τ.Κ. του πωλητή είναι σε ξεχωριστό αντικείμενο location {postcode, city}
      const num1 = v => { const x = parseInt(String(v ?? '').replace(/[^\d]/g, ''), 10); return isNaN(x) ? NaN : x; };
      for (const id of views) Object.assign(REC[id], { pc: vpc, city: vcity,
        co2: typeof NV.emissions_co2 === 'string' ? num1(NV.emissions_co2) : NaN,
        taxField: typeof NV.circulation_tax === 'string' && /€/.test(NV.circulation_tax) ? num1(NV.circulation_tax) : NaN,
        owners: num1(NV.previous_owners), serviceBook: !!NV.service_book, imported: !!NV.imported, greek: !!NV.greek_dealership });
    } catch {}
    return out;
  }
  const DATES = nuxtDates(document.getElementById('__NUXT_DATA__')?.textContent || '[]');
  const days = d => d ? Math.max(0, Math.round((Date.now() - new Date(d.replace(' ', 'T')).getTime()) / 864e5)) : null;
  // car.gr API για «P» (αποθήκευση) και σύγκριση
  const api = (url, method, body) => fetch(url, { method, credentials: 'include', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  let FAVS = null;
  const favs = () => FAVS || (FAVS = api('/api/classifieds/favorites/?category=15001&per_page=1000', 'GET')
    .then(r => r.json()).then(j => new Set((j.data?.classifieds?.rows || []).map(x => String(x.id)))).catch(() => new Set()));

  // ---------------- Μοντέλο (ίδιο με τον πίνακα «Σύγκριση αυτοκινήτων») ----------------
  const LIFE = 19, KM_WEAR = 12000, M_BASE = 200, M_SLOPE = 30, SCRAP = 300, RATE = 0.03, AGE_W = 0.5, KWH = 0.20,
        RISK = { warranty: 500, good: 1000, unknown: 1500, fleet: 2500 }, DELAY = 2500;
  // Τιμή καινούργιου σήμερα (Ελλάδα, βασική έκδοση)
  const NEW = [[/aygo/, 19670], [/yaris(?! cross)/, 21750], [/mazda ?2/, 19900], [/swift/, 16990], [/ignis/, 16630],
    [/\bi ?10\b/, 16690], [/\bi ?20\b/, 18390], [/picanto/, 15990], [/space ?star/, 13950], [/jazz/, 27500], [/corolla/, 26650],
    [/stonic/, 18340], [/vitara/, 20580], [/kona/, 22990], [/\b208\b/, 18400], [/c3(?! ?aircross)/, 16900]];
  // Τιμή καταλόγου καινούργιου ΑΝΑ ΧΡΟΝΙΑ (Ελλάδα, βασική έκδοση, χωρίς απόσυρση/εκπτώσεις).
  // [regex, [[γενιά από, έως, {έτος: βενζίνη | [βενζίνη, υβριδικό]}], ...]]
  const YEARLY = [
    [/yaris(?! cross)/, [[2011, 2013, {}], [2014, 2016, { 2014: 12580 }], [2017, 2019, { 2017: [12000, 16690] }],
      [2020, 2030, { 2020: [13770, 17340], 2021: [13770, 17460], 2022: [15420, 19130], 2023: [16020, 19880],
        2024: [0, 21270], 2025: [0, 21620], 2026: [0, 21750] }]]],
    [/aygo/, [[2014, 2017, {}], [2018, 2021, { 2018: 10980 }], [2022, 2024, { 2022: 13920, 2023: 14370 }], [2025, 2030, { 2025: [0, 19500], 2026: [0, 19670] }]]],
    [/\biq\b/, [[2009, 2015, { 2009: 12850 }]]], [/auris/, [[2013, 2018, { 2013: 15950 }]]],
    [/corolla/, [[2019, 2030, { 2019: [17650, 21200] }]]],
    [/swift/, [[2010, 2016, { 2010: 12490 }], [2017, 2019, { 2017: 11680 }], [2020, 2023, { 2020: 13350 }],
      [2024, 2030, { 2024: 18450, 2025: 17450, 2026: 17090 }]]],
    [/ignis/, [[2017, 2019, { 2017: 11530 }], [2020, 2025, { 2020: 13030 }]]],
    [/baleno/, [[2016, 2020, { 2016: 11340 }]]], [/celerio/, [[2015, 2020, {}]]], [/vitara/, [[2015, 2030, { 2015: 15560, 2025: 20580 }]]],
    [/\bi ?10\b/, [[2008, 2013, {}], [2014, 2019, {}], [2020, 2030, { 2020: 11190, 2022: 12590, 2023: 16690, 2024: 16690, 2025: 16690 }]]],
    [/\bi ?20\b/, [[2009, 2014, {}], [2015, 2020, {}], [2021, 2030, { 2021: 13890, 2023: 18890 }]]],
    [/\bi ?30\b/, [[2012, 2016, { 2012: 12490 }], [2017, 2030, { 2017: 15790 }]]],
    [/bayon/, [[2021, 2030, { 2021: 15790 }]]], [/kona/, [[2017, 2022, { 2017: 16590 }], [2023, 2030, {}]]],
    [/picanto/, [[2011, 2016, { 2011: 9290 }], [2017, 2030, { 2017: 10990, 2020: 12190, 2021: 12190, 2024: 16790, 2026: 16890 }]]],
    [/\brio\b/, [[2011, 2016, { 2011: 12790 }], [2017, 2030, { 2017: 12190 }]]], [/stonic/, [[2017, 2030, { 2017: 14590, 2020: 14190 }]]],
    [/ceed/, [[2012, 2017, {}], [2018, 2030, { 2018: 16890 }]]],
    [/micra/, [[2010, 2016, { 2010: 10490 }], [2017, 2023, { 2017: 12090 }]]], [/\bnote\b/, [[2013, 2017, { 2013: 11950 }]]],
    [/pulsar/, [[2014, 2018, { 2014: 14990 }]]], [/juke/, [[2010, 2019, { 2010: 16980, 2014: 16590 }]]], [/qashqai/, [[2014, 2020, {}]]],
    [/jazz/, [[2015, 2019, { 2015: 16990, 2018: 15110 }], [2020, 2030, { 2020: [0, 21700] }]]],
    [/mazda ?2/, [[2015, 2030, { 2022: [0, 18692], 2023: [16511, 18692], 2025: [0, 19900] }]]],
    [/space ?star/, [[2013, 2030, { 2013: 11860, 2016: 12990 }]]],
    [/clio/, [[2012, 2018, { 2012: 11650 }], [2019, 2030, { 2019: 13490 }]]], [/\b208\b/, [[2012, 2018, { 2012: 12900 }], [2019, 2030, { 2019: 13580 }]]],
    [/c3(?! ?aircross)/, [[2016, 2023, { 2016: 12740 }], [2024, 2030, { 2024: 16900 }]]], [/fiesta/, [[2017, 2023, { 2017: 12990 }]]],
    [/corsa/, [[2019, 2030, { 2019: 13580 }]]]];
  // Τιμή καινούργιου για τη χρονιά του αυτοκινήτου: ακριβής αν υπάρχει, αλλιώς η πιο κοντινή χρονιά ΤΗΣ ΙΔΙΑΣ γενιάς.
  // Τιμές ανά κινητήρα, όπου υπάρχουν: [μοντέλο, χρονιά, cc, hp, αυτόματο, €] = η φθηνότερη έκδοση με αυτόν τον κινητήρα (gocar.gr)
  const BY_ENGINE = [
    [/\brio\b/, 2021, [990, 1000], [95, 105], false, 19590], [/\brio\b/, 2021, [990, 1000], [95, 105], true, 20990],
    [/\brio\b/, 2021, [990, 1000], [115, 125], true, 22290], [/\brio\b/, 2021, [1190, 1260], [80, 90], false, 16890]];
  function newPriceFor(key, year, full, c) {
    const be = BY_ENGINE.find(b => b[0].test(key) && Math.abs(b[1] - year) <= 1 && c.cc >= b[2][0] - 60 && c.cc <= b[2][1] + 60 && c.hp >= b[3][0] && c.hp <= b[3][1] && !!c.auto === b[4]);
    if (be) return { price: be[5], year: be[1], exact: be[1] === year, note: 'φθηνότερη έκδοση με αυτόν τον κινητήρα (gocar.gr)' };
    if (isTurbo(c)) return null; // οι τιμές από κάτω είναι της βασικής, ατμοσφαιρικής έκδοσης
    const gens = (YEARLY.find(([re]) => re.test(key)) || [])[1]; if (!gens) return null;
    const g = gens.find(([a, b]) => year >= a && year <= b); if (!g) return null;
    const pick = (v) => Array.isArray(v) ? (full ? v[1] : v[0]) : (full ? 0 : v);
    const ys = Object.keys(g[2]).map(Number).filter(y => pick(g[2][y]) > 0).sort((x, y) => Math.abs(x - year) - Math.abs(y - year) || x - y);
    if (!ys.length) return null;
    return { price: pick(g[2][ys[0]]), year: ys[0], exact: ys[0] === year };
  }
  const NOW_Y = new Date().getFullYear() + new Date().getMonth() / 12;
  const num = s => s ? parseInt(String(s).replace(/[^\d]/g, ''), 10) : NaN;
  const eur = n => (Math.round(n / 100) * 100).toLocaleString('el-GR') + ' €';
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // ---------------- Εμφάνιση ----------------
  const css = document.createElement('style');
  css.textContent = `
  #ax-bar{position:sticky;top:72px;z-index:30;margin:0 0 16px;background:#fff;border:1px solid #dbe3f0;border-radius:14px;box-shadow:0 4px 18px rgba(13,71,161,.08);font-size:14px;color:#1f2937;overflow:visible}
  #ax-bar .ax-prog{padding:2px 14px 12px}#ax-bar .ax-prog[hidden]{display:none}
  .ax-pt{display:flex;justify-content:space-between;gap:16px;font-size:13px;margin-bottom:6px}.ax-pt b{font-weight:600;color:#1f2937}.ax-pt span{color:#475569;white-space:nowrap;font-variant-numeric:tabular-nums}
  .ax-pb{height:8px;border-radius:999px;background:#e5ebf4;overflow:hidden}.ax-pb i{display:block;height:100%;width:0;border-radius:999px;background:#1565c0;transition:width .5s}
  .ax-prog.wait .ax-pb i{background:#d97706}.ax-prog.done .ax-pb i{background:#137333}.ax-prog.stop .ax-pb i{background:#b91c1c}
  #ax-bar .ax-row{display:flex;align-items:center;gap:10px;padding:10px 14px;flex-wrap:nowrap;white-space:nowrap}
  .ax-logo{font-weight:700;color:#0d47a1;letter-spacing:.2px}
  .ax-ver{font-weight:500;color:#475569;font-size:12px}.ax-ver a{color:#92400e;background:#fef3c7;border-radius:999px;padding:2px 8px;text-decoration:none;font-weight:600}
  .ax-stat{padding:4px 10px;border-radius:999px;background:#f1f5fb;color:#334155;white-space:nowrap}
  .ax-stat b{font-weight:700}
  .ax-stat.good{background:#e6f4ea;color:#137333}
  .ax-btn{border:1px solid #dbe3f0;background:#fff;border-radius:999px;padding:4px 12px;cursor:pointer;color:#334155;font:inherit;white-space:nowrap}
  .ax-btn:hover{background:#f1f5fb}.ax-btn.on{background:#e8f0fe;border-color:#1565c0;color:#0d47a1}
  .ax-sp{flex:1}
  .ax-sw{display:inline-flex;align-items:center;gap:8px;cursor:pointer;user-select:none;white-space:nowrap;color:#334155}
  .ax-sw input{display:none}.ax-sw i{width:34px;height:20px;border-radius:999px;background:#cbd5e1;position:relative;transition:.2s}
  .ax-sw i:after{content:'';position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 2px #0003;transition:.2s}
  .ax-sw input:checked+i{background:#1565c0}.ax-sw input:checked+i:after{left:16px}
  .ax-drop{display:none;padding:2px 14px 12px;border-top:1px solid #eef2f7}
  .ax-drop.open{display:block}
  .ax-hint{color:#64748b;font-size:12px;margin:8px 0 6px}
  .ax-tag{display:inline-flex;gap:6px;align-items:center;margin:0 6px 6px 0;padding:4px 10px;border-radius:999px;border:1px solid #cbd5e1;cursor:pointer;background:#fff;font:inherit;color:#334155}
  .ax-tag.hid{background:#334155;border-color:#334155;color:#fff}
  .ax-tag small{opacity:.75}
  .ax-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px 16px;margin-top:8px}
  .ax-grid label{display:flex;justify-content:space-between;align-items:center;gap:8px;color:#475569}
  .ax-grid input{width:82px;padding:4px 8px;border:1px solid #cbd5e1;border-radius:8px;font:inherit}
  .ax-link{color:#0d47a1;cursor:pointer;font-weight:600;font-size:13px}
  .ax-chip{position:relative;display:inline-flex;align-items:center;gap:6px;margin-left:10px;padding:3px 10px;border-radius:999px;font-size:13px;font-weight:700;line-height:20px;white-space:nowrap;cursor:help}
  .ax-good{background:#137333;color:#fff}.ax-ok{background:#fef3c7;color:#92400e}.ax-bad{background:#f1f5f9;color:#64748b;font-weight:600}.ax-out{background:#fee2e2;color:#b91c1c;font-weight:600}
  .ax-tip{display:none;position:fixed;z-index:2147483647;pointer-events:none;width:340px;padding:6px 14px;border-radius:12px;background:#0f172a;color:#e2e8f0;font-size:13px;font-weight:400;line-height:1.5;white-space:normal;box-shadow:0 10px 30px #0005;cursor:default}
  .ax-tip .r{padding:7px 0;border-bottom:1px solid #1e293b}.ax-tip .r:last-child{border:0}.ax-tip .h{display:flex;justify-content:space-between;gap:12px}.ax-tip .h span:first-child{color:#94a3b8}.ax-tip .h span:last-child{color:#fff;font-weight:600;text-align:right}.ax-tip .n{color:#64748b;font-size:11.5px;line-height:1.4;margin-top:2px}.ax-tip b{color:#fff}
  .ax-tip hr{border:0;border-top:2px solid #334155;margin:2px 0}
  .ax-x{margin-left:8px;padding:2px 9px;border:1px solid #e2e8f0;border-radius:999px;background:#fff;color:#94a3b8;font:600 12px system-ui;cursor:pointer;opacity:0;transition:opacity .15s}
  li:hover .ax-x{opacity:1}.ax-x:hover{color:#b91c1c;border-color:#fecaca;background:#fef2f2}
  .ax-gal{position:absolute;inset:0;z-index:5;pointer-events:none;overflow:hidden;border-radius:inherit}
  .ax-gal [hidden]{display:none!important}
  .ax-gal>img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#fff}
  .ax-gal>button{position:absolute;top:50%;transform:translateY(-50%);width:36px;height:48px;border:0;padding:0 0 4px;background:rgba(15,23,42,.72);color:#fff;font:400 30px/1 system-ui;cursor:pointer;pointer-events:auto}
  @media(hover:hover){.ax-gal>button{opacity:0;transition:opacity .15s}li:hover .ax-gal>button{opacity:1}}
  .ax-gal>button:hover{background:rgba(15,23,42,.92)}
  .ax-gp{left:0;border-radius:0 8px 8px 0}.ax-gn{right:0;border-radius:8px 0 0 8px}
  .ax-gc{position:absolute;left:8px;bottom:8px;padding:2px 8px;border-radius:6px;background:rgba(15,23,42,.6);color:#fff;font:600 12px system-ui}
  li.ax-hidden{display:none!important} li.ax-dim{opacity:.55}
  li.ax-in{animation:axIn .5s ease-out both} @keyframes axIn{from{opacity:0}to{opacity:1}}
  .ax-date{margin-left:4px}
  li.ax-best>*{box-shadow:0 0 0 2px #137333;border-radius:12px}
  .ax-new{margin-left:6px;padding:2px 7px;border-radius:999px;background:#1565c0;color:#fff;font:700 11px system-ui;letter-spacing:.3px}
  .ax-drop-p{margin-left:6px;padding:2px 8px;border-radius:999px;background:#e6f4ea;color:#137333;font:700 12px system-ui}
  button.ax-cmp-on{background:#1565c0!important;color:#fff!important}
  #ax-hist{position:fixed;top:92px;bottom:16px;right:16px;z-index:45;display:none;flex-direction:column;background:#fff;border:1px solid #dbe3f0;border-radius:14px;box-shadow:0 10px 40px rgba(15,23,42,.18);font-size:13px;color:#1f2937}
  #ax-hist.open{display:flex}
  #ax-hist .ax-ph{display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid #eef2f7;font-size:14px;flex-wrap:wrap}
  #ax-hist .ax-ph b{flex:1}
  #ax-hist .ax-body{overflow:auto;flex:1}
  #ax-hist table{border-collapse:collapse;width:100%}
  #ax-hist th{position:sticky;top:0;background:#f8fafc;text-align:left;padding:8px;font-weight:600;color:#475569;cursor:pointer;white-space:nowrap}
  #ax-hist td{padding:7px 8px;border-top:1px solid #f1f5f9;white-space:nowrap}
  #ax-hist td a{color:#0d47a1;text-decoration:none;font-weight:600}
  #ax-hist tr.out td{color:#94a3b8}#ax-hist tr.out td a{color:#94a3b8}
  #ax-vbox{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:10px 0;white-space:nowrap}
  #ax-vbox .ax-x{padding:3px 8px;font-size:12px}
  #ax-vbox .ax-copy{min-width:92px;text-align:center}
  #ax-vbox .ax-x{opacity:1}
  #ax-pane{position:fixed;top:92px;bottom:16px;right:16px;z-index:40;display:none;flex-direction:column;background:#fff;border:1px solid #dbe3f0;border-radius:14px;box-shadow:0 10px 40px rgba(15,23,42,.18);overflow:hidden}
  #ax-pane.open{display:flex}
  #ax-pane .ax-ph{display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid #eef2f7;font-size:14px}
  #ax-pane .ax-ph b{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  #ax-pane .ax-ph a,#ax-pane .ax-ph button{border:1px solid #dbe3f0;background:#fff;border-radius:999px;padding:4px 10px;cursor:pointer;color:#334155;font:inherit;text-decoration:none;white-space:nowrap}
  #ax-pane .ax-ph .ax-keys{color:#94a3b8;font-size:12px}
  #ax-pane #ax-pchip .ax-chip{margin:0}
  #ax-pane .ax-ph .ax-copy{min-width:92px;text-align:center}
  #ax-pmsg{position:absolute;left:0;right:0;top:60px;z-index:1;padding:48px 24px;text-align:center;font-size:15px;color:#475569}#ax-pmsg[hidden]{display:none}#ax-pmsg a{color:#1565c0}
  #ax-pane iframe{flex:1;border:0;width:100%}
  li.ax-sel>*{box-shadow:0 0 0 3px #1565c0!important;border-radius:12px}`;
  document.head.appendChild(css);

  // ---------------- Ανάγνωση κάρτας ----------------
  // Τιμή = το μεγαλύτερο ποσό με € που ΔΕΝ είναι έκπτωση (-700€), προσαύξηση ή δόση (€/μήνα).
  function priceOf(t) {
    let best = 0; const re = /(^|[^\d.\-+−])([\d.]{3,})\s*€(?!\s*\/)/g; let m;
    while ((m = re.exec(t))) { const v = num(m[2]); if (v > best) best = v; }
    return best || null;
  }
  // Καύσιμο από τις ακριβείς λέξεις του car.gr (με κεφαλαίο πρώτο, όχι «ΗΛΕΚΤΡΙΚΗ ΟΡΟΦΗ» του τίτλου).
  const fuelOf = x => /Ηλεκτρικό(?! ?παράθ)/.test(x) && !/Υβριδικό/.test(x) ? 'ev' : /Plug-in|plug-in/.test(x) ? 'phev' : /Υβριδικό πετρέλαιο|Πετρέλαιο/.test(x) ? 'diesel' :
    /Υβριδικό/.test(x) ? 'hybrid' : /Υγραέριο|Φυσικό αέριο/.test(x) ? 'lpg' : 'petrol';
  function read(li, a) {
    const p = [], w = li.ownerDocument.createTreeWalker(li, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) { const n = w.currentNode, v = n.nodeValue.trim(); if (v && !n.parentElement.closest('.ax-chip,.axia-chip')) p.push(v); }
    const t = p.join(' ');
    const slug = ((a.href.match(/view\/\d+-([^/?#]+)/) || [])[1] || '').replace(/-/g, ' ').toLowerCase();
    const img = li.querySelector('img[alt]');
    const area = t.match(/([Α-ΩΆ-Ώ][Α-ΩΆ-Ώ.\- ]{2,40}?)\s+(\d{5})\b/) || [];
    // Ο τίτλος της κάρτας (h3) είναι πάντα «Μάρκα Μοντέλο Έτος» – από εκεί το έτος, όχι από ελεύθερο κείμενο.
    const h3 = (li.querySelector('h3')?.textContent || '').trim();
    const yrs = h3.match(/\b(19[5-9]\d|20[0-3]\d)\b/g);
    // Τα τεχνικά διαβάζονται ΜΟΝΟ από τη γραμμή «95.053 Km • 1.798 cc • 136 hp», όχι από τίτλους τύπου «1.5cc» ή «4L/100km».
    const spec = t.match(/([\d.]+) Km • ([\d.]+) cc • (\d+) hp/) || [];
    const specLine = (t.match(/(?:[\d.]+ Km • )?[\d.]+ cc • [^•]*?hp(?: • [^•]+?){1,3}(?= [Α-ΩA-Z]{2,}|$)/) || [''])[0];
    const id = idOf(a), rec = REC[id];
    // υπότιτλος της κάρτας (έκδοση) = κείμενο μεταξύ τίτλου και τιμής· εκεί (και μόνο εκεί) ψάχνουμε λέξεις
    const sub = rec ? rec.variant : (h3 && t.includes(h3) ? t.split(h3)[1].split(/[\d.]+\s*€/)[0] : '');
    return withRec(sane({ text: t, slug, h3, sub, title: (h3 || (img && img.alt) || slug).trim(),
      year: yrs ? num(yrs[yrs.length - 1]) : num((t.match(/\b(20[0-3]\d|19\d\d)\b/) || [])[1]), price: priceOf(t),
      km: num(spec[1] || (t.match(/([\d.]+) Km\b/) || [])[1]), cc: num(spec[2] || (t.match(/(\d\.\d{3}|\d{3,4}) cc\b/) || [])[1]),
      // Σασμάν & καύσιμο ΜΟΝΟ από τη γραμμή τεχνικών («… • Χειροκίνητο • Βενζίνη»), όχι από τίτλους τύπου «ΗΛΕΚΤΡΙΚΗ ΟΡΟΦΗ».
      hp: num(spec[3] || (t.match(/(\d{2,3}) hp\b/) || [])[1]), auto: /• (Αυτόματο|Ημιαυτόματο)(?=\s|$)/.test(specLine) || !specLine && /Αυτόματο/.test(t),
      fuel: fuelOf(specLine || t),
      pc: num(area[2]), area: (area[1] || '').replace(/Ν\. \S+/, '').trim() }), rec);
  }
  // Όπου υπάρχει δομημένο στοιχείο από το car.gr, αυτό υπερισχύει του κειμένου.
  function withRec(c, rec) {
    if (!rec) return c;
    c.rec = rec;
    for (const k of ['year', 'price', 'km', 'cc', 'hp']) if (rec[k] > 0) c[k] = rec[k];
    if (rec.fuel) c.fuel = rec.fuel;
    if (rec.auto !== null) c.auto = rec.auto;
    if (rec.pc > 0) c.pc = rec.pc;
    return sane(c);
  }
  // Σκουπίδια που γράφουν οι πωλητές (1 cc, 1 hp, 101 km σε 6χρονο) = άγνωστο, όχι πραγματικό νούμερο.
  function sane(c) {
    if (c.cc < 600 || c.cc > 7000) c.cc = NaN;
    if (c.hp < 40 || c.hp > 700) c.hp = NaN;
    if (c.km < 1000 && c.year && c.year < new Date().getFullYear() - 1) c.km = NaN;
    return c;
  }
  const idOf = a => (a.href.match(/view\/(\d+)/) || [])[1];
  function cardsIn(doc) {
    const out = new Map();
    doc.querySelectorAll('a[href*="/classifieds/cars/view/"]').forEach(a => {
      const id = idOf(a);
      if (!id || out.has(id)) return;
      const li = a.closest('li');
      if (li && /€/.test(li.textContent) && /km/i.test(li.textContent)) out.set(id, { li, a });
    });
    return [...out.values()];
  }

  // ---------------- Κριτήρια & αξία ----------------
  // Ποια «αυτόματα» είναι στην πραγματικότητα ρομποτικά: i10 μόνο από 2020 (πριν: κλασικό 4άρι),
  // Picanto από 2021 (πριν: κλασικό 4άρι), Ignis έως 2019 (μετά CVT), Celerio πάντα AGS.
  // Το μοντέλο ΜΟΝΟ από τα πεδία μάρκα/μοντέλο του car.gr (όχι από τίτλους: το «CHRISTMAS» ταίριαζε με «C-HR»).
  const mkey = c => (c.rec ? c.rec.make + ' ' + c.rec.model : c.slug || '').toLowerCase().replace(/[-_]/g, ' ');
  function robotAuto(s, y) {
    return /\bi ?10\b/.test(s) && y >= 2020 || /picanto/.test(s) && y >= 2021 || /ignis/.test(s) && y < 2020 || /celerio/.test(s) ||
      /aygo(?! ?x)/.test(s) && y <= 2021 || /\b(107|108|c1)\b/.test(s); // Aygo MMT/x-shift, 107/108/C1 2-Tronic/ETG
  }
  // ΜΟΝΟ στοιχεία-πεδία του car.gr (μάρκα, μοντέλο, χρονιά, κυβικά, ίπποι, καύσιμο, σασμάν, κίνηση, ζημιά κ.λπ.).
  // Τίτλος, έκδοση και περιγραφή ΔΕΝ διαβάζονται ποτέ: τα γράφει ο πωλητής ό,τι θέλει.
  // Turbo από κυβικά/ίππους: ατμοσφαιρικοί βενζινοκινητήρες μένουν κάτω από ~90 hp/λίτρο (π.χ. 1.0 με 100 hp = T-GDi).
  // Στα πλήρη υβριδικά οι ίπποι είναι του συστήματος (π.χ. Corolla 2.0 196 hp), γι' αυτό εκεί μόνο κάτω από 1.450 cc (Suzuki BoosterJet).
  const isTurbo = c => !!(c.cc && c.hp && (c.fuel === 'petrol' || c.fuel === 'hybrid' && c.cc < 1450) && (c.cc < 1050 && c.hp >= 90 || c.hp / c.cc * 1000 > 90));
  const isRobotic = c => !!(c.rec && c.rec.semi && c.fuel !== 'hybrid' || c.auto && robotAuto(mkey(c), c.year));
  // Κατηγορίες που έχουν δικό τους φίλτρο στο car.gr
  function softOf(c) {
    const r = c.rec, s = mkey(c), out = [];
    if (r.isNew) out.push('fresh');
    if (c.pc && !(c.pc >= S.pcFrom && c.pc <= S.pcTo)) out.push('region');
    if (['diesel', 'phev', 'ev'].includes(c.fuel)) out.push(c.fuel);
    if (/4x4|AWD|4WD|Τετρακίνητ/i.test(r.drive || '')) out.push('x4');
    if (/cross|\bc ?hr\b|\brav ?4\b|kona|bayon|tucson|santa ?fe|stonic|xceed|niro|sportage|sorento|vitara|sx4|jimny|juke|qashqai|x ?trail|kicks|\basx\b|eclipse|outlander|\bcx ?\d|\bmx ?30\b|\b[hzc]r ?v\b|crosstar|urban ?cruiser/.test(s)) out.push('crossover');
    return out;
  }
  function rule(c) {
    const r = c.rec;
    c.soft = r ? softOf(c) : [];
    if (BAN[c.id]) return 'manual';
    if (!r) return null; // χωρίς δομημένα στοιχεία δεν κρίνουμε τίποτα
    if (r.crashed) return 'damage';
    if (r.offer && r.offer !== 'sale') return 'wanted';
    if (!c.price || c.price < 3000) return 'price';
    if (r.dealersOnly) return 'trade';
    if (r.foreign) return 'foreign';
    const cut = c.soft.find(k => S.hide[k]); // μόνο αν το έχεις κρύψει εσύ
    if (cut) return cut;
    if (isTurbo(c)) return 'turbo';
    if (isRobotic(c)) return 'robotic';
    if (r.leasingOnly) return 'rental';
    return null;
  }

  // ---------------- Επίσημα CO2 ανά κινητήρα ----------------
  // y: χρονιές 1ης ταξινόμησης, cc/hp: εύρος, a: αυτόματο (true/false, κενό = και τα δύο), f: 'h' υβριδικό / 'p' βενζίνη,
  // g: CO2 g/km (ή [ελάχ., μέγ.] όταν διαφέρει ανά έκδοση). Έως 2020 = NEDC (κύκλος της άδειας), από 2021 = WLTP.
  const ENG = [
    // Toyota Yaris (cararac.com· 2021+: Toyota Ireland 5/2021, autotijd.be)
    { m: /yaris(?! cross)/, y: [2011, 2013], cc: [1300, 1400], a: false, g: 127, s: 'cararac.com' },
    { m: /yaris(?! cross)/, y: [2011, 2013], cc: [1300, 1400], a: true, g: 118, s: 'cararac.com' },
    { m: /yaris(?! cross)/, y: [2011, 2013], f: 'h', g: 79, s: 'cararac.com' },
    { m: /yaris(?! cross)/, y: [2014, 2016], cc: [1300, 1400], a: false, g: 119, s: 'cararac.com' },
    { m: /yaris(?! cross)/, y: [2014, 2016], cc: [1300, 1400], a: true, g: [114, 119], s: 'cararac.com' },
    { m: /yaris(?! cross)/, y: [2014, 2020], cc: [990, 1000], g: 99, s: 'cararac.com' },
    { m: /yaris(?! cross)/, y: [2014, 2016], f: 'h', g: 75, s: 'cararac.com' },
    { m: /yaris(?! cross)/, y: [2017, 2020], f: 'h', g: [75, 82], s: 'cararac.com' },
    { m: /yaris(?! cross)/, y: [2017, 2020], cc: [1450, 1500], f: 'p', g: [109, 112], s: 'cararac.com' },
    { m: /yaris(?! cross)/, y: [2021, 2030], cc: [990, 1000], g: [127, 130], s: 'Toyota Ireland' },
    { m: /yaris(?! cross)/, y: [2021, 2030], cc: [1450, 1500], f: 'p', g: [118, 121], s: 'Toyota Ireland' },
    { m: /yaris(?! cross)/, y: [2021, 2030], f: 'h', g: [87, 98], s: 'autotijd.be' },
    // Toyota Aygo, Auris, Corolla (cararac.com· Corolla 2021+: gocar.gr)
    { m: /aygo(?! ?x)/, y: [2014, 2018], a: false, g: 95, s: 'cararac.com' },
    { m: /aygo(?! ?x)/, y: [2014, 2018], a: true, g: 97, s: 'cararac.com' },
    { m: /aygo(?! ?x)/, y: [2019, 2020], g: [86, 93], s: 'cararac.com' },
    { m: /auris/, y: [2015, 2018], cc: [1300, 1400], g: [128, 130], s: 'cararac.com' },
    { m: /auris/, y: [2013, 2015], f: 'h', g: [87, 88], s: 'cararac.com' },
    { m: /auris/, y: [2015, 2018], f: 'h', g: [79, 81], s: 'cararac.com' },
    { m: /corolla/, y: [2012, 2015], cc: [1300, 1400], g: 129, s: 'cararac.com' },
    { m: /corolla/, y: [2012, 2018], cc: [1550, 1650], a: false, g: 139, s: 'cararac.com' },
    { m: /corolla/, y: [2019, 2020], f: 'h', cc: [1700, 1850], g: [76, 77], s: 'cararac.com' },
    { m: /corolla/, y: [2019, 2020], f: 'h', cc: [1950, 2050], g: [84, 89], s: 'cararac.com' },
    { m: /corolla/, y: [2021, 2030], f: 'h', cc: [1700, 1850], g: 101, s: 'gocar.gr' },
    // Suzuki Swift (largus.fr, auto-data.net, cararac.com· 2021+: ADAC, suzuki.de)
    { m: /swift/, y: [2010, 2016], cc: [1200, 1260], hp: [91, 99], a: false, g: 116, s: 'largus.fr' },
    { m: /swift/, y: [2010, 2016], cc: [1200, 1260], hp: [91, 99], a: true, g: 128, s: 'auto-data.net' },
    { m: /swift/, y: [2014, 2016], cc: [1200, 1260], hp: [85, 90], a: false, g: 99, s: 'fleetnews.co.uk' },
    { m: /swift/, y: [2017, 2020], cc: [1190, 1260], hp: [85, 95], f: 'p', a: false, g: 98, s: 'cararac.com' },
    { m: /swift/, y: [2017, 2020], cc: [1190, 1260], hp: [85, 95], f: 'h', a: false, g: [94, 97], s: 'cararac.com' },
    { m: /swift/, y: [2020, 2020], cc: [1190, 1210], hp: [80, 84], a: false, g: 88, s: 'cararac.com' },
    { m: /swift/, y: [2020, 2020], cc: [1190, 1210], hp: [80, 84], a: true, g: 94, s: 'cararac.com' },
    { m: /swift/, y: [2021, 2023], cc: [1190, 1210], a: false, g: 106, s: 'vehiclescore.co.uk' },
    { m: /swift/, y: [2021, 2023], cc: [1190, 1210], a: true, g: 115, s: 'ADAC' },
    { m: /swift/, y: [2024, 2030], cc: [1190, 1210], a: false, g: 102, s: 'ADAC (4,4 l/100)' },
    { m: /swift/, y: [2024, 2030], cc: [1190, 1210], a: true, g: 106, s: 'ADAC' },
    { m: /ignis/, y: [2017, 2019], f: 'p', a: false, g: 104, s: 'cararac.com' },
    { m: /ignis/, y: [2017, 2019], f: 'h', a: false, g: 97, s: 'cararac.com' },
    // Hyundai i10, i20 (cararac.com· i20 2021+: autotijd.be / Hyundai Italia)
    { m: /\bi ?10\b/, y: [2011, 2013], cc: [990, 1000], g: 99, s: 'cararac.com' },
    { m: /\bi ?10\b/, y: [2011, 2013], cc: [1080, 1100], a: false, g: 110, s: 'cararac.com' },
    { m: /\bi ?10\b/, y: [2011, 2013], cc: [1080, 1100], a: true, g: 134, s: 'cararac.com' },
    { m: /\bi ?10\b/, y: [2011, 2013], cc: [1240, 1260], a: false, g: 108, s: 'cararac.com' },
    { m: /\bi ?10\b/, y: [2011, 2013], cc: [1240, 1260], a: true, g: 129, s: 'cararac.com' },
    { m: /\bi ?10\b/, y: [2014, 2016], cc: [990, 1000], a: false, g: 108, s: 'cararac.com' },
    { m: /\bi ?10\b/, y: [2014, 2016], cc: [990, 1000], a: true, g: 137, s: 'cararac.com' },
    { m: /\bi ?10\b/, y: [2014, 2016], cc: [1240, 1260], a: false, g: 114, s: 'cararac.com' },
    { m: /\bi ?10\b/, y: [2014, 2016], cc: [1240, 1260], a: true, g: 142, s: 'cararac.com' },
    { m: /\bi ?10\b/, y: [2017, 2019], cc: [990, 1000], a: false, g: [113, 117], s: 'cararac.com' },
    { m: /\bi ?10\b/, y: [2017, 2019], cc: [990, 1000], a: true, g: 129, s: 'cararac.com' },
    { m: /\bi ?10\b/, y: [2017, 2019], cc: [1240, 1260], a: false, g: 125, s: 'cararac.com' },
    { m: /\bi ?10\b/, y: [2017, 2019], cc: [1240, 1260], a: true, g: 141, s: 'cararac.com' },
    { m: /\bi ?10\b/, y: [2021, 2030], cc: [990, 1000], a: false, g: [115, 116], s: 'cararac.com' },
    { m: /\bi ?10\b/, y: [2021, 2030], cc: [1190, 1210], a: false, g: 121, s: 'cararac.com' },
    { m: /\bi ?10\b/, y: [2021, 2030], cc: [1190, 1210], a: true, g: 126, s: 'cararac.com' },
    { m: /\bi ?20\b/, y: [2015, 2018], cc: [1240, 1260], a: false, g: [109, 121], s: 'cararac.com' },
    { m: /\bi ?20\b/, y: [2015, 2018], cc: [1390, 1400], a: false, g: [122, 127], s: 'cararac.com' },
    { m: /\bi ?20\b/, y: [2015, 2018], cc: [1390, 1400], a: true, g: 155, s: 'cararac.com' },
    { m: /\bi ?20\b/, y: [2019, 2020], cc: [1240, 1260], a: false, g: 132, s: 'cararac.com' },
    { m: /\bi ?20\b/, y: [2021, 2030], cc: [1190, 1210], a: false, g: [117, 127], s: 'Hyundai Italia / autotijd.be' },
    // Kia Picanto, Rio (vehiclescore.co.uk, cararac.com, Kia France 2017· 2021+: kia.com, largus.fr, km77)
    { m: /picanto/, y: [2011, 2016], cc: [990, 1000], a: false, g: [99, 105], s: 'vehiclescore.co.uk / cararac.com' },
    { m: /picanto/, y: [2011, 2016], cc: [1240, 1260], a: false, g: [100, 109], s: 'vehiclescore.co.uk / cararac.com' },
    { m: /picanto/, y: [2011, 2016], cc: [1240, 1260], a: true, g: [125, 130], s: 'vehiclescore.co.uk / cararac.com' },
    { m: /picanto/, y: [2017, 2020], cc: [990, 1000], a: false, g: [97, 101], s: 'cararac.com' },
    { m: /picanto/, y: [2017, 2020], cc: [1240, 1260], a: false, g: [104, 106], s: 'cararac.com' },
    { m: /picanto/, y: [2017, 2020], cc: [1240, 1260], a: true, g: 124, s: 'cararac.com' },
    { m: /picanto/, y: [2021, 2030], cc: [990, 1000], a: false, g: [113, 121], s: 'largus.fr / kia.com' },
    { m: /picanto/, y: [2021, 2030], cc: [1190, 1260], a: false, g: [120, 127], s: 'kia.com' },
    { m: /\brio\b/, y: [2015, 2017], cc: [1240, 1260], a: false, g: [109, 115], s: 'cararac.com' },
    { m: /\brio\b/, y: [2015, 2017], cc: [1390, 1400], a: false, g: [114, 127], s: 'cararac.com' },
    { m: /\brio\b/, y: [2018, 2020], cc: [1240, 1260], a: false, g: [106, 109], s: 'cararac.com' },
    { m: /\brio\b/, y: [2018, 2020], cc: [1390, 1400], a: false, g: 114, s: 'cararac.com' },
    // Mazda2 (cararac.com· υβριδικό 2022+ = Yaris Hybrid)
    { m: /mazda ?2/, y: [2011, 2014], cc: [1340, 1360], g: 119, s: 'cararac.com' },
    { m: /mazda ?2/, y: [2011, 2014], cc: [1490, 1500], a: false, g: 135, s: 'cararac.com' },
    { m: /mazda ?2/, y: [2011, 2014], cc: [1490, 1500], a: true, g: 146, s: 'cararac.com' },
    { m: /mazda ?2/, y: [2015, 2019], cc: [1490, 1500], hp: [70, 80], f: 'p', g: 110, s: 'cararac.com' },
    { m: /mazda ?2/, y: [2015, 2019], cc: [1490, 1500], hp: [85, 95], f: 'p', a: false, g: 105, s: 'cararac.com' },
    { m: /mazda ?2/, y: [2015, 2019], cc: [1490, 1500], hp: [85, 95], f: 'p', a: true, g: 112, s: 'cararac.com' },
    { m: /mazda ?2/, y: [2015, 2019], cc: [1490, 1500], hp: [110, 120], f: 'p', g: 115, s: 'cararac.com' },
    { m: /mazda ?2/, y: [2020, 2020], cc: [1490, 1500], hp: [70, 95], f: 'p', a: false, g: [94, 95], s: 'cararac.com' },
    { m: /mazda ?2/, y: [2022, 2030], f: 'h', g: [87, 98], s: 'ίδιο με Yaris Hybrid (autotijd.be)' },
    // Honda Jazz (cararac.com)
    { m: /jazz/, y: [2011, 2014], cc: [1190, 1210], g: 123, s: 'cararac.com' },
    { m: /jazz/, y: [2011, 2014], cc: [1330, 1350], f: 'p', g: [125, 126], s: 'cararac.com' },
    { m: /jazz/, y: [2015, 2017], cc: [1310, 1320], a: false, g: 116, s: 'cararac.com' },
    { m: /jazz/, y: [2015, 2017], cc: [1310, 1320], a: true, g: 106, s: 'cararac.com' },
    { m: /jazz/, y: [2018, 2020], cc: [1310, 1320], a: false, g: [116, 120], s: 'cararac.com' },
    { m: /jazz/, y: [2018, 2020], cc: [1310, 1320], a: true, g: [106, 114], s: 'cararac.com' },
    { m: /jazz/, y: [2021, 2030], f: 'h', g: [102, 104], s: 'cararac.com' },
    // Nissan Micra, Mitsubishi Space Star (cararac.com)
    { m: /micra/, y: [2013, 2016], cc: [1190, 1210], hp: [75, 85], a: false, g: 115, s: 'cararac.com' },
    { m: /micra/, y: [2013, 2016], cc: [1190, 1210], hp: [75, 85], a: true, g: 125, s: 'cararac.com' },
    { m: /micra/, y: [2017, 2020], cc: [990, 1000], hp: [70, 75], g: [107, 121], s: 'cararac.com' },
    { m: /space ?star/, y: [2013, 2015], cc: [990, 1000], g: 92, s: 'cararac.com' },
    { m: /space ?star/, y: [2013, 2015], cc: [1190, 1200], a: false, g: 104, s: 'cararac.com' },
    { m: /space ?star/, y: [2013, 2015], cc: [1190, 1200], a: true, g: 100, s: 'cararac.com' },
    { m: /space ?star/, y: [2016, 2019], cc: [990, 1000], g: [92, 96], s: 'cararac.com' },
    { m: /space ?star/, y: [2016, 2019], cc: [1190, 1200], g: [95, 100], s: 'cararac.com' },
  ];
  // Τέλη κυκλοφορίας 2026 (gocar.gr, ΑΑΔΕ Ε.2213/2020): [έως g/km, €/g]
  const T_NEDC = [[90, 0], [100, 0.90], [120, 0.98], [140, 1.20], [160, 1.85], [180, 2.45], [200, 2.78], [250, 3.05], [1e9, 3.72]];
  const T_WLTP = [[122, 0], [139, 0.64], [166, 0.70], [208, 0.85], [224, 1.87], [240, 2.20], [260, 2.50], [280, 2.70], [1e9, 2.85]];
  // Έως 31/10/2010 με κυβικά: [έως cc, έως 2000, 2001–2005, 2006–10/2010]
  const T_CC = [[300, 22, 22, 22], [785, 55, 55, 55], [1071, 120, 120, 120], [1357, 135, 135, 135], [1548, 225, 240, 255], [1738, 250, 265, 280],
    [1928, 280, 300, 320], [2357, 615, 630, 690], [3000, 820, 840, 920], [4000, 1025, 1050, 1150], [1e9, 1230, 1260, 1380]];
  const taxOf = (g, wltp) => { const t = (wltp ? T_WLTP : T_NEDC).find(([to]) => g <= to); return Math.round(g * t[1]); };
  function engineOf(c) {
    const k = mkey(c), y = c.year, f = c.fuel === 'hybrid' ? 'h' : 'p';
    return ENG.find(e => e.m.test(k) && y >= e.y[0] && y <= e.y[1] && (!e.cc || c.cc >= e.cc[0] - 60 && c.cc <= e.cc[1] + 60) && // οι πωλητές στρογγυλεύουν (1.242 → «1.300 cc»)
      (!e.hp || c.hp >= e.hp[0] - 3 && c.hp <= e.hp[1] + 3) && (e.a === undefined || !!c.auto === e.a) && (!e.f || e.f === f)) || null;
  }
  // Επιστρέφει { tax, taxNote, litres, fuelNote }
  function running(c, full) {
    const r = c.rec || {}, regM = +((String(r.reg || '').match(/^(\d{1,2})\s*\//) || [])[1]) || 6;
    const ym = c.year * 12 + regM - 1, wltp = c.year >= 2021, mild = c.fuel === 'hybrid' && !full;
    const city = full ? 1.02 : mild ? 1.13 : 1.20, cityTxt = full ? '+2%' : mild ? '+13%' : '+20%';
    const eng = engineOf(c);
    // CO₂ της αγγελίας μόνο αν είναι λογικό για αυτοκίνητο (60–300 g/km): κάποιοι πωλητές γράφουν «1 g/km»
    const okCo2 = r.co2 >= 60 && r.co2 <= 300;
    // Τα τέλη της αγγελίας μετατρέπονται σε CO₂ μόνο αν αντιστοιχούν ακριβώς στην επίσημη κλίμακα (π.χ. 166 € = 138 g/km × 1,20)
    const fromTax = (t, w) => { if (!(t > 0)) return 0; let lo = w ? 122 : 90;
      for (const [to, rate] of (w ? T_WLTP : T_NEDC)) { if (rate) { const gg = t / rate; if (gg > lo && gg <= to && Math.abs(gg - Math.round(gg)) * rate <= 0.6) return Math.round(gg); } lo = to; } return 0; };
    const taxG = !okCo2 && !eng && ym >= 2010 * 12 + 10 ? fromTax(r.taxField, wltp) : 0;
    let g = okCo2 ? [r.co2, r.co2] : taxG ? [taxG, taxG] : eng ? [].concat(eng.g, eng.g).slice(0, 2) : null;
    const gSrc = okCo2 ? 'από την αγγελία' : taxG ? 'από τα τέλη της αγγελίας (' + r.taxField + ' €)' : eng ? eng.s : '';
    const gTxt = g ? (g[0] === g[1] ? g[0] : g[0] + '–' + g[1]) + ' g/km ' + (wltp ? 'WLTP' : 'NEDC') : '';
    // τέλη
    let tax, taxNote;
    if (c.fuel === 'ev') { tax = 0; taxNote = 'ηλεκτρικό'; }
    else if (ym < 2010 * 12 + 10) {
      if (c.cc > 0) { const row = T_CC.find(([to]) => c.cc <= to); tax = row[c.year <= 2000 ? 1 : c.year <= 2005 ? 2 : 3]; taxNote = 'κυβικά, ταξινόμηση πριν 11/2010'; }
      else { tax = NaN; taxNote = 'άγνωστα κυβικά'; }
    } else if (g) {
      const lo = taxOf(g[0], wltp), hi = taxOf(g[1], wltp); tax = (lo + hi) / 2;
      taxNote = (lo === hi ? '' : lo + '–' + hi + ' € · ') + 'CO₂ ' + gTxt + ' · ' + gSrc;
    } else { tax = NaN; taxNote = 'άγνωστο CO₂ για αυτόν τον κινητήρα'; }
    // κατανάλωση πόλης = επίσημη (CO₂ ÷ 23,3) · NEDC +15% για WLTP (gocar.gr) · + πόλη/κρύες εκκινήσεις (όπως στον πίνακά σου)
    let litres, fuelNote;
    if (g) {
      const off = (g[0] + g[1]) / 2 / 23.3, w = wltp ? off : off * 1.15;
      litres = w * city;
      fuelNote = 'επίσημα ' + off.toFixed(1).replace('.', ',') + ' l ' + (wltp ? 'WLTP' : 'NEDC, +15% WLTP') + ', ' + cityTxt + ' πόλη';
    } else {
      litres = NaN; fuelNote = 'άγνωστη επίσημη κατανάλωση';
    }
    if (r.taxField >= 0 && !isNaN(tax) && Math.abs(r.taxField - tax) > 2) taxNote += ' · η αγγελία γράφει ' + r.taxField + ' €';
    return { tax, taxNote, litres, fuelNote, known: !!g };
  }

  const tipHtml = tip => tip.filter((x, i) => x || i === 2).map(x => x ?
    `<div class="r"><div class="h"><span>${x[0]}</span><span>${x[1]}</span></div>${x[2] ? `<div class="n">${x[2]}</div>` : ''}</div>` : '<hr>').join('');
  // Ετήσιο κόστος του φθηνότερου καινούργιου με ίδιο κιβώτιο (πίνακάς σου, στήλη X): Swift 1.2 17.090 € / Yaris Hybrid 21.750 €.
  // Υπολογίζεται με τις ίδιες ρυθμίσεις (χλμ/χρόνο, τιμή βενζίνης), ώστε να αλλάζει μαζί τους.
  function refCost(price, litres, batCover) {
    const J = LIFE / (AGE_W + (1 - AGE_W) * S.kmYr / KM_WEAR);
    let maint = M_BASE + M_SLOPE * LIFE / 2;
    if (batCover) maint += 2000 * Math.max(0, J - batCover) / 15 / J;
    return (price - SCRAP) / J + S.kmYr / 100 * S.petrol * litres + maint + RATE * (price + SCRAP) / 2;
  }
  function value(c) {
    c.value = NaN; c.diff = NaN; c.tip = null;
    if (!c.year || !c.price || c.fuel === 'diesel' || c.fuel === 'phev') return null; // το μοντέλο κόστους δεν καλύπτει diesel & plug-in
    const regM = +((String(c.rec?.reg || '').match(/^(\d{1,2})\s*\//) || [])[1]) || 0;
    const age = Math.max(0.1, NOW_Y - (c.year + (regM ? (regM - 1) / 12 : 0.5))); // με τον μήνα ταξινόμησης, όπως στον πίνακά σου
    const kmUnknown = isNaN(c.km), km = kmUnknown ? age * 12000 : c.km;
    const kmyr = km / age, fleet = kmyr > S.fleetKm;
    const make = mkey(c).split(' ')[0];
    const full = c.fuel === 'hybrid' && c.auto && (/toyota|lexus|mazda/.test(make) && c.cc >= 1400 || /honda/.test(make));
    const run = running(c, full);
    // Αν ο κινητήρας δεν είναι στον πίνακα: εκτίμηση από κυβικά (φαίνεται ως εκτίμηση στο παράθυρο)
    const estL = full ? (c.cc >= 1700 ? 4.6 : 3.9) : c.fuel === 'hybrid' ? (c.auto ? 5.9 : 5.2) :
      (c.cc <= 1050 ? 5.9 : c.cc <= 1300 ? 6.3 : c.cc <= 1600 ? 6.8 : 7.5) + (c.auto ? 0.3 : 0);
    const litres = isNaN(run.litres) ? estL : run.litres;
    const fuel = c.fuel === 'ev' ? S.kmYr * 0.15 * 1.15 * KWH : S.kmYr / 100 * S.petrol * litres;
    let tax = run.tax, taxNote = run.taxNote;
    if (isNaN(tax)) { // CO₂ από την εκτιμώμενη κατανάλωση (επίσημη ≈ πόλης ÷ 1,38)
      const g = Math.round(estL / 1.38 * 23.3); tax = taxOf(g, c.year >= 2021); taxNote = 'εκτίμηση: άγνωστος κινητήρας (~' + g + ' g/km)';
    }
    const fuelNote = isNaN(run.litres) ? 'εκτίμηση από κυβικά: άγνωστος κινητήρας' : run.fuelNote;
    // Εγγύηση στην Ελλάδα (χρόνια από 1η ταξινόμηση / χλμ): Toyota Relax 11/200.000 & Suzuki Care+ 10/200.000 με σέρβις στο δίκτυο,
    // Kia 7/150.000, Hyundai 5/απεριόριστα, Mazda 6/150.000 για ταξινομήσεις από 9/2022 (πριν 3/100.000),
    // Honda & Mitsubishi 5/100.000, Nissan 5/100.000 από 4/2026 (πριν 3/100.000).
    const ym = c.year * 12 + ((String(c.rec?.reg || '').match(/^(\d{1,2})\s*\//) || [])[1] - 1 || 0);
    const W = { kia: [7, 150000], hyundai: [5, 1e9], toyota: [11, 200000], lexus: [11, 200000], suzuki: [10, 200000],
      mazda: ym >= 2022 * 12 + 8 ? [6, 150000] : [3, 100000], honda: [5, 100000], mitsubishi: [5, 100000],
      nissan: ym >= 2026 * 12 + 3 ? [5, 100000] : [3, 100000] }[make] || [0, 0];
    const warranty = age <= W[0] && km <= W[1];
    const R0 = c.rec || {};
    // Ρίσκο όπως στον πίνακά σου: εισαγωγή/στόλος = υψηλό, εγγύηση, 1 κάτοχος + βιβλίο σέρβις = καλό (δηλώσεις του πωλητή)
    const riskKey = fleet ? 'fleet' : R0.imported ? 'import' : warranty ? 'warranty' : R0.owners === 1 && R0.serviceBook ? 'good' : 'unknown';
    const risk = { fleet: RISK.fleet, import: RISK.fleet, warranty: RISK.warranty, good: RISK.good, unknown: RISK.unknown }[riskKey];
    const riskTxt = { fleet: 'υψηλό (πολλά χλμ/χρόνο)', import: 'υψηλό (εισαγωγή)', warranty: 'μάλλον σε εγγύηση', good: 'καλό (1 κάτοχος, βιβλίο σέρβις)', unknown: 'άγνωστο ιστορικό' }[riskKey];
    // Ο τύπος αλλάζει μόνο μαζί με τον πίνακα «Σύγκριση αυτοκινήτων». Το turbo το λέμε, δεν το βάζουμε στο ποσό.
    const extra = isTurbo(c) ? ' · το turbo δεν μετράει εδώ' : isRobotic(c) ? ' · το ρομποτικό δεν μετράει εδώ' : '';
    const wLeft = warranty ? Math.min(W[0] - age, (W[1] - km) / S.kmYr) : 0;
    const wear = AGE_W * age + (1 - AGE_W) * km / KM_WEAR;
    const J = Math.max(1, (LIFE - wear) / (AGE_W + (1 - AGE_W) * S.kmYr / KM_WEAR));
    let maint = M_BASE + M_SLOPE * (wear + Math.max(0, LIFE - wear) / 2);
    if (c.fuel === 'ev') maint = maint * 0.6 + 3500 / J;
    const batCover = /toyota|lexus/.test(make) ? 11 : W[0]; // Toyota Relax: μπαταρία έως 11 χρόνια· αλλιώς η εγγύηση της μάρκας
    if (full) maint += 2000 * Math.max(0, J - Math.max(0, batCover - age)) / 15 / J;
    const ref = c.auto ? refCost(21750, 3.9, 11) : refCost(17090, 5.0, 0);
    const v = Math.max(SCRAP, (ref + SCRAP / J - RATE * SCRAP / 2 - fuel - tax - maint - risk / J) / (1 / J + RATE / 2));
    const np = (NEW.find(([re]) => re.test(mkey(c))) || [])[1];
    const key = mkey(c);
    // Τιμή άλλης χρονιάς δείχνουμε μόνο αν απέχει έως 1 χρόνο· αλλιώς η σύγκριση δεν λέει τίποτα.
    const gen0 = newPriceFor(key, c.year, full, c), gen = gen0 && Math.abs(gen0.year - c.year) <= 1 ? gen0 : null;
    const yr = n => (Math.round(n / 10) * 10).toLocaleString('el-GR') + ' €/χρόνο';
    const spare = ref - fuel - tax - maint - risk / J, one = x => x.toFixed(1).replace('.', ',');
    c.value = v; c.diff = c.price - v;
    c.tip = [['Αξία για σένα', '<b>' + eur(v) + '</b>'], ['Ζητάει', eur(c.price)], null,
      ['Κόστος καινούργιου', yr(ref), 'το μέτρο σύγκρισης: ' + (c.auto ? 'Yaris Hybrid' : 'Swift 1.2') + ', αγορά και έξοδα μαζί'],
      ['− Καύσιμο', yr(fuel), c.fuel === 'ev' ? 'εκτίμηση ρεύματος' : one(litres) + ' l/100 · ' + fuelNote],
      ['− Τέλη', Math.round(tax) + ' €/χρόνο', taxNote],
      ['− Συντήρηση', yr(maint), 'υπόθεση του πίνακά σου: 200 € + 30 € ανά χρόνο φθοράς' + (full ? ' + μπαταρία' : '')],
      ['− Ρίσκο', yr(risk / J), riskTxt + ' · ' + eur(risk) + ' σε όλη τη ζωή του' + extra],
      ['Μένουν για αγορά', yr(spare), 'για ' + J.toFixed(0) + ' χρόνια που του μένουν, μείον 3% κόστος χρήματος = η αξία'],
      ['Εγγύηση', warranty ? 'μάλλον, ' + (wLeft >= 1 ? 'άλλα ' + one(wLeft) + ' χρόνια' : 'λιγότερο από χρόνο') : 'όχι/άγνωστη', W[0] ? 'όροι μάρκας: ' + W[0] + ' χρόνια' + (W[1] < 1e9 ? ' / ' + (W[1] / 1000) + '.000 χλμ' : '') : ''],
      ['Οδηγήθηκε', kmUnknown ? 'άγνωστα χλμ' : one(kmyr / 1000) + 'χ. χλμ/χρόνο', kmUnknown ? 'η αγγελία δεν γράφει χλμ: υπολογίζω 12.000/χρόνο' : ''],
      np ? ['Καινούργιο σήμερα', eur(np), 'βασική έκδοση'] : null,
      gen ? ['Καινούργιο το ' + c.year, (gen.exact ? '' : '≈') + eur(gen.price) + (full ? ' (υβριδ.)' : '') + (gen.exact ? '' : ' (τιμή ' + gen.year + ')') + ' · ζητάει ' + Math.round(c.price / gen.price * 100) + '%', gen.note || 'τιμή καταλόγου βασικής έκδοσης'] : null,
      c.created ? ['Στην αγορά', days(c.created) + ' ημέρες'] : null];
    if (fleet) return 'fleet';
    if (c.fuel !== 'ev' && c.price < v * S.suspiciousPct / 100) return 'suspicious';
    return null;
  }

  // ---------------- Σελίδα ----------------
  const cars = new Map();
  let list = null, bar = null, loading = false;

  // Κείμενο & χρώμα του σήματος, ίδιο σε λίστα και αγγελία
  function badge(c, out) {
    const d = Math.round(c.diff / 100) * 100;
    if (out) return ['ax-out', '✕ ' + RULES[out]];
    if (isNaN(d)) return ['ax-bad', (c.fuel === 'diesel' || c.fuel === 'phev' ? RULES[c.fuel] + ' · ' : '') + 'χωρίς υπολογισμό αξίας'];
    if (d <= -300) return ['ax-good', 'Ευκαιρία · −' + eur(-d)];
    if (d <= S.okBand) return ['ax-ok', 'Σωστή τιμή'];
    return ['ax-bad', '+' + eur(d)];
  }
  const worth = (c, out) => { const d = Math.round(c.diff / 100) * 100; return out ? `Εκτός κριτηρίων: ${RULES[out]}` : isNaN(d) ? 'Χωρίς υπολογισμό αξίας' : `Αξία για μένα ≈ ${eur(c.value)} (διαφορά ${d > 0 ? '+' : ''}${d.toLocaleString('el-GR')} €)`; };

  function paint(e) {
    const { li, c } = e;
    li.querySelectorAll('.ax-chip,.ax-x,.ax-new,.ax-drop-p').forEach(x => x.remove());
    li.classList.remove('ax-hidden', 'ax-dim', 'ax-best');
    const r = rule(c), v = value(c);
    e.out = r || v;
    record(e);
    if (e.out && S.hide[e.out]) { li.classList.add('ax-hidden'); return; }
    const s = document.createElement('span'), [cls, txt] = badge(c, e.out);
    if (e.out) li.classList.add('ax-dim');
    s.className = 'ax-chip ' + cls; s.textContent = txt;
    if (c.tip) s._tip = tipHtml(c.tip);
    const priceEl = [...li.querySelectorAll('*')].filter(x => !x.closest('.ax-chip,.axia-chip') && /^[\d.]+\s*€$/.test(x.textContent.trim())).pop();
    (priceEl || li.querySelector('a')).after(s);
    const x = document.createElement('button');
    x.className = 'ax-x';
    x.textContent = e.out === 'manual' ? '↺ Επαναφορά' : '✕ Δεν με ενδιαφέρει';
    x.title = e.out === 'manual' ? 'Να ξαναεμφανίζεται' : 'Κρύψε αυτή την αγγελία για πάντα';
    x.onclick = ev => { ev.preventDefault(); ev.stopPropagation();
      if (BAN[c.id]) delete BAN[c.id]; else BAN[c.id] = 1; saveBan(); paint(e); arrange(); };
    s.after(x);
    const h = HIST[c.id];
    if (h && h.prev && h.prev > c.price) { const b = document.createElement('span'); b.className = 'ax-drop-p'; b.textContent = '↓ ' + eur(h.prev - c.price); b.title = 'Έπεσε η τιμή από ' + h.prev.toLocaleString('el-GR') + ' €'; s.after(b); }
    if (e.isNew) { const b = document.createElement('span'); b.className = 'ax-new'; b.textContent = 'ΝΕΑ'; b.title = 'Δεν την είχες ξαναδεί'; s.after(b); }
  }

  function arrange() {
    const vis = [...cars.values()].filter(e => e.li.parentElement === list);
    if (S.sort) {
      const key = e => e.out ? 1e9 : isNaN(e.c.diff) ? 5e8 : e.c.diff;
      vis.sort((a, b) => key(a) - key(b)).forEach(e => list.appendChild(e.li));
      const mine = new Set(vis.map(e => e.li));
      [...list.children].filter(li => !mine.has(li)).forEach(li => list.appendChild(li));
      const first = vis.find(e => !e.out && e.c.diff <= -300);
      if (first) first.li.classList.add('ax-best');
    }
    // στατιστικά
    let mine = 0, good = 0; const hid = {};
    cars.forEach(e => {
      if (e.out && S.hide[e.out]) hid[e.out] = (hid[e.out] || 0) + 1;
      else if (!e.out) { mine++; if (e.c.diff <= -300) good++; }
    });
    const nh = Object.values(hid).reduce((a, b) => a + b, 0);
    bar.querySelector('#ax-mine').innerHTML = `<b>${mine}</b> για σένα`;
    bar.querySelector('#ax-good').innerHTML = `<b>${good}</b> ${good === 1 ? 'ευκαιρία' : 'ευκαιρίες'}`;
    bar.querySelector('#ax-good').style.display = good ? '' : 'none';
    bar.querySelector('#ax-hidbtn').textContent = `${nh} κρυμμένες ▾`;
    // tags κρυμμένων: όλες οι κατηγορίες που εμφανίζονται στη σελίδα
    const all = {}; cars.forEach(e => new Set([e.out, ...(e.c.soft || [])]).forEach(k => { if (k) all[k] = (all[k] || 0) + 1; }));
    bar.querySelector('#ax-tags').innerHTML = Object.keys(all).length ? Object.entries(all).sort((a, b) => b[1] - a[1]).map(([k, n]) =>
      `<button class="ax-tag ${S.hide[k] ? 'hid' : ''}" data-k="${k}">${S.hide[k] ? '🙈' : '👁'} ${RULES[k]} <small>${n}</small></button>`).join('') : 'Δεν κρύφτηκε τίποτα.';
    bar.querySelectorAll('.ax-tag').forEach(b => b.onclick = () => { S.hide[b.dataset.k] = !S.hide[b.dataset.k]; save(); refresh(); });
  }

  function refresh() { cars.forEach(paint); arrange(); }

  // Μπάρα προόδου: τι γίνεται, πόσα από πόσα, πόσο ακόμα. state: '' δουλεύει · wait παύση · done τέλος · stop σταμάτησε
  let progT = 0;
  function progress(title, done = 0, total = 0, note = '', state = '') {
    const el = bar && bar.querySelector('.ax-prog'); if (!el) return;
    clearTimeout(progT);
    if (!title) { el.hidden = true; return; }
    const pct = state === 'done' ? 100 : total ? Math.min(100, Math.round(done / total * 100)) : 0;
    el.hidden = false; el.className = 'ax-prog ' + state; el.setAttribute('aria-valuenow', pct); el.setAttribute('aria-label', title);
    el.querySelector('b').textContent = title;
    el.querySelector('span').textContent = [total && state !== 'done' ? `${done} από ${total}` : '', note].filter(Boolean).join(' · ');
    el.querySelector('.ax-pb i').style.width = Math.max(2, pct) + '%';
    if (state === 'done') progT = setTimeout(() => { el.hidden = true; }, 3000);
  }
  const PAUSE = 'Μικρή παύση, το car.gr θέλει να πάμε πιο αργά', RESUME = 'συνεχίζει μόνο του';
  const left = sec => sec < 50 ? 'λιγότερο από 1 λεπτό ακόμα' : `περίπου ${Math.max(1, Math.round(sec / 60))} ${Math.round(sec / 60) <= 1 ? 'λεπτό' : 'λεπτά'} ακόμα`;

  function buildBar() {
    bar = document.createElement('div');
    bar.id = 'ax-bar';
    bar.innerHTML = `
      <div class="ax-row">
        <span class="ax-logo">✦ Αξία <small class="ax-ver" >έκδοση ${VERSION}</small></span>
        <span class="ax-stat good" id="ax-good"></span>
        <span class="ax-stat" id="ax-mine"></span>
        <button class="ax-btn" id="ax-hidbtn"></button>
        <span class="ax-sp"></span>
        <label class="ax-sw" title="Φέρνει τις αγγελίες όλων των σελίδων σε αυτή τη λίστα"><input type="checkbox" id="ax-all"><i></i>Όλες οι σελίδες</label>
        <label class="ax-sw"><input type="checkbox" id="ax-sort"><i></i>Καλύτερες πρώτα</label>
        <button class="ax-btn" id="ax-histbtn" title="Όλες οι αγγελίες που έχουν αναλυθεί">📒 Ιστορικό</button>
        <button class="ax-btn" id="ax-gear" title="Ρυθμίσεις">⚙</button>
      </div>
      <div class="ax-prog" hidden role="progressbar" aria-valuemin="0" aria-valuemax="100"><div class="ax-pt"><b></b><span></span></div><div class="ax-pb"><i></i></div></div>
      <div class="ax-drop" id="ax-hid"><div class="ax-hint">Πάτα μια κατηγορία για να τη δεις ή να την κρύψεις. Περιοχή, καύσιμο, 4x4 κ.λπ. τα ορίζουν τα φίλτρα του car.gr.</div><div id="ax-tags"></div></div>
      <div class="ax-drop" id="ax-set">
        <div class="ax-grid">
          <label>Χλμ/χρόνο που κάνω <input type="number" data-n="kmYr" step="500"></label>
          <label>Βενζίνη €/λίτρο <input type="number" data-n="petrol" step="0.01"></label>
          <label>«Στόλος» πάνω από χλμ/χρόνο <input type="number" data-n="fleetKm" step="1000"></label>
          <label>«Ύποπτη» κάτω από % αξίας <input type="number" data-n="suspiciousPct" step="5"></label>
          <label>«Σωστή τιμή» έως +€ <input type="number" data-n="okBand" step="100"></label>

          <label>«Άλλη περιοχή» εκτός Τ.Κ. από <input type="number" data-n="pcFrom" step="100"></label>
          <label>Τ.Κ. έως <input type="number" data-n="pcTo" step="100"></label>
          <label>«Όλες οι σελίδες»: έως αγγελίες <input type="number" data-n="maxAds" step="50"></label>
        </div>
        <div style="margin-top:10px"><span class="ax-link" id="ax-reset">Επαναφορά</span></div>
      </div>`;
    list.parentElement.insertBefore(bar, list);
    if (newer === null) { newer = ''; checkVersion(); } else showNewer();
    const $ = q => bar.querySelector(q);
    $('#ax-all').checked = S.all; $('#ax-sort').checked = S.sort;
    bar.querySelectorAll('[data-n]').forEach(i => { i.value = S[i.dataset.n]; i.onchange = () => { const v = parseFloat(i.value); if (!isNaN(v)) { S[i.dataset.n] = v; save(); refresh(); } }; });
    const toggle = (btn, panel, other) => { $(btn).onclick = () => { $(other).classList.remove('open'); $(panel).classList.toggle('open'); }; };
    toggle('#ax-hidbtn', '#ax-hid', '#ax-set'); toggle('#ax-gear', '#ax-set', '#ax-hid');
    $('#ax-histbtn').onclick = toggleHist;
    $('#ax-sort').onchange = e => { S.sort = e.target.checked; save(); refresh(); };
    $('#ax-all').onchange = e => { S.all = e.target.checked; save(); if (S.all) loadAll(); else progress(); };
    $('#ax-reset').onclick = () => { S = structuredClone(DEFAULTS); save(); bar.remove(); bar = null; buildBar(); refresh(); };
  }

  // Καρουζέλ: δικό μας σε ΚΑΘΕ κάρτα, ώστε να μην εξαρτάται από τα κουμπιά του car.gr (που στις αγγελίες άλλων σελίδων δεν δουλεύουν).
  // Οι φωτογραφίες έχουν διεύθυνση «…_0_x.jpg», «…_1_x.jpg»… Αν δεν ξέρουμε πόσες είναι, η πρώτη που λείπει μας λέει το τέλος.
  const PIC = /_(\d+)_(\w+)\.(jpe?g|webp|avif)/i;
  const picUrl = im => [im.currentSrc, im.src, im.dataset.src, (im.srcset || im.dataset.srcset || '').split(/[\s,]/)[0]].find(u => u && PIC.test(u));
  function gallery(li) {
    if (li.querySelector('.ax-gal')) return;
    const link = li.querySelector('a[href*="/classifieds/cars/view/"]'); if (!link) return;
    // Η φωτογραφία μπορεί να μην έχει φορτώσει ακόμα (το car.gr τις φορτώνει σταδιακά), γι' αυτό η διεύθυνση διαβάζεται στο κλικ.
    const area = x => { const q = x.getBoundingClientRect(); return q.width * q.height; };
    const find = root => { const im = [...root.querySelectorAll('img')].filter(x => !x.closest('.ax-gal')); return im.find(picUrl) || im.sort((a, b) => area(b) - area(a))[0]; };
    const img = find(li); if (!img) return;
    let box = img.parentElement; // το πλαίσιο της φωτογραφίας = ο μεγαλύτερος πρόγονος χωρίς τίτλο/τιμή
    while (box.parentElement && box.parentElement !== li && !box.parentElement.querySelector('h3') && !/€/.test(box.parentElement.textContent)) box = box.parentElement;
    if (box.querySelector('h3') || area(box) && box.getBoundingClientRect().width < 100) return;
    const counter = [...box.querySelectorAll('*')].filter(x => /^\s*\d+\s*\/\s*\d+\s*$/.test(x.textContent)).pop();
    const known = counter ? parseInt(counter.textContent.split('/')[1]) : 0; // πόσες λέει το car.gr
    let n = known > 1 ? known : 0, cur = 0, home = 0, list = null, spare = 0, busy = false;
    // Κρύβουμε ΜΟΝΟ το κουτάκι του μετρητή: ποτέ κάτι που περιέχει φωτογραφία ή κουμπί.
    if (counter && !counter.querySelector('img,picture,button')) { let q = counter;
      while (q.parentElement !== box && q.parentElement.textContent.trim() === q.textContent.trim() && !q.parentElement.querySelector('img,picture,button')) q = q.parentElement;
      q.style.setProperty('visibility', 'hidden', 'important'); }
    if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
    const g = document.createElement('div'); g.className = 'ax-gal';
    g.innerHTML = '<img alt="" hidden><button class="ax-gp" title="Προηγούμενη">‹</button><button class="ax-gn" title="Επόμενη">›</button><span class="ax-gc"></span>';
    const [pic, prev, next, count] = g.children;
    const native = () => { // κρύβουμε τα βελάκια του car.gr, κρατάμε «P» και σύγκριση από πάνω
      const B = box.getBoundingClientRect();
      box.querySelectorAll('button').forEach(b => {
        if (g.contains(b)) return;
        const q0 = b.getBoundingClientRect(), mid = B.height && q0.height && Math.abs(q0.top + q0.height / 2 - B.top - B.height / 2) < B.height * 0.15;
        if (!b.hasAttribute('data-saved') && (mid || /\babsolute\b/.test(b.className) && /\brounded-[lr](\s|-(?!g)|$)/.test(b.className))) b.style.setProperty('display', 'none', 'important');
        else { let q = b; while (q !== box && getComputedStyle(q).position === 'static') q = q.parentElement; if (q !== box) q.style.zIndex = 7; }
      });
    };
    const draw = () => {
      prev.hidden = next.hidden = n === 1;
      count.textContent = n ? `${cur + 1} / ${n}` : `${cur + 1}`; count.hidden = !n;
    };
    const load = u => new Promise(ok => { const t = new Image(); t.onload = () => ok(t.naturalWidth > 1 ? t.naturalWidth + 'x' + t.naturalHeight : ''); t.onerror = () => ok(''); t.src = u; });
    const id = idOf(link);
    // Το car.gr δίνει ένα «κενό» αυτοκινητάκι για φωτογραφία που δεν υπάρχει· το αναγνωρίζουμε ζητώντας μία που σίγουρα δεν υπάρχει.
    let blank;
    const there = async u => { const d = await load(u); if (!d) return false;
      if (blank === undefined) blank = await load(u.replace(stem(u), id + '_9999')); return d !== blank; };
    // Η πραγματική λίστα: 1) δεδομένα της λίστας 2) σελίδα της αγγελίας (μία φορά, στο πρώτο κλικ) 3) αρίθμηση στη διεύθυνση
    const getList = async () => {
      const im = find(box), srcs = im ? [im.currentSrc, im.src, im.dataset.src].filter(u => /^http/.test(u || '')) : [];
      const cover = srcs.find(u => u.includes(id)) || srcs.find(u => PIC.test(u)) || srcs[0] || '';
      const dir = cover.slice(0, cover.lastIndexOf('/') + 1), abs = u => /^https?:/.test(u) ? u : /^\/\//.test(u) ? location.protocol + u : dir + u.split('/').pop();
      const mine = () => (PHOTOS[id] || []).flat().map(abs);
      let want = known, L = pickPhotos(mine(), want, cover);
      if (L.length < 2 || want > 1 && L.length !== want) {
        const res = await fetch('/' + id, { credentials: 'include' }).catch(() => null);
        if (res && res.ok) {
          const html = await res.text();
          nuxtDates(new DOMParser().parseFromString(html, 'text/html').getElementById('__NUXT_DATA__')?.textContent || '[]');
          if (!(want > 1)) want = +(html.replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, '').match(/>\s*1\s*\/\s*(\d+)\s*</) || [])[1] || 0;
          const page = [...html.replace(/\\u002F|\\\//gi, '/').matchAll(/https?:\/\/[\w.-]*car\.gr\/[^\s"'<>\\)]+?\.(?:jpe?g|webp|avif)/gi)].map(m => m[0]).filter(u => u.includes(id));
          const a = pickPhotos(mine(), want, cover), b = pickPhotos(page, want, cover);
          L = a.length > 1 && (a.length === want || b.length !== want) ? a : b;
        }
      }
      if (L.length > 1) { home = Math.max(0, cover ? L.findIndex(u => stem(u) === stem(cover)) : 0); cur = home; return L; }
      if (PIC.test(cover) && known > 1) { home = cur = 0; spare = known; const c0 = +cover.match(PIC)[1];
        return [cover, ...Array.from({ length: known }, (_, k) => k).filter(k => k !== c0).slice(0, known - 1).map(k => cover.replace(PIC, `_${k}_$2.$3`))]; }
      return [cover];
    };
    const go = async step => {
      if (busy) return; busy = true;
      try {
        if (!list) { list = await getList(); n = list.length; }
        for (let t = 0; t < 14 && n > 1; t++) {
          const k = (cur + step + n) % n;
          if (k === home || await there(list[k])) { cur = k; break; }
          // Δεν υπάρχει (σβησμένη): σε αρίθμηση δοκιμάζουμε την επόμενη, αλλιώς τη βγάζουμε.
          if (spare && spare < known + 12) { list.push(list[k].replace(PIC, `_${spare++}_$2.$3`)); }
          list.splice(k, 1); n = list.length; if (k < cur) cur--; if (k < home) home--;
        }
        // Στην αρχική φωτογραφία δείχνουμε την ίδια την εικόνα του car.gr.
        if (cur === home) pic.hidden = true; else { pic.src = list[cur]; pic.hidden = false; }
      } finally { draw(); busy = false; }
    };
    [[prev, -1], [next, 1]].forEach(([b, d]) => b.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); go(d); }));
    box.appendChild(g); native(); draw();
    li.addEventListener('mouseenter', () => setTimeout(native, 60));
  }
  const galleries = () => cars.forEach(e => { if (e.li.isConnected && e.li.offsetParent) gallery(e.li); });
  document.addEventListener('mouseover', ev => { const li = ev.target.closest && ev.target.closest('li[data-ax3]'); if (li) gallery(li); });

  // Στις αγγελίες που φέρνουμε από άλλες σελίδες ξανασυνδέουμε το «P» (αποθήκευση) και τη σύγκριση.
  function wire(node) {
    const cid = idOf(node.querySelector('a[href*="/classifieds/cars/view/"]'));
    node.querySelectorAll('button').forEach(b => {
      if (b.hasAttribute('data-saved')) {
        favs().then(f => { b.dataset.saved = f.has(cid) ? 'true' : 'false'; });
        b.addEventListener('click', async ev => {
          ev.preventDefault(); ev.stopPropagation();
          const on = b.dataset.saved !== 'true';
          const r = await api('/api/classifieds/favorites/', on ? 'PUT' : 'DELETE', { classified: +cid });
          if (r.ok) { b.dataset.saved = on ? 'true' : 'false'; (await favs())[on ? 'add' : 'delete'](cid); }
        }, true);
        return;
      }
      if (/\babsolute\b/.test(b.className) && /\brounded-[lr](\s|-(?!g)|$)/.test(b.className)) return; // βελάκι φωτογραφιών: το αναλαμβάνει το gallery
      b.addEventListener('click', async ev => {
        ev.preventDefault(); ev.stopPropagation();
        const on = !b.classList.contains('ax-cmp-on');
        const r = await api(`/api/classifieds/compare/${cid}/storage/`, on ? 'PUT' : 'DELETE');
        if (r.ok) b.classList.toggle('ax-cmp-on', on);
      }, true);
    });
  }

  // Αν στο GitHub υπάρχει νεότερη έκδοση από αυτή που τρέχει, το λέει δίπλα στον αριθμό.
  let newer = null;
  const showNewer = () => { const el = bar && bar.querySelector('.ax-ver'); if (el && newer) el.innerHTML = `έκδοση ${VERSION} <a href="${SRC}" target="_blank" title="Τρέχεις την ${VERSION}">υπάρχει νεότερη, η ${newer}</a>`; };
  async function checkVersion() {
    try {
      const v = ((await (await fetch(SRC, { cache: 'no-store', credentials: 'omit' })).text()).match(/@version\s+(\d+)\.(\d+)/) || []).slice(1).map(Number), my = VERSION.split('.').map(Number);
      if (v.length === 2 && (v[0] > my[0] || v[0] === my[0] && v[1] > my[1])) { newer = v.join('.'); showNewer(); }
    } catch {}
  }

  async function loadAll() {
    if (loading) return;
    loading = true; halted = false;
    const total = Math.min(S.maxAds, num((document.body.innerText.match(/\(([\d.]+) αγγελίες\)/) || [])[1]) || 600);
    const base = new URL(location.href);
    base.searchParams.delete('from-saved-search');
    const cur = parseInt(base.searchParams.get('pg') || '1');
    const pages = Math.ceil(total / 27);
    const T = 'Φέρνω τις αγγελίες από όλες τις σελίδες', got = () => Math.min(cars.size, total);
    let stop = '', t0 = Date.now(), did = 0;
    for (let pg = 1; pg <= pages && S.all && cars.size < total; pg++) {
      if (pg === cur) continue;
      const todo = pages - pg + 1 - (cur > pg ? 1 : 0);
      progress(T, got(), total, left(todo * (did ? (Date.now() - t0) / did / 1000 : 4)));
      base.searchParams.set('pg', pg);
      let res = await fetch(base.href).catch(() => ({ ok: false, status: 0 }));
      for (let t = 0; t < 3 && (res.status === 429 || res.status >= 500); t++) { // το car.gr ζήτησε παύση
        progress(PAUSE, got(), total, RESUME, 'wait');
        for (let w = 60; w > 0 && S.all; w -= 5) await sleep(5000);
        if (!S.all) break;
        res = await fetch(base.href).catch(() => ({ ok: false, status: 0 }));
      }
      if (!S.all) break;
      if (!res.ok) { stop = 'Σταμάτησε, το car.gr δεν απαντά'; break; }
      const html = await res.text();
      if (/cf-challenge|Just a moment/i.test(html)) { stop = 'Σταμάτησε, το car.gr ζητά έλεγχο ασφαλείας'; break; }
      const doc = new DOMParser().parseFromString(html, 'text/html');
      Object.assign(DATES, nuxtDates(doc.getElementById('__NUXT_DATA__')?.textContent || '[]'));
      const found = cardsIn(doc);
      if (!found.length) break;
      for (const { li } of found) {
        const node = document.importNode(li, true);
        const a = node.querySelector('a[href*="/classifieds/cars/view/"]');
        const id = idOf(a);
        if (cars.has(id) || cars.size >= total) continue;
        node.querySelectorAll('img[data-src]').forEach(i => { i.src = i.dataset.src; });
        wire(node);
        node.dataset.ax3 = '1';
        node.classList.add('ax-in');
        const e = { li: node, c: { ...read(node, a), id, mod: DATES[id]?.[0], created: DATES[id]?.[1] } };
        cars.set(id, e); paint(e); fillDate(e);
        anchored(() => list.appendChild(node)); gallery(node);
      }
      anchored(arrange); did++;
      await sleep(DELAY);
    }
    loading = false;
    if (!S.all) progress();
    else if (stop) { halted = true; progress(stop, got(), total, 'ανανέωσε τη σελίδα για να ξαναδοκιμάσει', 'stop'); return; }
    else { progress('Έτοιμο', 1, 1, `${cars.size} αγγελίες σε μία λίστα`, 'done'); await sleep(2000); }
    driveCheck();
  }

  // Ημερομηνία «Ανανεώθηκε»: το car.gr αφήνει γκρι placeholder· τη γράφουμε από τα δεδομένα της σελίδας.
  const ago = d => { // ίδια διατύπωση με το car.gr: «8 λεπτά πριν», «3 ώρες πριν», «2 ημέρες πριν»
    const m = Math.max(0, Math.round((Date.now() - new Date(d.replace(' ', 'T')).getTime()) / 6e4)), h = Math.round(m / 60), dd = Math.round(m / 1440);
    return m < 60 ? m + ' λεπτά πριν' : m < 1440 ? h + (h === 1 ? ' ώρα πριν' : ' ώρες πριν') : dd + (dd === 1 ? ' ημέρα πριν' : ' ημέρες πριν'); };
  function fillDate(e) {
    const { li, c } = e; if (!c.mod) return;
    const ph = [...li.querySelectorAll('.animate-pulse')].find(x => /Ανανεώθηκε/.test(x.parentElement?.textContent || ''));
    if (ph) { const sp = document.createElement('span'); sp.className = 'ax-date'; sp.textContent = ago(c.mod); sp.title = c.mod; ph.replaceWith(sp); }
  }
  let datesFor = '';
  async function pageDates() {
    if (datesFor === location.href) return; datesFor = location.href;
    try {
      const html = await fetch(location.href, { credentials: 'include' }).then(r => r.text());
      Object.assign(DATES, nuxtDates(new DOMParser().parseFromString(html, 'text/html').getElementById('__NUXT_DATA__')?.textContent || '[]'));
      let ch = false;
      cars.forEach(e => {
        const d = DATES[e.c.id]; if (d && !e.c.mod) { e.c.mod = d[0]; e.c.created = d[1]; fillDate(e); record(e); }
        const r = REC[e.c.id]; if (r && !e.c.rec) { withRec(e.c, r); e.c.sub = r.variant; paint(e); ch = true; }
      });
      if (ch) anchored(arrange);
      driveCheck();
    } catch {}
  }
  // Κίνηση (4x4), CO₂, τέλη, κάτοχοι, βιβλίο σέρβις και εισαγωγή υπάρχουν μόνο στη σελίδα της αγγελίας.
  // Για όσες αγγελίες περνούν τα κριτήρια τα φέρνουμε από εκεί, μία τη φορά, ώστε λίστα και αγγελία να λένε το ίδιο.
  const DETAIL = ['drive', 'co2', 'taxField', 'owners', 'serviceBook', 'imported', 'greek', 'pc', 'city'];
  let driveBusy = false, halted = false; // halted: το car.gr σταμάτησε να απαντά, δεν συνεχίζουμε μέχρι ανανέωση
  // Μόνο για τις αγγελίες που βλέπεις (και λίγο πιο κάτω), μία κάθε 4'', ώστε να μη μας κόβει το car.gr (429).
  // Αποθήκευση στον browser: τα στοιχεία κάθε αγγελίας ξαναζητιούνται ΜΟΝΟ αν η αγγελία έχει αλλάξει (πεδίο «modified» του car.gr).
  const DKEY = 'axia-det';
  let DC = (() => { try { return JSON.parse(localStorage.getItem(DKEY) || '{}'); } catch { return {}; } })();
  const dcSave = () => { const k = Object.keys(DC); if (k.length > 3000) k.slice(0, k.length - 3000).forEach(x => delete DC[x]); try { localStorage.setItem(DKEY, JSON.stringify(DC)); } catch {} };
  function fromCache(e) {
    const hit = DC[e.c.id], mod = e.c.mod || DATES[e.c.id]?.[0];
    if (!hit || !mod || hit.m !== mod) return false;
    REC[e.c.id] = { ...e.c.rec, ...hit.d }; e.c.rec = REC[e.c.id]; if (hit.d.pc > 0) e.c.pc = hit.d.pc; return true;
  }
  let coolUntil = 0;
  const near = li => { const r = li.getBoundingClientRect(); return r.height > 0 && r.bottom > -300 && r.top < innerHeight + 900; };
  async function driveCheck() {
    if (driveBusy || halted) return; driveBusy = true;
    let done = 0, shown = false; const D = 'Συμπληρώνω CO₂, κατόχους και κίνηση για όσες βλέπεις';
    const say = (...a) => { if (a[0] || shown) progress(...a); shown = !!a[0]; };
    try {
      for (;;) {
        if (loading || halted) break; // όχι ταυτόχρονα με το «Όλες οι σελίδες»
        if (pane.classList.contains('open')) { say(); await sleep(1500); continue; } // το πάνελ φορτώνει ήδη σελίδα
        let hits = 0;
        for (const e of cars.values()) if (e.c.rec && !('drive' in e.c.rec) && fromCache(e)) { paint(e); hits++; }
        if (hits) anchored(arrange);
        const todo = [...cars.values()].filter(e => !e.out && e.c.rec && !('drive' in e.c.rec) && !e.driveTried && e.li.isConnected && near(e.li));
        const e = todo[0];
        if (!e) { if (done) { say('Έτοιμο', 1, 1, 'συμπληρώθηκαν τα στοιχεία', 'done'); shown = false; } break; }
        const total = done + todo.length, wait = coolUntil - Date.now();
        if (wait > 0) { say(PAUSE, done, total, RESUME, 'wait'); await sleep(Math.min(wait, 5000)); continue; }
        say(D, done, total, left(todo.length * 5));
        try {
          const res = await fetch('/' + e.c.id, { credentials: 'include' });
          if (res.status === 429 || res.status >= 500) { coolUntil = Date.now() + 90000; continue; }
          e.driveTried = true; done++;
          const html = await res.text();
          if (/cf-challenge|Just a moment/i.test(html)) { coolUntil = Date.now() + 300000; continue; }
          const old = e.c.rec;
          nuxtDates(new DOMParser().parseFromString(html, 'text/html').getElementById('__NUXT_DATA__')?.textContent || '[]');
          const v = REC[e.c.id];
          if (v && v !== old) {
            const add = {}; DETAIL.forEach(k => { if (v[k] !== undefined && !(k === 'pc' && !(v[k] > 0))) add[k] = v[k]; });
            if (!('drive' in add)) add.drive = '';
            REC[e.c.id] = { ...old, ...add }; e.c.rec = REC[e.c.id]; if (add.pc > 0) e.c.pc = add.pc; paint(e); anchored(arrange);
            const mod = e.c.mod || DATES[e.c.id]?.[0];
            if (mod) { DC[e.c.id] = { m: mod, d: add }; dcSave(); }
          } else REC[e.c.id] = old;
        } catch { if (!e.driveTried) { e.driveTried = true; done++; } }
        await sleep(4000);
      }
    } finally { driveBusy = false; }
  }
  let scrollT = 0;
  addEventListener('scroll', () => { clearTimeout(scrollT); scrollT = setTimeout(() => { galleries(); driveCheck(); }, 300); }, { passive: true });

  // Αναδιάταξη χωρίς να «πηδάει» η οθόνη: κρατάμε στην ίδια θέση την κάρτα που κοιτάς.
  // Αναδιάταξη χωρίς άλματα: η κάρτα που κοιτάς μένει στη θέση της και οι υπόλοιπες γλιστράνε στη νέα τους θέση.
  function anchored(fn) {
    const kids = [...list.children].filter(li => li.offsetParent);
    const top = kids.find(li => li.getBoundingClientRect().bottom > 80);
    const y0 = top ? top.getBoundingClientRect().top : 0;
    const before = new Map();
    kids.forEach(li => { const r = li.getBoundingClientRect(); if (r.bottom > -200 && r.top < innerHeight + 200) before.set(li, r.top); });
    fn();
    if (top && top.isConnected) window.scrollBy(0, top.getBoundingClientRect().top - y0);
    before.forEach((t, li) => {
      if (!li.isConnected || !li.offsetParent) return;
      const dy = t - li.getBoundingClientRect().top;
      if (Math.abs(dy) > 2 && li.animate) li.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.7,.2,1)' });
    });
  }
  function run() {
    const found = cardsIn(document);
    if (!found.length) return;
    const l = found[0].li.parentElement;
    if (l !== list || !bar || !document.contains(bar)) { list = l; cars.clear(); bar?.remove(); buildBar(); }
    let added = false;
    found.forEach(({ li, a }) => {
      if (li.dataset.ax3) return;
      li.dataset.ax3 = '1';
      const id = idOf(a);
      const e = { li, c: { ...read(li, a), id, mod: DATES[id]?.[0], created: DATES[id]?.[1] } };
      cars.set(idOf(a), e); paint(e); fillDate(e); added = true;
    });
    galleries(); setTimeout(galleries, 1500);
    if (added) { arrange(); pageDates(); driveCheck(); if (S.all) loadAll(); }
  }

  // ---------------- Πάνελ αγγελίας δεξιά ----------------
  const pane = document.createElement('div');
  pane.id = 'ax-pane';
  pane.innerHTML = `<div class="ax-ph"><b id="ax-ptitle"></b><span id="ax-pchip"></span><button id="ax-pcopy" class="ax-copy" title="Αντιγράφει τα στοιχεία της αγγελίας και την αξία, για να τα επικολλήσεις στη συζήτηση">📋 Για Claude</button><span class="ax-keys">↑ ↓ αλλαγή · Esc κλείσιμο</span><a id="ax-pnew" target="_blank" title="Άνοιγμα σε νέα καρτέλα">↗</a><button id="ax-pclose" title="Κλείσιμο">✕</button></div><div id="ax-pmsg" hidden></div><iframe id="ax-pframe"></iframe>`;
  document.body.appendChild(pane);
  const frame = pane.querySelector('iframe');
  let selLi = null, showPane = () => {};
  // Το πάνελ δείχνει πάντα τη διάταξη «κινητού» του car.gr: φορτώνει σε πλάτος 640px και μεγεθύνεται να γεμίσει το πάνελ.
  const FRAME_W = 760; // ως ~768px το car.gr δείχνει τη διάταξη κινητού
  const PANE_MAX = Math.round(FRAME_W * 1.15) + 2;
  function fitFrame() {
    const head = pane.querySelector('.ax-ph'), w = pane.clientWidth, h = pane.clientHeight - (head ? head.offsetHeight : 0);
    if (!w || !h) return;
    const k = Math.min(1.15, w / FRAME_W); // μεγέθυνση το πολύ 15%, για να μη φουσκώνουν τα γράμματα
    Object.assign(frame.style, { flex: 'none', width: FRAME_W + 'px', height: (h / k) + 'px', transform: `scale(${k})`,
      transformOrigin: '0 0', marginLeft: Math.max(0, (w - FRAME_W * k) / 2) + 'px' });
  }
  function placePane() {
    const ref = list && list.getBoundingClientRect();
    const left = ref ? ref.right + 16 : innerWidth * 0.55;
    const w = innerWidth - left - 16;
    // Δίπλα στη λίστα αν χωράει, αλλιώς πάνω της. Ποτέ πιο φαρδύ από την ίδια την αγγελία, για να μη μένει κενό στα πλάγια.
    if (w >= 420) { pane.style.left = left + 'px'; pane.style.right = 'auto'; pane.style.width = Math.min(w, PANE_MAX) + 'px'; }
    else { pane.style.left = pane.style.right = ''; pane.style.width = Math.min(PANE_MAX, Math.max(420, innerWidth * 0.45)) + 'px'; }
  }
  function openPane(li) {
    const a = li.querySelector('a[href*="/classifieds/cars/view/"]');
    if (!a) return;
    selLi?.classList.remove('ax-sel'); selLi = li; li.classList.add('ax-sel');
    pane.querySelector('#ax-ptitle').textContent = (li.querySelector('img[alt]')?.alt || '').slice(0, 80);
    pane.querySelector('#ax-pnew').href = a.href;
    const chip = li.querySelector('.ax-chip'), pc = pane.querySelector('#ax-pchip'); pc.innerHTML = '';
    if (chip) { const cl = chip.cloneNode(true); cl._tip = chip._tip; pc.appendChild(cl); }
    paneId = idOf(a);
    // Κρυφή μόνο όσο τακτοποιείται, και το πολύ 1,5 δευτ. αφού υπάρχει περιεχόμενο: δεν μένει ποτέ λευκό το παράθυρο.
    const want = a.href.split('?')[0].split('/view/')[1].split('-')[0], t0 = Date.now(), msg = pane.querySelector('#ax-pmsg');
    let shown = false, seen = 0, setup = false;
    const show = () => { if (paneId !== want || shown) return; shown = true; frame.style.visibility = ''; frame.style.display = ''; msg.hidden = true; };
    clearInterval(window.__axPoll); showPane = show;
    msg.hidden = false; msg.textContent = 'Φορτώνω την αγγελία…';
    frame.style.visibility = 'hidden'; frame.style.display = ''; frame.src = a.href;
    // Δεν περιμένουμε το 'load' (φωτογραφίες): μόλις υπάρχει το νέο έγγραφο, εφαρμόζουμε τη διάταξη.
    window.__axPoll = setInterval(() => {
      let d = null; try { d = frame.contentDocument; } catch {}
      const mine = d && d.body && d.location.href.includes('/view/' + want), text = mine && d.body.innerText.trim();
      if (text) {
        if (!seen) seen = Date.now();
        if (!setup) { setup = true; try { paneSetup(d, show); } catch { show(); } }
        if (Date.now() - seen > 1500) show();
      } else if (Date.now() - t0 > 12000 && !shown) {
        frame.style.display = 'none'; msg.hidden = false;
        msg.innerHTML = 'Η αγγελία δεν άνοιξε εδώ. <a target="_blank">Άνοιξέ την σε νέα καρτέλα ↗</a>'; msg.querySelector('a').href = a.href; clearInterval(window.__axPoll);
      }
      if (shown) clearInterval(window.__axPoll);
    }, 60);
    histEl?.classList.remove('open'); placePane(); pane.classList.add('open'); fitFrame();
    li.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function closePane() { clearInterval(window.__axPoll); pane.classList.remove('open'); frame.src = 'about:blank'; selLi?.classList.remove('ax-sel'); selLi = null; }
  pane.querySelector('#ax-pclose').onclick = closePane;
  let paneId = null;
  // «Αντιγραφή για Claude» από το πάνελ: στοιχεία από τη λίστα + περιγραφή από την ανοιχτή αγγελία.
  pane.querySelector('#ax-pcopy').onclick = async () => {
    const e = cars.get(paneId); if (!e) return;
    const c = e.c; let desc = '', seller = '';
    try {
      const D = frame.contentDocument;
      desc = ([...D.querySelectorAll('[class*="description" i],[class*="whitespace-pre"]')].map(x => x.innerText.trim()).sort((a, b) => b.length - a.length)[0] || '');
      seller = /Έμπορος/.test(D.body.innerText) ? 'Έμπορος' : 'Ιδιώτης';
    } catch {}
    const out = [`${c.title} — ${location.origin}/${c.id}`,
      `Τιμή ${c.price?.toLocaleString('el-GR')} € · ${c.year} · ${isNaN(c.km) ? '?' : c.km.toLocaleString('el-GR') + ' km'} · ${c.cc || '?'} cc · ${c.hp || '?'} hp · ${c.auto ? 'Αυτόματο' : 'Χειροκίνητο'} · ${c.fuel}`,
      [c.area, seller, c.created ? `στην αγορά ${days(c.created)} ημέρες` : ''].filter(Boolean).join(' · '),
      worth(c, e.out),
      desc ? 'Περιγραφή: ' + desc.replace(/\s+/g, ' ').slice(0, 1200) : ''].filter(Boolean).join('\n');
    const b = pane.querySelector('#ax-pcopy');
    try { await navigator.clipboard.writeText(out); b.textContent = '✓ Αντιγράφηκε'; } catch { b.textContent = '✕ Δεν αντιγράφηκε'; }
    setTimeout(() => b.textContent = '📋 Για Claude', 2000);
  };
  frame.addEventListener('load', () => {
    try {
      const d = frame.contentDocument, st = d.createElement('style');
      st.textContent = 'header,footer,nav[aria-label*="breadcrumb" i]{display:none!important} body{padding-top:0!important}';
      d.head.appendChild(st);
      d.addEventListener('keydown', onKey);
      if (d.location.href.includes('/view/') && d.body.innerText.trim()) paneSetup(d, showPane);
    } catch {}
  });
  document.addEventListener('click', ev => {
    if (ev.button !== 0 || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
    const a = ev.target.closest && ev.target.closest('a[href*="/classifieds/cars/view/"]');
    const li = a && a.closest('li[data-ax3]');
    if (!li) return;
    if (ev.target.closest('button')) { ev.preventDefault(); return; } // κουμπί πάνω στη φωτογραφία: ποτέ δεν ανοίγει την αγγελία
    ev.preventDefault(); ev.stopPropagation();
    openPane(li);
  }, true);
  function onKey(ev) {
    if (!pane.classList.contains('open')) return;
    if (ev.key === 'Escape') { closePane(); return; }
    if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return;
    const vis = [...list.children].filter(li => li.dataset.ax3 && li.offsetParent);
    const i = vis.indexOf(selLi);
    const next = vis[i + (ev.key === 'ArrowDown' ? 1 : -1)];
    if (next) { ev.preventDefault(); openPane(next); }
  }
  document.addEventListener('keydown', onKey);
  addEventListener('resize', () => { if (pane.classList.contains('open')) { placePane(); fitFrame(); } });


  // ---------------- Ιστορικό αναλύσεων ----------------
  const histEl = document.createElement('div');
  histEl.id = 'ax-hist';
  document.body.appendChild(histEl);
  let histSort = 'd', histOnlyOk = true;
  function toggleHist() {
    if (histEl.classList.contains('open')) { histEl.classList.remove('open'); return; }
    closePane(); placeEl(histEl); drawHist(); histEl.classList.add('open');
  }
  function drawHist() {
    const rows = Object.entries(HIST).map(([id, h]) => ({ id, ...h }))
      .filter(h => !histOnlyOk || !h.o)
      .sort((a, b) => histSort === 'd' ? (a.d ?? 1e9) - (b.d ?? 1e9) : histSort === 'last' ? (b.last || '').localeCompare(a.last || '') : (a.p || 0) - (b.p || 0));
    const all = Object.keys(HIST).length;
    const chip = h => h.o ? `✕ ${RULES[h.o] || h.o}` : h.d == null ? '–' : h.d <= -300 ? `<span class="ax-chip ax-good" style="margin:0">−${eur(-h.d)}</span>` : h.d <= S.okBand ? '<span class="ax-chip ax-ok" style="margin:0">Σωστή</span>' : `<span class="ax-chip ax-bad" style="margin:0">+${eur(h.d)}</span>`;
    histEl.innerHTML = `<div class="ax-ph"><b>📒 Ιστορικό · ${all} αγγελίες που έχεις δει</b>
      <label class="ax-sw"><input type="checkbox" id="ax-hok" ${histOnlyOk ? 'checked' : ''}><i></i>Μόνο κατάλληλες</label>
      <button class="ax-btn" id="ax-hcsv">CSV</button><button class="ax-btn" id="ax-hx">✕</button></div>
      <div class="ax-body"><table><tr><th>Αγγελία</th><th>Έτος</th><th>Χλμ</th><th data-s="p">Τιμή</th><th>Αξία</th><th data-s="d">Διαφορά ▾</th><th data-s="last">Την είδα</th><th>Στην αγορά</th></tr>
      ${rows.map(h => `<tr class="${h.o ? 'out' : ''}"><td><a href="https://www.car.gr/${h.id}" target="_blank">${(h.t || h.id).slice(0, 42)}</a>${h.prev && h.prev > h.p ? ` <span class="ax-drop-p">↓ ${eur(h.prev - h.p)}</span>` : ''}</td>
        <td>${h.y || ''}</td><td>${h.km ? h.km.toLocaleString('el-GR') : ''}</td><td><b>${h.p ? h.p.toLocaleString('el-GR') + ' €' : ''}</b></td>
        <td>${h.v ? eur(h.v) : ''}</td><td>${chip(h)}</td><td>${h.last || ''}</td><td>${h.cr ? days(h.cr) + ' ημ.' : ''}</td></tr>`).join('')}</table></div>`;
    histEl.querySelector('#ax-hx').onclick = () => histEl.classList.remove('open');
    histEl.querySelector('#ax-hok').onchange = ev => { histOnlyOk = ev.target.checked; drawHist(); };
    histEl.querySelectorAll('th[data-s]').forEach(th => th.onclick = () => { histSort = th.dataset.s; drawHist(); });
    histEl.querySelector('#ax-hcsv').onclick = () => {
      const csv = ['id;αγγελία;έτος;χλμ;τιμή;αξία;διαφορά;εκτός;πρώτη φορά;τελευταία;προηγ. τιμή']
        .concat(Object.entries(HIST).map(([id, h]) => [id, h.t, h.y, h.km, h.p, h.v, h.d, h.o ? RULES[h.o] : '', h.first, h.last, h.prev || ''].join(';'))).join('\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['' + csv], { type: 'text/csv' })); a.download = 'cargr_istoriko.csv'; a.click();
    };
  }
  function placeEl(el) {
    const ref = list && list.getBoundingClientRect();
    const left = ref ? ref.right + 16 : innerWidth * 0.5;
    if (innerWidth - left - 16 >= 520) { el.style.left = left + 'px'; el.style.width = ''; }
    else { el.style.left = ''; el.style.width = Math.max(520, innerWidth * 0.5) + 'px'; }
  }

  // ---------------- Σελίδα αγγελίας ----------------
  const viewRecTry = {};
  async function viewRec(id) {
    if (viewRecTry[id]) return; viewRecTry[id] = 'busy';
    try {
      const html = await fetch(location.href, { credentials: 'include' }).then(r => r.text());
      Object.assign(DATES, nuxtDates(new DOMParser().parseFromString(html, 'text/html').getElementById('__NUXT_DATA__')?.textContent || '[]'));
    } catch {}
    viewRecTry[id] = 'done';
    document.getElementById('ax-vbox')?.remove(); viewPage();
  }
  function viewPage() {
    const t = document.body.innerText;
    const id0 = (location.pathname.match(/view\/(\d+)/) || [])[1], old = document.getElementById('ax-vbox');
    if (old && old.dataset.id === id0 && old.offsetParent) return; // υπάρχει ήδη, ορατό, για αυτή την αγγελία
    if (!/Χαρακτηριστικά/.test(t)) return;
    old?.remove();
    const field = label => { const m = t.match(new RegExp('\\n' + label + '\\s*\\n([^\\n]+)')); return m ? m[1].trim() : ''; };
    const id = (location.pathname.match(/view\/(\d+)/) || [])[1];
    const model = field('Μάρκα - μοντέλο');
    // Η ΟΡΑΤΗ μεγάλη τιμή (το car.gr έχει κρυφά αντίγραφα της σελίδας για εκτύπωση/κινητό).
    const priceEl = [...document.querySelectorAll('span,div,p')].filter(x => x.children.length <= 2 && /^[\d.]+\s*€$/.test(x.textContent.trim()) && x.getBoundingClientRect().width > 0)
      .sort((a, b) => parseFloat(getComputedStyle(b).fontSize) - parseFloat(getComputedStyle(a).fontSize))[0];
    if (!priceEl || !id) return;
    const desc = ([...document.querySelectorAll('[class*="description" i],[class*="whitespace-pre"]')].map(x => x.innerText.trim()).sort((a, b) => b.length - a.length)[0] || '').slice(0, 3000);
    const h1 = document.querySelector('h1')?.innerText || '';
    const cut = (from, to) => { const i = t.indexOf(from); if (i < 0) return ''; const j = t.indexOf(to, i + from.length); return t.slice(i, j < 0 ? i + 1500 : j); };
    const main = cut(h1, 'Τηλέφωνο') + ' ' + cut('Χαρακτηριστικά', 'Online Χρηματοδότηση');
    const loc = (t.match(/^[Α-ΩΆ-Ώ][^\n\d]{1,50}?\s\d{5}[ \t]*$/m) || [''])[0].trim(); // π.χ. «ΠΑΤΡΑ Ν. Αχαΐας 26333»
    const gear = field('Σασμάν'), fuel = field('Καύσιμο');
    const text = [document.querySelector('h1')?.innerText, field('Χρονολογία'), priceEl.textContent, field('Χιλιόμετρα').replace('χλμ', 'km'),
      field('Κυβικά'), field('Ιπποδύναμη'), gear, fuel, loc, /Ζημιά|Με ζημιά/.test(field('Κατάσταση')) ? 'Με ζημιά' : '', main.replace(/Με ζημιά|Ενοικιάσεις/g, ''), desc].join(' ');
    const c = { id, text, slug: model.toLowerCase(), title: document.querySelector('h1')?.innerText || model,
      year: num((field('Χρονολογία').match(/(19|20)\d\d/) || [])[0]), price: num(priceEl.textContent), km: num(field('Χιλιόμετρα')),
      cc: num(field('Κυβικά')), hp: num(field('Ιπποδύναμη')), auto: /Αυτόματο/i.test(gear),
      fuel: /Ηλεκτρικ/i.test(fuel) ? 'ev' : /plug-in/i.test(fuel) ? 'phev' : /Υβριδικ/i.test(fuel) ? 'hybrid' : /Πετρέλαιο/i.test(fuel) ? 'diesel' : 'petrol',
      pc: num((loc.match(/\d{5}/) || [])[0]), area: loc.replace(/Ν\. \S+|\d{5}/g, '').trim(), mod: DATES[id]?.[0], created: DATES[id]?.[1], sub: '' };
    // Δομημένα στοιχεία της αγγελίας· μετά από αλλαγή σελίδας μέσα στο car.gr τα ξαναφέρνουμε από τη σελίδα.
    if (!REC[id]) { viewRec(id); if (!REC[id] && viewRecTry[id] !== 'done') return; }
    if (REC[id]) { const R = REC[id]; withRec(c, R); c.sub = R.variant; c.slug = (R.make + ' ' + R.model).toLowerCase(); c.title = `${R.make} ${R.model} ${c.year}`; }
    const e = { c };
    const r = rule(c), v = value(c);
    e.out = r || v;
    record(e);
    const box = document.createElement('div'); box.id = 'ax-vbox'; box.dataset.id = id;
    const s = document.createElement('span'), [cls, txt] = badge(c, e.out), d = Math.round(c.diff / 100) * 100;
    s.className = 'ax-chip ' + cls; s.textContent = txt + (e.out && d ? ` · ${d > 0 ? '+' : '−'}${eur(Math.abs(d))}` : '');
    s.style.marginLeft = '0';
    if (c.tip) s._tip = tipHtml(c.tip);
    box.appendChild(s);
    const h = HIST[id];
    if (h && h.prev && h.prev > c.price) { const b = document.createElement('span'); b.className = 'ax-drop-p'; b.textContent = '↓ ' + eur(h.prev - c.price); box.appendChild(b); }
    const x = document.createElement('button'); x.className = 'ax-x';
    const setX = () => x.textContent = BAN[id] ? '↺ Επαναφορά' : '✕ Δεν με ενδιαφέρει';
    setX(); x.onclick = () => { if (BAN[id]) delete BAN[id]; else BAN[id] = 1; saveBan(); setX(); };
    box.appendChild(x);
    const cp = document.createElement('button'); cp.className = 'ax-x ax-copy'; cp.textContent = '📋 Για Claude';
    cp.title = 'Αντιγράφει τα στοιχεία της αγγελίας και την αξία, για να τα επικολλήσεις στη συζήτηση';
    cp.onclick = async () => {
      const seller = /Έμπορος/.test(t) ? 'Έμπορος' : 'Ιδιώτης';
      const out = [`${c.title}${c.sub ? ' · ' + c.sub : ''} — ${location.origin}/${id}`, `Τιμή ${c.price?.toLocaleString('el-GR')} € · ${field('Χρονολογία')} · ${field('Χιλιόμετρα')} · ${field('Κυβικά')} · ${field('Ιπποδύναμη')} · ${gear} · ${fuel}`,
        `${loc} · ${seller}` + (c.created ? ` · στην αγορά ${days(c.created)} ημέρες` : ''),
        worth(c, e.out),
        desc ? 'Περιγραφή: ' + desc.replace(/\s+/g, ' ').slice(0, 1200) : ''].filter(Boolean).join('\n');
      await navigator.clipboard.writeText(out); cp.textContent = '✓ Αντιγράφηκε'; setTimeout(() => cp.textContent = '📋 Για Claude', 2000);
    };
    box.appendChild(cp);
    (priceEl.closest('.price-wrapper') || priceEl.parentElement).after(box);
  }

  // ένα tooltip για όλη τη σελίδα, ώστε να μην κόβεται από την κάρτα
  const tip = document.createElement('div'); tip.className = 'ax-tip'; document.body.appendChild(tip);
  document.addEventListener('mouseover', ev => {
    const ch = ev.target.closest && ev.target.closest('.ax-chip');
    if (!ch || !ch._tip) { tip.style.display = 'none'; return; }
    tip.innerHTML = ch._tip; tip.style.display = 'block';
    const r = ch.getBoundingClientRect();
    const h = tip.offsetHeight, below = r.bottom + 8;
    tip.style.left = Math.max(8, Math.min(r.left, innerWidth - tip.offsetWidth - 8)) + 'px';
    tip.style.top = Math.max(8, below + h <= innerHeight - 8 ? below : r.top - h - 8 >= 8 ? r.top - h - 8 : innerHeight - h - 8) + 'px';
  });
  // Το car.gr αλλάζει σελίδα χωρίς πραγματικό φόρτωμα: κάθε φορά ελέγχουμε πού βρισκόμαστε.
  const tick = () => {
    if (!onCars()) { if (pane.classList.contains('open')) closePane(); return; }
    hideAds();
    const view = onView();
    if (view && pane.classList.contains('open')) closePane(); // σε σελίδα αγγελίας δεν χρειάζεται πάνελ
    if (view) collapseExtras();
    (view ? viewPage : run)();
  };
  tick();
  new MutationObserver(() => { clearTimeout(window.__ax3); window.__ax3 = setTimeout(tick, 400); })
    .observe(document.body, { childList: true, subtree: true });
})();
