// Bagimsiz ELM327-emulator'a gercek TCP ile baglanir (CAN senaryosu)
const net = require('net'), O = require('../src/core.js');
const t = { connect: (h, p) => new Promise((ok, no) => { t.s = net.connect(p, h, ok); t.s.on('error', no); t.s.on('data', d => t.ondata(d.toString('latin1'))); t.s.on('close', () => t.onclose && t.onclose()); }), send: x => t.s.write(x, 'latin1'), close: () => t.s.destroy() };
(async () => { const e = new O.Elm(t); console.log(await e.baglan({ host: '127.0.0.1', port: +process.argv[2] || 35000 })); console.log('can', e.can, 'hizli', e.hizli, 'V', await e.voltaj(), await e.durum(), await e.kodlar(), await e.bekleyenKodlar(), await e.sasi());
  for (const p of e.olcumler()) console.log(O.PID[p][0], await e.oku(p).catch(x => x.kod)); e.kapat(); process.exit(0); })().catch(e => { console.error(e); process.exit(1); });
