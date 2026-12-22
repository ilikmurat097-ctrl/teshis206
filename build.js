const f = require('fs'), r = p => f.readFileSync(__dirname + '/src/' + p, 'utf8'); let h = r('index.src.html');
for (const [k, p] of [['CORE', 'core.js'], ['DTC', 'dtc.js'], ['SIM', 'sim.js'], ['APP', 'app.js']]) h = h.replace('/*' + k + '*/', () => r(p));
f.writeFileSync(__dirname + '/web/index.html', h); console.log('web/index.html', h.length);
