const A = require('assert'), O = require('../src/core.js'), D = require('../src/dtc.js'), Sim = require('../src/sim.js');
const kur = o => { const s = new Sim(Object.assign({ gecikme: 1 }, o)); return [new O.Elm(s), s]; };
const at = async (p, k) => { try { await p; } catch (e) { return A.equal(e.kod, k); } A.fail('hata bekleniyordu ' + k); };
(async () => {
  // elle yazilmis gercek bicimler
  A.deepEqual(O.dtcListe(O.mesajlar('43 01 33 04 01 13 51\r43 00 87 00 00 00 00\r', '03').list, 3, false), ['P0133', 'P0401', 'P1351', 'P0087']);
  A.deepEqual(O.dtcListe(O.mesajlar('43020087C100\r', '03').list, 3, true), ['P0087', 'U0100']);
  A.deepEqual(O.dtcListe(O.mesajlar('00A\r0: 43 04 01 33 04 01\r1: 13 51 00 87 00 00 00\r', '03').list, 3, true), ['P0133', 'P0401', 'P1351', 'P0087']);
  A.equal(O.mesajlar('BUS INIT: ...ERROR\r', '0100').hata, 'ECU_YOK'); A.equal(O.mesajlar('SEARCHING...\rUNABLE TO CONNECT\r', '0100').hata, 'ECU_YOK');
  A.equal(O.mesajlar('BUS INIT: OK\r41 00 98 3B 80 11\r', '0100').list[0].length, 6);
  A.equal(O.mesajlar('BUS INIT: ...OK41 00 98 3B 80 11\r', '0100').list.length, 1);
  A.equal(O.pidCoz('0C', [0x1A, 0xF8]), 1726); A.equal(O.pidCoz('05', [0x7B]), 83); A.equal(O.pidCoz('23', [0x0A, 0]), 256); A.equal(O.dtcCoz(0xC1, 0), 'U0100'); A.equal(O.dtcCoz(0x51, 0x87), 'C1187');
  const hz = O.hazirlik([0x83, 0x0E, 0x80, 0x80]); A(hz.lamba && hz.adet === 3 && hz.dizel && !hz.testler.find(x => /EGR/.test(x.ad)).tamam);
  // tam akis, KWP
  let [e, s] = kur({ calisiyor: false }); const b = await e.baglan({}); A.equal(b.protokol, '5'); A(!e.can && e.hizli);
  A.deepEqual(await e.kodlar(), ['P0401', 'P1351', 'P0087']); A.deepEqual(await e.bekleyenKodlar(), ['P0101']); A.equal(await e.sasi(), 'VF3DEMA0000000206');
  const f = await e.donmus(); A.equal(f.kod, 'P0401'); A.equal(f.deger['0C'], 2150); A.equal(await e.oku('05') > 60, true);
  await e.sil(); A.deepEqual(await e.kodlar(), []); A.equal(await e.donmus(), null);
  // motor calisirken silme gitmemeli
  [e, s] = kur({}); await e.baglan({}); await at(e.sil(), 'MOTOR_ACIK'); A.equal(s.o.kodlar.length, 3);
  // kontak kapali, ilk denemede tutmayan hat, ag yok, cevapsiz komut, kopma
  [e] = kur({ kontak: false }); await at(e.baglan({}), 'ECU_YOK'); [e] = kur({ initHata: 1 }); await e.baglan({}); [e] = kur({ agYok: 1 }); await at(e.baglan({}), 'AG');
  [e, s] = kur({}); await e.baglan({}); s.o.sessiz = '03'; await at(e._tek('03', 50), 'ZAMAN'); s.o.sessiz = null; A((await e.kodlar()).length);
  let k = 0; e.onKopma = () => k++; s.o.sessiz = '03'; const p = e.kodlar(); setTimeout(() => s.onclose(), 20); await at(p, 'KOPTU'); A.equal(k, 1);
  // hat kesilince "ariza yok" denmemeli
  [e, s] = kur({}); await e.baglan({}); s.o.kontak = false; await at(e.kodlar(), 'ECU_YOK');
  // ayni anda sorulan sorular karismamali
  [e] = kur({ calisiyor: false }); await e.baglan({}); const r = await Promise.all([e.oku('33'), e.oku('0C'), e.kodlar(), e.oku('0F')]); A.equal(r[0], 98); A.equal(r[1], 0); A.equal(r[2].length, 3); A.equal(r[3], 24);
  // guvenlik
  for (const c of ['04', '14FF00', '2E1234', '3B01', '27 01', '1002', '1085', '31 01', '1101', 'ATPP0CSV23', '34']) A(!O.guvenliMi(c), c); for (const c of ['0100', '1A80', '21 01', 'ATRV', '10C0', '03']) A(O.guvenliMi(c), c);
  // tablo
  for (const c in D.M) { A(D.G[D.M[c].konu], c); A(D.M[c].ad, c); } A(!D.bul('P0999').bilinen); A.equal(D.bul('C1187').bilinen, false);
  A(O.bulgular({ v: { '0C': 800, '05': 115 }, volt: 12.4, DTC: D })[0].sev === 3); A(O.bulgular({ kodlar: ['P0112', 'P0117', 'P0192'], DTC: D }).some(x => /Birden/.test(x.bas)));
  console.log('Cekirdek testleri gecti. Kod sayisi:', Object.keys(D.M).length);
})().catch(e => { console.error(e); process.exit(1); });
