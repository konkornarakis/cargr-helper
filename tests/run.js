// node tests/run.js  → τρέχει όλους τους ελέγχους, 3 μαζί
const { execFile } = require('child_process'), fs = require('fs'), path = require('path');
const files = fs.readdirSync(__dirname).filter(f => /\.js$/.test(f) && !['lib.js', 'run.js'].includes(f) && (!process.argv[2] || f.includes(process.argv[2])));
let fail = 0; const next = () => { const f = files.shift(); if (!f) return Promise.resolve();
  return new Promise(done => execFile('node', [path.join(__dirname, f)], { timeout: 90000 }, (e, out, err) => { if (e) fail++; process.stdout.write(out + (e ? String(err).slice(0, 600) : '')); done(); })).then(next); };
Promise.all([next(), next(), next()]).then(() => { console.log(fail ? `\n${fail} ομάδες απέτυχαν: ΜΗΝ ανεβάσεις` : '\nΌλα πέρασαν'); process.exit(fail ? 1 : 0); });
