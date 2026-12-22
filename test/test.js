const A = require('assert'), O = require('../src/core.js'), D = require('../src/dtc.js'), Sim = require('../src/sim.js');
const kur = o => { const s = new Sim(Object.assign({ gecikme: 1 }, o)); const e = new O.Elm(s); e.dinlen = 0; return [e, s]; };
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
  // ---- Peugeot kayitlari. Bayt yerleri PSA-RE belgesinden elle kuruldu ----
  const c8 = O.PSA.C8(O.mesajlar('61 C8 1A 20 00 0F 00 28 00 00 04 00 B1 60 7F D4 00 55 21 00 00 00\r', '21C8').list[0].slice(2));
  A(Math.abs(c8.devir - 835) < 1 && Math.abs(c8.rail - 251) < 1 && Math.abs(c8.railHedef - 259) < 1); A.deepEqual(c8.duz.map(x => +x.toFixed(1)), [2.3, -1.5, 0, 4]); A.equal(O.surHataMetni(c8.surHata), 'sürme akımı düşük');
  for (const yol of ['ortak', 'adres10']) {
    [e, s] = kur({ psaYol: yol, rolanti: true }); await e.baglan({}); const q = await e.psaAc(); A.equal(q.yol.ad, yol); A(q.dogru, JSON.stringify(q.kanit)); A.equal(q.kanit.length, 3);
    const z = await e.psaOku('C8'); A(Math.abs(z.duz[2] - 3.6) < .2); A((await e.psaOku('C7')).role === false); A(Math.abs((await e.psaOku('C4')).mazotIsi - 38) < 1);
    // OBD sorusu gelince adaptor kendiliginden donmeli, sonra geri girebilmeli; es zamanli sorular da bozulmamali
    const w = await Promise.all([e.oku('0C'), e.kodlar(), e.oku('05')]); A(w[0] > 700); A.equal(w[1].length, 3); A(!e.psaMod); await e.psaGir(); A((await e.psaOku('C8')).devir > 700);
  }
  [e, s] = kur({ psaYol: 'yok', rolanti: true }); await e.baglan({}); await at(e.psaAc(), 'PSA_YOK'); A.equal((await e.kodlar()).length, 3); A(await e.oku('0C') > 700);
  [e, s] = kur({ calisiyor: false }); await e.baglan({}); A((await e.psaAc()).dogru);
  A(!O.psaKarsilastir({ devir: 800, su: 80, rail: 250 }, { devir: 3000, rail: 251 }, { su: 80 }).every(x => x.uyar));
  // karar: yalniz sicak, rolantide ve dogrulanmis veriyle
  const or = Array(10).fill([0.4, -2.4, 3.6, -5.2]), yr = x => O.enjektorYorum(Object.assign({ ornek: or, devir: 820, su: 85, dogru: true, DTC: D }, x));
  A.deepEqual(yr({}).l.map(x => x.sev), [0, 2, 3, 3]); for (const x of [{ dogru: false }, { devir: 0 }, { su: 30 }, { devir: 2000 }, { ornek: [] }]) A(yr(x).neden && yr(x).l.every(y => y.sev === 1)); A.equal(yr({ kodlar: ['P0201'] }).l[0].sev, 3); A.equal(yr({ kodlar: ['P0263'] }).l[0].sev, 2);
  // 22 Aralik kaydindaki gercek davranis: C8 -> 7F2112, dogrudan adres sessiz, acele baslatma BUS ERROR
  [e, s] = kur({ psaYol: 'gercek', rolanti: true, oturum: 40, acik: { '32': '1A1F00AA', 'F0': '0102030405060708090A' } }); e.dinlen = 60; await e.baglan({});
  await at(e.psaAc(), 'PSA_YOK'); A(await e.oku('0C') > 700, 'donus');
  const tr = await e.tara(); A.equal(tr.adres, 0x10); A.deepEqual(tr.bul.map(x => x.soru), ['2132', '21F0']); A.equal(tr.bul[0].cevap, '61321A1F00AA'); A.equal(tr.bul[1].ikinci, '61F00102030405060708090A'); A(tr.obd['0C'] > 700); A.equal((await e.kodlar()).length, 3);
  // tarama yalniz okuma komutu gondermeli
  { const g = []; [e, s] = kur({ psaYol: 'gercek', rolanti: true }); e.log = (y, c) => y === '>' && g.push(c); await e.baglan({}); await e.tara(); A(g.every(c => c === '(kes)' || /^AT/.test(c) || /^(01|21|1A)/.test(c)), g.find(c => !/^(AT|01|21|1A)/.test(c))); }
  // 22 Aralik ekran goruntusundeki gercek degerler
  const gv = { '04': 60, '05': 29, '0B': 91, '0C': 784, '0D': 0, '0F': 15, '10': 8.1, '21': 0, '23': 258 }, dy = (p, x, V) => O.durumYaz(p, Object.assign({}, gv, x), V), dm = O.dolum(gv);
  A(Math.abs(dm.mg - 310) < 1 && Math.abs(dm.oran - 80.6) < 1, JSON.stringify(dm)); A.equal(dy('V', {}, 14.8)[0], 0); A.equal(dy('V', {}, 15.5)[0], 3); A.equal(dy('05')[0], 1); A.equal(dy('05', { '05': 88 })[0], 0); A.equal(dy('23')[0], 0); A.equal(dy('23', { '23': 90 })[0], 2);
  A(/soğukta olağan/.test(dy('DOLUM')[1])); A.equal(dy('DOLUM', { '05': 88 })[1], 'EGR kapalı görünüyor'); A.equal(dy('DOLUM', { '10': 5 })[1], 'EGR açık görünüyor'); A.equal(O.dolum({ '0C': 0 }), null); A.equal(dy('04'), null); A.equal(dy('0B', { '0C': 2500, '0B': 160 })[1], 'Turbo basıyor');
  // kizdirma egrileri
  const eg = f => Array.from({ length: 150 }, (_, i) => [i * 200, Math.round((f(i / 5) + (i % 3 - 1) * .03) * 10) / 10]), kz = f => O.kizdirmaAnaliz(eg(f), 12.6).tip;
  A.equal(kz(t => t < 2 ? 12.6 : t < 8 ? 11.5 : 12.2), 'akim'); A.equal(kz(t => t < 2 ? 12.6 : 12.2), 'yok'); A.equal(kz(() => 12.6), 'kontak'); A.equal(kz(t => t < 2 ? 12.6 : t < 3 ? 9.5 : 12.3), 'mars'); A.equal(kz(t => t < 2 ? 12.6 : t < 4 ? 11.8 : 14.2), 'calisti'); A(D.bul('P1459').bilinen);
  // 14:13 testindeki yavas inis: kontak beyinden dogrulanmadan karar yok
  const yv = Array.from({ length: 150 }, (_, i) => [i * 200, Math.round((13 - Math.min(.3, i / 400)) * 10) / 10]); A.equal(O.kizdirmaAnaliz(yv, 13, false).tip, 'kontak'); A.equal(O.kizdirmaAnaliz(yv, 13, true).tip, 'yok');
  console.log('Cekirdek testleri gecti. Kod sayisi:', Object.keys(D.M).length);
})().catch(e => { console.error(e); process.exit(1); });
