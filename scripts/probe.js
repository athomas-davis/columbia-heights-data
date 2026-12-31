const cp = require('child_process'), fs = require('fs'), run = () => { const r = cp.spawnSync('node', ['scripts/economy-data.js'], { encoding: 'utf8' }); return 'exit ' + r.status + '\n' + r.stdout + r.stderr; };
(async () => {
  console.log('RUN1 ' + run() + '\nFILE ' + fs.readFileSync('data/economy.js', 'utf8'));
  const first = fs.readFileSync('data/economy.js', 'utf8'), src = fs.readFileSync('scripts/economy-data.js', 'utf8');
  fs.writeFileSync('scripts/economy-data.js', src.replace('api.bls.gov/publicAPI/v1', 'api.bls.gov/nope').replace('i === 4', 'i === 1')); console.log('RUN2 ' + run().split('\n').filter(l => /warning|exit/.test(l)).join('\n'));
  const w = t => JSON.stringify(JSON.parse(t.slice(19).replace(/;\s*$/, '')).work); console.log('KEPT ' + (w(first) === w(fs.readFileSync('data/economy.js', 'utf8'))));
  const g = async u => { const b = (await (await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; daily figures)' } })).text()); return b; };
  for (const q of ['', '&Summary%20or%20Detail=Detail']) console.log('CFO' + q + '\n' + (await g('https://public.tableau.com/views/onlinecashreport_16492701662020/Dashboard1.csv?:showVizHome=no' + q)).split('\n').filter(l => /propert/i.test(l)).join('\n'));
})();
