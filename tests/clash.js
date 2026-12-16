// The renderer scripts share one global scope: a name declared at the top level of two of them stops the page loading
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'renderer');
const order = [...fs.readFileSync(path.join(dir, 'index.html'), 'utf8').matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
const seen = {}, clashes = [];
for (const f of order) {
  const src = fs.readFileSync(path.join(dir, f), 'utf8');
  for (const m of src.matchAll(/^(?:async\s+)?(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)|^(?:const|let|var)\s+[\s\S]*?$/gm)) {
    if (!m[1]) continue;
    if (seen[m[1]] && seen[m[1]] !== f) clashes.push(m[1] + ': ' + seen[m[1]] + ' and ' + f); else seen[m[1]] = f;
  }
  // also "const a = 1, b = 2" on one top-level line
  for (const line of src.split('\n')) {
    const d = line.match(/^(?:const|let|var)\s+(.*)$/); if (!d || /=>|function|\{/.test(d[1])) continue;
    for (const n of d[1].split(/,\s*(?![^()[\]{}]*[)\]}])/).map(x => (x.match(/^([A-Za-z_$][\w$]*)\s*=/) || [])[1]).filter(Boolean).slice(1)) {
      if (seen[n] && seen[n] !== f) clashes.push(n + ': ' + seen[n] + ' and ' + f); else seen[n] = seen[n] || f;
    }
  }
}
if (clashes.length) { console.error('Name clashes:\n' + [...new Set(clashes)].join('\n')); process.exit(1); }
console.log('No name clashes in ' + order.join(', '));
