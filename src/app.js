(function () {
'use strict';
const { Elm, ObdError, ACIKLA, PID, bulgular, dolum, durumYaz, guvenliMi, surHataMetni, silindirKod, enjektorYorum, kizdirmaAnaliz } = OBD, $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const depo = { al(k, v) { try { const x = localStorage.getItem('t206_' + k); return x ? JSON.parse(x) : v; } catch (_) { return v; } }, koy(k, v) { try { localStorage.setItem('t206_' + k, JSON.stringify(v)); } catch (_) {} } };
const native = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.obd, yolla = o => native && native.postMessage(o);

/* iPhone tarafindaki TCP baglantisi */
class Yerel {
  connect(host, port) {
    return new Promise((ok, red) => {
      const saat = setTimeout(() => { yolla({ op: 'kapat' }); bit(red, new ObdError('AG')); }, 20000);
      const bit = (f, x) => { clearTimeout(saat); this.b = null; f(x); };
      this.b = { ok: () => bit(ok), red: () => bit(red, new ObdError('AG')) };
      window.__obd = { veri: s => this.ondata(s), durum: s => { if (s === 'hazir') this.b && this.b.ok(); else if (s === 'bekliyor') adim('iPhone “Yerel Ağ” izni sorarsa İzin Ver’e bas'); else if (this.b) this.b.red(); else this.onclose(); } };
      yolla({ op: 'baglan', host, port });
    });
  }
  send(s) { yolla({ op: 'gonder', veri: s }); }
  close() { yolla({ op: 'kapat' }); }
}
const S = { sek: 'durum', hal: 'yok', demo: false, elm: null, sim: null, bilgi: null, v: {}, volt: null, sasi: null, kod: null, bek: null, don: null, haz: null, rap: null, hata: null, adim: '', is: null, gec: {}, sec: '0C', kay: null, kopuk: 0, aku: null, enj: null, enjHata: null, kiz: null, kizSon: null };
const ayar = Object.assign({ host: '192.168.0.10', port: 35000, protokol: 'oto' }, depo.al('ayar', {})); let kayitlar = depo.al('kayit', []); const gunluk = [];
const log = (y, s) => { gunluk.push(new Date().toTimeString().slice(0, 8) + ' ' + y + ' ' + s); if (gunluk.length > 5000) gunluk.shift(); };
const bekle = ms => new Promise(r => setTimeout(r, ms)), hataMetni = e => ACIKLA[e.kod] || 'Beklenmeyen hata: ' + e.message, fmt = (p, v) => v === null || v === undefined ? '–' : v.toFixed(PID[p][6]).replace('.', ',');
const DZ = v => v === null || v === undefined ? '–' : (v > 0.04 ? '+' : v < -0.04 ? '−' : '') + Math.abs(v).toFixed(1).replace('.', ',');
const V = v => v === null || v === undefined ? '–' : v.toFixed(1).replace('.', ',') + ' V', tarih = t => new Date(t).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
function adim(t) { S.adim = t; const e = $('#adim'); if (e) e.textContent = t; ustYaz(); }
function ustYaz() { $('#ust').textContent = S.hal === 'bagli' ? (S.demo ? 'Demo araba, gerçek veri değil' : S.kopuk > 2 ? 'Beyin susuyor, kontak açık mı?' : 'Bağlı, ' + (S.elm.can ? 'CAN' : 'K-line')) : S.hal === 'baglaniyor' ? S.adim : 'Bağlı değil'; }

async function baglan(demo) {
  if (S.hal !== 'yok') return; S.demo = demo; S.hal = 'baglaniyor'; S.hata = null; S.v = {}; S.gec = {}; S.kod = S.bek = S.don = S.haz = S.rap = S.sasi = S.enj = S.enjHata = S.kiz = S.kizSon = S.tarama = null; S.kopuk = 0;
  S.sim = demo ? new Sim() : null; const elm = S.elm = new Elm(demo ? S.sim : new Yerel(), log); if (demo) elm.dinlen = 0; elm.onKopma = () => kopar(ACIKLA.KOPTU); ciz(); yolla({ op: 'uyanik', acik: true });
  try {
    await elm.baglan({ host: ayar.host, port: ayar.port, protokol: demo ? 'oto' : ayar.protokol, adim }); if (S.elm !== elm) return;
    S.hal = 'bagli'; S.volt = await elm.voltaj().catch(() => null); if (S.elm !== elm) return;
    S.sec = elm.olcumler().includes('0C') ? '0C' : elm.olcumler()[0]; ciz(); dongu(elm);
  } catch (e) { if (S.elm === elm) kopar(hataMetni(e)); }
}
function kopar(neden) { const e = S.elm; S.elm = null; S.hal = 'yok'; S.is = null; S.aku = null; S.kiz = null; S.hata = neden || null; if (S.kay) kaydiBitir(); yolla({ op: 'uyanik', acik: false }); if (e) { e.onKopma = null; try { e.kapat(); } catch (_) {} } if ($('#d').open) $('#d').close(); ciz(); }

/* Canli okuma: devir ve secili deger her turda, digerleri sirayla */
async function dongu(elm) {
  let i = 0, tur = 0;
  while (S.elm === elm && S.hal === 'bagli') {
    if (S.is || document.hidden) { await bekle(200); continue; }
    if (S.sek === 'silindir') { if (S.enj && S.enj.acik) await enjTur(elm); else await bekle(200); continue; }
    if (S.demo) S.sim.o.rolanti = false;
    const hepsi = elm.olcumler(), on = [...new Set(['0C', S.sec])].filter(p => hepsi.includes(p)), diger = hepsi.filter(p => !on.includes(p));
    const sira = [...on]; for (let k = 0; k < 2 && diger.length; k++) sira.push(diger[i++ % diger.length]);
    for (const p of sira) {
      if (S.elm !== elm || S.is) break;
      try { const v = await elm.oku(p); if (v !== null) { S.v[p] = v; (S.gec[p] = S.gec[p] || []).push([Date.now(), v]); if (S.gec[p].length > 600) S.gec[p].shift(); if (S.kay) S.kay.satir.push([Date.now(), p, v]); } if (S.kopuk) { S.kopuk = 0; ustYaz(); } }
      catch (e) { if (e.kod === 'KOPTU') return; S.kopuk++; if (S.kopuk === 3) { S.v = {}; ustYaz(); guncelle(); } if (S.kopuk > 2) await bekle(1200); }
      guncelle();
    }
    if (tur++ % 8 === 0 && S.elm === elm && !S.is) S.volt = await elm.voltaj().catch(() => S.volt);
    if (S.demo) await bekle(60);
  }
}
/* Silindir ekrani acikken enjektor kaydi surekli okunur; ekrandan cikinca adaptor kendiliginden OBD'ye doner. */
async function enjTur(elm) {
  const e = S.enj; if (S.demo) S.sim.o.rolanti = true;
  try {
    await elm.psaGir(); const x = await elm.psaOku('C8'); if (S.elm !== elm || S.is) return; e.x = x; e.t = Date.now(); e.ham.C8 = x.ham;
    if (x.devir > 600 && x.devir < 1100) { e.ornek.push(x.duz); if (e.ornek.length > 40) e.ornek.shift(); } else e.ornek = [];
    const s = e.tur++ % 6, l = s === 1 ? 'C7' : s === 3 ? 'C4' : s === 5 ? 'C5' : null;
    if (l && !e.yok[l]) try { const y = await elm.psaOku(l); e[l] = y; e.ham[l] = y.ham; } catch (h) { if (h.kod === 'KOPTU') throw h; if (['RED', 'VERI_YOK', 'BOZUK'].includes(h.kod)) { e.kac[l] = (e.kac[l] || 0) + 1; if (e.kac[l] > 2) e.yok[l] = true; } }
    e.sus = 0;
  } catch (h) { if (h.kod === 'KOPTU') return; if (++e.sus > 3) { e.acik = false; e.x = null; S.enjHata = 'Beyin enjektör sorusuna cevap vermeyi bıraktı. Kontak açık mı bak, sonra yeniden başlat.'; if (S.sek === 'silindir') ciz(); } await bekle(600); }
  if (S.demo) await bekle(120); if (S.sek === 'silindir' && !S.is) enjYaz();
}
const enjAc = () => gorev('enj', async elm => {
  S.enjHata = null; if (S.demo) { S.sim.o.rolanti = true; await bekle(400); }
  try {
    if (!S.kod) { adim('Silindirlere ait kodlara bakılıyor'); S.kod = await elm.kodlar(); S.bek = await elm.bekleyenKodlar(); }
    const p = await elm.psaAc({ tercih: S.demo ? undefined : depo.al('yol'), adim }); if (!S.demo) depo.koy('yol', p.yol.ad);
    S.enj = { acik: true, dogru: p.dogru, kanit: p.kanit, ornek: [], x: null, tur: 0, sus: 0, ham: {}, yok: {}, kac: {} };
  } catch (e) { if (e.kod === 'KOPTU') throw e; S.enj = null; S.enjHata = hataMetni(e); }
});
/* Enjektor kaydi bilinen yerinde yoksa beynin actigi kayitlar listelenir; sonuc dosya olarak gonderilir. */
const tara = () => gorev('tara', async elm => {
  S.taraDur = false; const r = await elm.tara({ adim, surer: () => !S.taraDur && S.elm === elm });
  const o = Object.keys(r.obd).map(p => PID[p][0] + '=' + fmt(p, r.obd[p]) + ' ' + PID[p][1]).join(', ');
  S.tarama = ['206 BEYİN TARAMASI  ' + tarih(Date.now()) + (S.demo ? '  (DEMO)' : ''), 'Beyin adresi: ' + r.adres.toString(16).toUpperCase() + (S.taraDur ? '  (yarıda durduruldu)' : ''), 'OBD: ' + o, '', 'Açılan kayıtlar: ' + r.bul.length, ...r.bul.map(x => x.yol + ' | ' + x.soru + ' | ' + x.cevap + (x.ikinci ? ' | ' + x.ikinci : '')), '', '--- Haberleşme ---', ...gunluk].join('\n');
  S.taraN = r.bul.length;
});
const enjSonuc = () => { const e = S.enj; return e && enjektorYorum({ ornek: e.ornek, devir: e.x ? e.x.devir : 0, su: e.C5 ? e.C5.su : S.v['05'], kodlar: [...S.kod || [], ...S.bek || []], dogru: e.dogru, DTC }); };
/* Kizdirma testi yalniz ATRV kullanir: kontak kapaliyken de calisir, beyne komut gitmez. */
async function kizTest() {
  if (S.is || S.hal !== 'bagli') return; const elm = S.elm, su = S.enj && S.enj.C5 ? S.enj.C5.su : S.v['05']; S.is = 'kiz'; const k = S.kiz = { asama: 'kapat', iz: [], su, kalan: 12 }; ciz();
  const olc = async () => { const v = await elm.voltaj().catch(e => { if (e.kod === 'KOPTU') throw e; return null; }); if (v) { const y = $('#kizV'); if (y) y.textContent = V(v); } return v; };
  try {
    const on = [], t0 = Date.now(), bek = S.demo ? 3000 : 12000;
    while (Date.now() - t0 < bek && S.kiz === k) { const v = await olc(); if (v && Date.now() - t0 > bek - 4000) on.push(v); const e = $('#kizK'); if (e) e.textContent = Math.max(0, Math.ceil((bek - Date.now() + t0) / 1000)) + ' sn'; await bekle(150); }
    if (S.kiz !== k) return; if (!on.length) throw new ObdError('ZAMAN'); k.bas = on.sort((a, b) => a - b)[on.length >> 1]; k.asama = 'ac'; ciz(); if (S.demo) S.sim.o.kiz = Date.now() + 1500;
    const t1 = Date.now(), sur = S.demo ? 12000 : 30000;
    while (Date.now() - t1 < sur && S.kiz === k) { const v = await olc(); if (v) { k.iz.push([Date.now(), v]); const g = $('#kizG'); if (g) grafik(g, k.iz, Math.floor(k.bas) - 2, Math.floor(k.bas) + 1); } const e = $('#kizK'); if (e) e.textContent = Math.max(0, Math.ceil((sur - Date.now() + t1) / 1000)) + ' sn'; await bekle(40); }
    if (S.kiz !== k) return; k.asama = 'sor'; ciz();
    /* Beyin cevap veriyorsa kontak gercekten aciktir; voltajdan tahmin edilmez. */
    k.kontak = await elm.obdDon().then(() => true, e => { if (e.kod === 'KOPTU') throw e; return false; });
    if (k.kontak) try { const t = await elm.oku('05'); if (t !== null) k.su = t; } catch (e) { if (e.kod === 'KOPTU') throw e; }
    if (S.kiz !== k) return; k.son = kizdirmaAnaliz(k.iz, k.bas, k.kontak); k.asama = 'bitti'; S.kizSon = k;
  } catch (e) { if (S.elm === elm) { S.kiz = null; mesaj('Olmadı', hataMetni(e)); } }
  finally {
    if (S.demo && S.sim) S.sim.o.kiz = 0;
    if (S.elm === elm) { S.is = null; ciz(); }
  }
}
function kizYorum(k) {
  const s = k.son, f = s.fark !== undefined ? s.fark.toFixed(1).replace('.', ',') + ' V' : '', sn = s.sure !== undefined ? s.sure.toFixed(0) + ' sn' : '', bilinmez = k.su === undefined || k.su === null, sicak = !bilinmez && k.su > 40, role = [...S.kod || [], ...S.bek || []].some(c => /^P1(349|35[0-2])$/.test(c));
  return {
    akim: [0, 'Bujilere akım gidiyor', `Voltaj ${sn} boyunca ${f} düştü, sonra toparladı. Röle çekiyor ve bujilerin en az bir kısmı çalışıyor. Tek bir bozuk buji bu testte ayrılamaz, onu direnç ölçümü gösterir.`],
    zayif: [2, 'Zayıf akım', `Yalnız ${f} düşüş var. Bujilerin bir kısmı yanmış olabilir. Her birinin direncini ölç.`],
    yok: bilinmez ? [1, 'Karar yok, motor sıcaklığı okunamadı', 'Kızdırma yükü görülmedi ama motorun soğuk olduğu doğrulanamadı. Testi sabah tekrarla.'] : sicak ? [1, 'Karar yok, motor ılık', `Motor ${Math.round(k.su)} °C. Bu sıcaklıkta beyin kızdırmayı kısa tutabilir ya da hiç açmayabilir. Testi sabah soğukken tekrarla.`] : [3, 'Bujilere akım gitmiyor görünüyor', 'Kontak açık (beyin cevap verdi), motor ' + Math.round(k.su) + ' °C, ama kızdırma yükü görülmedi.' + (role ? ' Kayıtlı röle koduyla uyumlu.' : '') + ' Önce sigorta ve röleye, sonra buji ucunda 12 V’a bak.'],
    kontak: [1, 'Kontak açılmamış görünüyor', 'Test bitince beyin cevap vermedi. Testi tekrarla, uygulama söyleyince kontağı aç ve sonuna kadar açık bırak.'],
    mars: [1, 'Marşa basılmış', 'Marş düşüşü ölçümü bozdu. Tekrarla, yalnız kontağı aç.'], calisti: [1, 'Motor çalışmış', 'Dinamo devreye girince ölçüm bozulur. Tekrarla, yalnız kontağı aç.'], az: [1, 'Yeterli ölçüm alınamadı', 'Testi tekrarla.']
  }[s.tip];
}
async function gorev(ad, f) {
  if (S.is || S.hal !== 'bagli') return; const elm = S.elm; S.is = ad; ciz();
  try { await f(elm); } catch (e) { if (S.elm === elm) { S.is = null; mesaj('Olmadı', hataMetni(e)); } } finally { if (S.elm === elm) { S.is = null; ciz(); } }
}
async function kodOku(elm) { adim('Arıza kodları okunuyor'); S.kod = await elm.kodlar(); adim('Bekleyen kodlar okunuyor'); S.bek = await elm.bekleyenKodlar(); adim('Arıza anı okunuyor'); S.don = await elm.donmus(); S.haz = await elm.durum().catch(() => null); }
function raporYap() { return { t: Date.now(), demo: S.demo, sasi: S.sasi, kod: S.kod, bek: S.bek, don: S.don, haz: S.haz, volt: S.volt, v: Object.assign({}, S.v), enj: enjOzet(), kiz: S.kizSon ? { t: S.kizSon.iz[0] && S.kizSon.iz[0][0], y: kizYorum(S.kizSon) } : null, bul: bulgular({ kodlar: S.kod, bekleyen: S.bek || [], v: S.v, volt: S.volt, DTC }) }; }
function enjOzet() { const e = S.enj, r = enjSonuc(); return r && e.x ? { t: e.t, dogru: e.dogru, neden: r.neden, l: r.l, kanit: e.kanit, x: { mazot: e.x.mazot, rail: e.x.rail, railHedef: e.x.railHedef, surHata: e.x.surHata }, mazotIsi: e.C4 ? e.C4.mazotIsi : null, ham: Object.assign({}, e.ham) } : null; }
function kaydet(r, ad) { r.ad = ad; kayitlar.unshift(r); kayitlar = kayitlar.slice(0, 60); depo.koy('kayit', kayitlar); }
const muayene = () => gorev('muayene', async elm => {
  await kodOku(elm); if (!S.sasi) { adim('Şasi numarası okunuyor'); S.sasi = await elm.sasi(); }
  S.volt = await elm.voltaj().catch(() => null); S.v = {};
  for (const p of elm.olcumler()) { adim(PID[p][0] + ' okunuyor'); try { const v = await elm.oku(p); if (v !== null) S.v[p] = v; } catch (e) { if (e.kod === 'KOPTU') throw e; } }
  S.rap = raporYap(); kaydet(S.rap, 'Tam kontrol');
});
const oku = () => gorev('oku', kodOku);
function silSor() {
  pencere(`<h2>Arıza kodları silinsin mi?</h2><p>Silmeden önce şimdiki kodlar Kayıtlar’a yazılır.</p><ul style="margin:0;padding-left:22px"><li>Motor kapalı, kontak açık olmalı.</li><li>Arıza anı bilgisi de silinir.</li><li>Arıza giderilmediyse kod geri gelir.</li></ul><button class="ana teh" data-a="sil">Kodları sil</button><button class="yan" data-a="kapat">Vazgeç</button>`);
}
const sil = () => gorev('sil', async elm => {
  if (S.kod && (S.kod.length || (S.bek || []).length)) kaydet(raporYap(), 'Silmeden önce');
  if (S.demo) S.sim.o.calisiyor = false;
  const once = [...S.kod || []]; adim('Kodlar siliniyor'); await elm.sil(); await bekle(S.demo ? 300 : 2500); S.rap = null; await kodOku(elm);
  if (S.demo) S.sim.o.calisiyor = true;
  const geri = S.kod.filter(k => once.includes(k)); S.is = null;
  mesaj(S.kod.length ? 'Bazı kodlar duruyor' : 'Kodlar silindi', S.kod.length ? (geri.length ? geri.join(', ') + ' hemen geri geldi. Bu arıza şu an devam ediyor, önce onarım gerekir.' : 'Yeni kod görüldü: ' + S.kod.join(', ')) : 'Beyni tekrar okudum, kayıtlı arıza yok. Biraz yol yaptıktan sonra bir daha oku.');
});

/* Aku testi: ATRV adaptorun kendi olcumudur, beyin mars sirasinda sussa da calisir */
async function akuTest() {
  if (S.is || S.hal !== 'bagli') return; const elm = S.elm; S.is = 'aku'; const a = S.aku = { asama: 'dinlen', iz: [], min: null, bas: null, son: null }; ciz();
  try {
    if (S.demo) S.sim.o.calisiyor = false;
    else { let d = null; try { d = await elm.oku('0C'); } catch (e) { if (e.kod === 'KOPTU') throw e; } if (d > 0) { S.is = null; S.aku = null; ciz(); return mesaj('Motor çalışıyor', 'Motoru durdur, kontağı açık bırak ve testi yeniden başlat.'); } }
    const olc = async () => { const v = await elm.voltaj().catch(e => { if (e.kod === 'KOPTU') throw e; return null; }); if (v) { a.iz.push([Date.now(), v]); akuYaz(v); } return v; };
    const ilk = []; for (let k = 0; k < 8 && S.aku === a; k++) { const v = await olc(); if (v) ilk.push(v); await bekle(200); }
    if (S.aku !== a) return; if (!ilk.length) throw new ObdError('ZAMAN'); a.bas = ilk.sort((x, y) => x - y)[ilk.length >> 1]; a.asama = 'mars'; ciz(); if (S.demo) setTimeout(() => { S.sim.o.mars = Date.now(); }, 1500);
    const t0 = Date.now(); let dus = 0; a.min = a.bas;
    while (Date.now() - t0 < 45000 && S.aku === a) { const v = await olc(); if (v) { if (v < a.min) a.min = v; if (v < a.bas - 0.7 && !dus) dus = Date.now(); if (v > a.bas + 0.5 && v > 12.9) { a.oldu = true; break; } if (dus && Date.now() - dus > 15000) break; } await bekle(20); }
    if (S.aku !== a) return; if (!a.oldu && !dus) { a.asama = 'yok'; return; }
    a.asama = 'sarj'; ciz(); const s = []; for (let k = 0; k < 15 && S.aku === a; k++) { const v = await olc(); if (v) s.push(v); await bekle(300); }
    if (S.aku !== a || !s.length) return; a.son = s.sort((x, y) => x - y)[s.length >> 1]; a.dus = !!dus; a.asama = 'bitti';
  } catch (e) { if (S.elm === elm) { S.aku = null; mesaj('Olmadı', hataMetni(e)); } }
  finally { if (S.demo && S.sim) { S.sim.o.calisiyor = true; S.sim.o.mars = 0; } if (S.elm === elm) { S.is = null; ciz(); } }
}
function akuYaz(v) { const e = $('#akuV'); if (e) e.textContent = V(v); const c = $('#akuG'); if (c && S.aku) grafik(c, S.aku.iz, 7, 16); }
function akuYorum(a) {
  const r = [];
  r.push(a.bas < 11.8 ? [3, 'Beklerken ' + V(a.bas), 'Akü boşalmış. Şarj edip testi yeniden yap.'] : a.bas < 12.3 ? [2, 'Beklerken ' + V(a.bas), 'Akü tam dolu değil.'] : [0, 'Beklerken ' + V(a.bas), 'Akü dolu sayılır.']);
  if (!a.dus) r.push([1, 'Marş düşüşü yakalanamadı', 'Adaptör saniyede birkaç ölçüm alabiliyor, kısa marş arada kaçmış olabilir.']);
  else r.push(a.min < 8.5 ? [3, 'Marşta en az ' + V(a.min), 'Çok düşüyor. Akü zayıf ya da kutup başı/şase teması kötü.'] : a.min < 9.6 ? [2, 'Marşta en az ' + V(a.min), 'Sınırda. Soğuk havada zorlanabilir.'] : [0, 'Marşta en az ' + V(a.min), 'Akü marşı rahat döndürüyor. Gerçek dip biraz daha aşağıda olabilir.']);
  r.push(a.son < 13 ? [3, 'Çalışırken ' + V(a.son), a.oldu ? 'Şarj zayıf. Kayış ve dinamoya bak.' : 'Motor çalışmadı ya da dinamo şarj etmiyor.'] : a.son > 15.2 ? [3, 'Çalışırken ' + V(a.son), 'Fazla şarj. Dinamo regülatörüne baktır.'] : [0, 'Çalışırken ' + V(a.son), 'Dinamo şarj ediyor.']);
  return r.map(x => ({ sev: x[0], bas: x[1], acik: x[2] }));
}

function kaydiBitir() {
  const k = S.kay; S.kay = null; if (!k || k.satir.length < 5) return; const pid = [...new Set(k.satir.map(x => x[1]))], son = {}, sat = [];
  let sn = -1; for (const [t, p, v] of k.satir) { const s = Math.floor((t - k.t) / 500); if (s !== sn && sn >= 0) sat.push([(sn / 2).toFixed(1).replace('.', ','), ...pid.map(q => son[q] === undefined ? '' : fmt(q, son[q]))].join(';')); sn = s; son[p] = v; }
  const oz = pid.map(p => { const d = k.satir.filter(x => x[1] === p).map(x => x[2]); return [p, d.reduce((a, b) => Math.min(a, b)), d.reduce((a, b) => Math.max(a, b))]; });
  kaydet({ t: k.t, demo: S.demo, yol: { sure: Math.round((Date.now() - k.t) / 1000), oz, csv: 'Süre (sn);' + pid.map(p => PID[p][0] + ' (' + PID[p][1] + ')').join(';') + '\n' + sat.slice(0, 3600).join('\n') } }, 'Yol kaydı');
}
function raporMetni(r) {
  const s = ['206 TEŞHİS RAPORU', tarih(r.t) + (r.demo ? '  (DEMO, gerçek araç değil)' : ''), 'Peugeot 206+ 1.4 HDi' + (r.sasi ? '  Şasi: ' + r.sasi : ''), ''];
  if (r.yol) { s.push('Yol kaydı, ' + r.yol.sure + ' sn (en az / en çok)'); r.yol.oz.forEach(([p, a, b]) => s.push('- ' + PID[p][0] + ': ' + fmt(p, a) + ' / ' + fmt(p, b) + ' ' + PID[p][1])); return s.join('\n'); }
  const kk = (b, l) => { s.push(b + ': ' + (l === null ? 'beyin desteklemiyor' : l.length ? '' : 'yok')); (l || []).forEach(k => { const d = DTC.bul(k); s.push('- ' + k + ' ' + d.ad); if (d.bilinen) s.push('  Bakılacak: ' + d.kontrol.join('; ')); }); };
  kk('Kayıtlı arızalar', r.kod); kk('Bekleyen arızalar', r.bek); s.push('', 'Değerlendirme'); r.bul.forEach(b => s.push('- ' + b.bas + '. ' + b.acik));
  if (r.enj) {
    s.push('', 'Enjektörler (' + tarih(r.enj.t) + (r.enj.dogru ? '' : ', doğrulanmadı') + ')'); if (r.enj.neden) s.push('- ' + r.enj.neden);
    r.enj.l.forEach(x => s.push('- ' + x.no + '. silindir: ' + DZ(x.v) + ' mg, ' + x.durum + (x.acik ? '. ' + x.acik.trim() : '')));
    s.push('- Rail ölçülen / istenen: ' + Math.round(r.enj.x.rail) + ' / ' + Math.round(r.enj.x.railHedef) + ' bar'); if (r.enj.mazotIsi !== null) s.push('- Mazot sıcaklığı: ' + Math.round(r.enj.mazotIsi) + ' °C'); if (r.enj.x.surHata) s.push('- Sürücü hatası: ' + surHataMetni(r.enj.x.surHata));
    s.push('- Karşılaştırma: ' + r.enj.kanit.map(k => k.ad + ' ' + k.obd + '/' + k.psa).join(', '), '- Ham: ' + Object.keys(r.enj.ham).map(k => k + '=' + r.enj.ham[k]).join(' '));
  }
  if (r.kiz && r.kiz.y) s.push('', 'Kızdırma testi', '- ' + r.kiz.y[1] + '. ' + r.kiz.y[2]);
  s.push('', 'Ölçümler', '- Akü/şarj: ' + V(r.volt)); Object.keys(r.v).forEach(p => { if (!PID[p]) return; const y = durumYaz(p, r.v, r.volt); s.push('- ' + PID[p][0] + ': ' + fmt(p, r.v[p]) + ' ' + PID[p][1] + (y ? ' (' + y[1] + ')' : '')); }); const dm = dolum(r.v); if (dm) s.push('- Silindir dolumu (hesap): ' + Math.round(dm.oran) + ' %, ' + Math.round(dm.mg) + ' mg/strok (' + durumYaz('DOLUM', r.v)[1] + ')'); return s.join('\n');
}
async function paylas(ad, metin) {
  if (native) return yolla({ op: 'paylas', ad, metin });
  try { const f = new File([metin], ad, { type: 'text/plain' }); if (navigator.canShare && navigator.canShare({ files: [f] })) return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([metin], { type: 'text/plain' })); a.download = ad; a.click();
}

/* ---- Ekranlar ---- */
const IK = { durum: ['Durum', '<path d="M4 17a8.5 8.5 0 1 1 16 0M12 14l4-5"/><circle cx="12" cy="14" r="1.4"/>'], ariza: ['Arızalar', '<path d="M5 10h2l2-3h6v3h3v2h2v5h-2l-2 2H9l-2-3H5zM3 10v6M11 4h4"/>'], canli: ['Canlı', '<path d="M3 13h4l3-8 4 14 3-6h4"/>'], silindir: ['Silindir', '<path d="M10 3h4v5h-4zM8 8h8v4h-2v4l-2 5-2-5v-4H8z"/>'], aku: ['Akü', '<path d="M3 8h18v11H3zM6 8V5h3v3M15 8V5h3v3M6.5 13h4M8.5 11v4M14 13h4"/>'], kayit: ['Kayıtlar', '<path d="M6 3h9l4 4v14H6zM9 11h7M9 15h7"/>'] };
const isaret = ['✓', 'i', '!', '!'], bulHtml = l => l.map(b => `<div class="bul"><span class="im s${b.sev}" aria-hidden="true">${isaret[b.sev]}</span><div><h3>${esc(b.bas)}</h3><p class="soluk">${esc(b.acik)}</p></div></div>`).join('');
const ACL = { 1: 'Acil değil', 2: 'Yakında bak', 3: 'Bekletme' }, donuyor = () => `<div class="kutu" role="status"><span class="don"></span><span id="adim">${esc(S.adim)}</span></div>`;
const sir = l => [...l].sort((a, b) => DTC.bul(b).sev - DTC.bul(a).sev);
function kodHtml(k) { const d = DTC.bul(k); return `<details><summary><span class="kod">${k}</span><span class="acl a${d.sev}">${d.bilinen ? ACL[d.sev] : 'Bilinmiyor'}</span><span class="t">${esc(d.ad)}</span></summary><div class="ic"><p>${esc(d.ne)}</p>${d.bilinen && d.ozel ? '<p class="soluk kck">Üreticiye özel kod. Anlam, aynı motorun kod listesinden alındı; beyin markasına göre değişebilir.</p>' : ''}${d.sebep.length ? `<div><h3>Olası sebepler</h3><ul>${d.sebep.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}<div><h3>Sırayla bak</h3><ol>${d.kontrol.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div></div></details>`; }
function kadran() {
  const n = (v, r) => { const a = (150 + v / 6000 * 240) * Math.PI / 180; return [150 + r * Math.cos(a), 150 + r * Math.sin(a)]; }; let c = '';
  for (let i = 0; i <= 60; i += 2) { const b = i % 10 === 0, [x, y] = n(i * 100, 128), [q, w] = n(i * 100, b ? 111 : 119); c += `<line x1="${x}" y1="${y}" x2="${q}" y2="${w}" stroke="${i >= 48 ? '#e2372b' : '#1b2022'}" stroke-width="${b ? 4 : 2}"/>`; if (b) { const [e, f] = n(i * 100, 94); c += `<text x="${e}" y="${f + 8}" text-anchor="middle" font-size="23" font-weight="600">${i / 10}</text>`; } }
  return `<svg class="kad" viewBox="0 0 300 268" role="img" aria-label="Motor devri göstergesi"><clipPath id="kc"><rect width="300" height="262"/></clipPath><g clip-path="url(#kc)"><circle cx="150" cy="150" r="143" fill="#33424a"/><circle cx="150" cy="150" r="138" fill="#f1eee3"/></g>${c}<g id="ibre" style="transform-origin:150px 150px;transition:transform .25s ease-out"><path d="M144 150 148 44h4l4 106z" fill="#e2372b"/></g><circle cx="150" cy="150" r="17" fill="#1b2022"/><text id="dvr" x="150" y="219" text-anchor="middle" font-size="34" font-weight="700">–</text><text x="150" y="241" text-anchor="middle" font-size="14">devir/dakika</text></svg>`;
}
const olcHtml = p => `<div class="ol"><span class="ad">${PID[p][0]}</span><span class="dg" data-p="${p}">–</span> <span class="br">${PID[p][1]}</span><span class="dy" data-d="${p}"></span></div>`;
const baglanHtml = () => `<div class="yigin">${S.hata ? `<div class="uy k" role="alert">${esc(S.hata)}</div>` : ''}<div class="kutu yigin"><h2>Arabaya bağlan</h2><ol style="margin:0;padding-left:22px" class="dizi"><li>Adaptör OBD soketinde takılı olsun, kontağı aç.</li><li>iPhone Ayarlar > Wi-Fi’dan adaptörün ağına gir. Adı genelde WiFi_OBDII gibidir.</li><li>Buraya dön ve Bağlan’a bas.</li></ol>${native ? '<button class="ana" data-a="baglan">Bağlan</button>' : '<div class="uy">Bu sayfa önizleme. Gerçek arabaya bağlanmak iPhone uygulamasında çalışır; burada demo arabayı deneyebilirsin.</div>'}<button class="${native ? 'yan' : 'ana'}" data-a="demo">Demo arabayla dene</button></div></div>`;
const EKR = {
  durum() {
    const o = S.elm.olcumler(), g = ['05', '23', '0B', '0D'].filter(p => o.includes(p)).slice(0, 3); let h = '<div class="yigin">' + (o.includes('0C') ? kadran() : '') + `<div class="olc">${g.map(olcHtml).join('')}<div class="ol"><span class="ad">Akü / şarj</span><span class="dg" id="vlt">–</span><span class="dy" data-d="V"></span></div></div>`;
    h += S.is === 'muayene' ? donuyor() : `<button class="ana" data-a="muayene">Tam kontrol yap</button>`;
    if (S.rap && S.is !== 'muayene') { const n = S.rap.kod.length + (S.rap.bek || []).filter(k => !S.rap.kod.includes(k)).length; h += `<div class="kutu"><h2 style="margin-bottom:14px">${n ? n + ' arıza kodu var' : 'Kayıtlı arıza yok'}</h2>${bulHtml(S.rap.bul)}</div><div class="iki">${n ? '<button class="yan" data-s="ariza">Arızaları gör</button>' : ''}<button class="yan" data-a="paylasSon">Raporu gönder</button></div>`; }
    return h + `<button class="yan" data-a="kes">Bağlantıyı kes</button></div>`;
  },
  ariza() {
    let h = '<div class="yigin">'; if (S.is === 'oku' || S.is === 'sil' || S.is === 'muayene') return h + donuyor() + '</div>';
    if (!S.kod) return h + `<div class="kutu yigin"><h2>Arıza kodlarını oku</h2><p class="soluk">Motor beynindeki kayıtlı ve bekleyen kodlar okunur. Okumak hiçbir şeyi değiştirmez.</p><button class="ana" data-a="oku">Kodları oku</button></div></div>`;
    if (S.haz && S.haz.lamba) h += '<div class="uy">Motor arıza lambası şu an yanıyor.</div>';
    h += `<h2>${S.kod.length ? 'Kayıtlı arızalar' : 'Kayıtlı arıza yok'}</h2><div class="dizi">${sir(S.kod).map(kodHtml).join('')}</div>`;
    const y = (S.bek || []).filter(k => !S.kod.includes(k)); if (y.length) h += `<div><h2>Bekleyen arızalar</h2><p class="soluk">Bir kez görülmüş, henüz kesinleşmemiş.</p></div><div class="dizi">${sir(y).map(kodHtml).join('')}</div>`;
    if (S.don) h += `<div class="kutu"><h2>${S.don.kod} oluştuğu anda</h2><table style="margin-top:8px">${Object.keys(S.don.deger).map(p => `<tr><td class="soluk">${PID[p][0]}</td><td>${fmt(p, S.don.deger[p])} ${PID[p][1]}</td></tr>`).join('')}</table></div>`;
    if (S.haz && S.haz.testler.length) h += `<div class="kutu"><h2>Beynin kendi testleri</h2><table style="margin-top:8px">${S.haz.testler.map(t => `<tr><td class="soluk">${t.ad}</td><td>${t.tamam ? 'Tamam' : 'Henüz bitmedi'}</td></tr>`).join('')}</table></div>`;
    return h + `<div class="${S.kod.length || y.length ? 'iki' : ''}"><button class="yan" data-a="oku">Yeniden oku</button>${S.kod.length || y.length ? '<button class="yan teh" data-a="silSor">Kodları sil</button>' : ''}</div></div>`;
  },
  canli() {
    const o = S.elm.olcumler(); if (S.is) return '<div class="yigin">' + donuyor() + '</div>';
    return `<div class="yigin"><div><h2 id="gAd">${PID[S.sec][0]}</h2><p class="soluk kck">Grafiği değiştirmek için bir değere dokun.</p><p class="kck" id="enaz"></p></div><canvas id="grf" role="img" aria-label="Seçili değerin grafiği"></canvas><button class="${S.kay ? 'ana' : 'yan'}" data-a="kayitAc">${S.kay ? 'Kaydı bitir' : 'Yol kaydı başlat'}</button>${S.kay ? '<p class="soluk kck">Kayıt sürüyor. Sürerken telefona bakma; durunca bitir.</p>' : ''}<div class="olc">${o.map(p => `<button class="ol" data-g="${p}" aria-pressed="${p === S.sec}"${p === S.sec ? ' style="box-shadow:inset 0 0 0 2px var(--amber)"' : ''}><span class="ad">${PID[p][0]}</span><span class="dg" data-p="${p}">–</span> <span class="br">${PID[p][1]}</span><span class="cb" style="display:block"><i data-c="${p}"></i></span><span class="dy" data-d="${p}"></span></button>`).join('')}<div class="ol"><span class="ad">Akü / şarj</span><span class="dg" id="vlt">–</span><span class="dy" data-d="V"></span></div>${['0C', '10', '0B', '0F'].every(p => o.includes(p)) ? '<div class="ol"><span class="ad">Silindir dolumu (hesap)</span><span class="dg" id="dlm">–</span> <span class="br" id="dlmg">%</span><span class="dy" data-d="DOLUM"></span></div>' : ''}</div><p class="soluk kck">Dolum: silindire giren temiz havanın, girebilecek en çok havaya oranı. EGR açılınca düşer. Motor ısındıktan sonra rölantide hiç düşmüyorsa EGR açılmıyor olabilir.</p></div>`;
  },
  silindir() {
    if (S.is && S.is !== 'kiz') return '<div class="yigin">' + donuyor() + (S.is === 'tara' ? '<button class="yan" data-a="taraDur">Taramayı durdur</button>' : '') + '</div>'; const k = S.kiz, e = S.enj;
    if (k && k.asama !== 'bitti') return `<div class="yigin"><div class="kutu yigin" style="text-align:center"><h2 role="status">${k.asama === 'kapat' ? 'Kontağı kapat ve bekle' : k.asama === 'sor' ? 'Kontak açık kalsın, beyne soruluyor' : 'Şimdi kontağı aç, marşa BASMA'}</h2><p id="kizV" style="font-size:46px;font-weight:700;font-variant-numeric:tabular-nums">–</p><p class="soluk" id="kizK"></p></div>${k.asama === 'ac' ? '<canvas id="kizG" role="img" aria-label="Voltaj grafiği"></canvas>' : ''}<button class="yan" data-a="kizDur">Testi durdur</button></div>`;
    const kodlar = [...S.kod || [], ...S.bek || []], bk = [1, 2, 3, 4].map(n => [n, silindirKod(kodlar, n, ['kizdirma'], DTC)]).filter(x => x[1].length), rk = [...new Set(kodlar)].filter(c => DTC.M[c] && DTC.M[c].konu === 'kizdirma' && !/^\d\. silindir/.test(DTC.M[c].ad));
    let h = '<div class="yigin"><h2>Enjektörler</h2>'; if (S.enjHata) h += `<div class="uy k">${esc(S.enjHata)}</div>`;
    if (e && e.acik) h += `${e.dogru ? '' : `<div class="uy">Peugeot kaydı standart OBD değerleriyle tutmadı (${esc(e.kanit.map(x => x.ad + ' ' + x.obd + ' / ' + x.psa).join(', '))}). Değerler yanlış olabilir. Raporu gönder, düzeltelim.</div>`}<p class="soluk" id="enN" role="status"></p><div class="kutu">${[1, 2, 3, 4].map(n => `<div class="enj"><b>${n}</b><div><div class="ub"><span id="enD${n}">–</span><span><b id="enV${n}">–</b> <span class="soluk kck">mg</span></span></div><div class="cu"><i id="enC${n}"></i></div><p class="soluk kck" id="enA${n}"></p></div></div>`).join('')}</div><p class="soluk kck">1. silindir şanzıman tarafındadır. Artı: beyin ek mazot veriyor. Eksi: kısıyor. 2’ye kadar olağan.</p><div class="kutu"><table>${[['Püskürtülen mazot', 'enM'], ['Rail ölçülen / istenen', 'enR'], ['Mazot sıcaklığı', 'enT'], ['Enjektör sürücüsü (beynin durum bilgisi)', 'enS'], ['Kızdırma rölesi komutu', 'enK']].map(x => `<tr><td class="soluk">${x[0]}</td><td id="${x[1]}">–</td></tr>`).join('')}</table></div><button class="yan" data-a="enjGonder">Raporu gönder</button>`;
    else h += `<div class="kutu yigin"><p class="soluk">Beynin her silindire yaptığı mazot düzeltmesi anlık okunur. Hiçbir şey değiştirilmez. Motor sıcak ve rölantide olsun.</p><button class="ana" data-a="enjAc">Enjektörleri oku</button>${S.enjHata ? '<button class="yan" data-a="logGonder">Haberleşme kaydını gönder</button>' : ''}</div>` + (S.enjHata || S.tarama ? `<div class="kutu yigin"><h3>Beyin taraması</h3><p class="soluk">${S.tarama ? 'Tarama bitti, açılan kayıt: ' + S.taraN + '. Dosyayı gönder, enjektör değerlerinin yeri oradan bulunur.' : 'Beynin hangi kayıtları açtığı tek tek sorulur, yalnız okuma yapılır. Araç dururken, motor rölantide çalışırken yap. 1–3 dakika sürer.'}</p>${S.tarama ? '<button class="ana" data-a="taraGonder">Tarama dosyasını gönder</button>' : ''}<button class="${S.tarama ? 'yan' : 'ana'}" data-a="tara">${S.tarama ? 'Yeniden tara' : 'Beyni tara'}</button></div>` : '');
    h += '<h2>Kızdırma bujileri</h2>'; if (k) { const y = kizYorum(k); h += `<div class="kutu">${bulHtml([{ sev: y[0], bas: y[1], acik: y[2] }])}</div><canvas id="kizG" role="img" aria-label="Voltaj grafiği"></canvas>`; }
    const bl = [...bk.map(x => ({ sev: 2, bas: x[0] + '. silindir bujisi: ' + x[1].join(', '), acik: 'Beyin bu bujide hata kaydetmiş.' })), ...rk.map(c => ({ sev: 2, bas: c + ' ' + DTC.M[c].ad, acik: 'Röle, sigorta, kablo ya da bujilerin kendisi olabilir.' }))]; if (bl.length) h += `<div class="kutu">${bulHtml(bl)}</div>`;
    return h + `<div class="kutu yigin"><p class="soluk">Beyin bujileri tek tek ölçmez, yalnız röleyi bilir. Bu test, kontak açılınca bujilerin çektiği akımı akü voltajından yakalar.</p><ol style="margin:0;padding-left:22px"><li>Motor soğuk olsun, en iyisi sabah.</li><li>“Kontağı kapat” deyince kapat, bekle.</li><li>“Kontağı aç” deyince aç, marşa basma.</li></ol><button class="ana" data-a="kizTest" ${S.is ? 'disabled' : ''}>${k ? 'Testi tekrarla' : 'Kızdırma testini başlat'}</button></div></div>`;
  },
  aku() {
    const a = S.aku; if (!a) return `<div class="yigin"><div class="kutu yigin"><h2>Akü, marş ve şarj testi</h2><p class="soluk">Akü beklerken, marşta ve motor çalışırken ölçülür.</p><ol style="margin:0;padding-left:22px"><li>Araç boşta, el freni çekili olsun.</li><li>Motor kapalı, kontak açık olsun.</li><li>Uygulama “Marşa bas” deyince çalıştır.</li></ol><button class="ana" data-a="aku" ${S.is ? 'disabled' : ''}>Testi başlat</button></div><p class="soluk kck">Voltajı adaptör ölçer, 0,2–0,3 V yanılabilir. Şüphede multimetreyle doğrula.</p></div>`;
    if (a.asama === 'bitti') return `<div class="yigin"><div class="kutu">${bulHtml(akuYorum(a))}</div><canvas id="akuG" role="img" aria-label="Voltaj grafiği"></canvas><button class="ana" data-a="aku">Tekrar yap</button></div>`;
    if (a.asama === 'yok') return `<div class="yigin"><div class="uy">Marş algılanmadı. Kontağı açık bırakıp testi yeniden başlat.</div><button class="ana" data-a="aku">Tekrar yap</button></div>`;
    return `<div class="yigin"><div class="kutu yigin" style="text-align:center"><h2 role="status">${{ dinlen: 'Bekle, akü ölçülüyor', mars: 'Şimdi marşa bas', sarj: 'Motor çalışsın, şarj ölçülüyor' }[a.asama]}</h2><p id="akuV" style="font-size:46px;font-weight:700;font-variant-numeric:tabular-nums">–</p></div><canvas id="akuG"></canvas><button class="yan" data-a="akuDur">Testi durdur</button></div>`;
  },
  kayit() {
    if (!kayitlar.length) return '<div class="kutu yigin"><h2>Henüz kayıt yok</h2><p class="soluk">Tam kontrol, silme öncesi kodlar ve yol kayıtları burada birikir. İnternet gerekmez, telefonunda kalır.</p></div>';
    return `<div class="dizi">${kayitlar.map((r, i) => `<button class="kutu" data-k="${i}"><h3>${esc(r.ad)}${r.demo ? ' (demo)' : ''}</h3><p class="soluk">${tarih(r.t)}, ${r.yol ? r.yol.sure + ' sn' : r.kod.length ? esc(r.kod.join(', ')) : 'kayıtlı arıza yok'}</p></button>`).join('')}</div>`;
  }
};
function ciz() {
  const m = $('#m'), y = m.scrollTop, ayni = m.dataset.s === S.sek; m.dataset.s = S.sek;
  m.innerHTML = S.sek === 'kayit' ? EKR.kayit() : S.hal === 'baglaniyor' ? `<div class="yigin">${donuyor()}<button class="yan" data-a="kes">Vazgeç</button></div>` : S.hal === 'bagli' ? EKR[S.sek]() : baglanHtml();
  m.scrollTop = ayni ? y : 0; const n = S.kod ? new Set([...S.kod, ...S.bek || []]).size : 0;
  $('#n').innerHTML = Object.keys(IK).map(k => `<button data-s="${k}"${k === S.sek ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${IK[k][1]}</svg>${IK[k][0]}${k === 'ariza' && n ? `<span class="say" aria-label="${n} kod">${n}</span>` : ''}</button>`).join('');
  ustYaz(); guncelle(); enjYaz(); if (S.kiz && $('#kizG') && S.kiz.bas) grafik($('#kizG'), S.kiz.iz, Math.floor(S.kiz.bas) - 2, Math.floor(S.kiz.bas) + 1); if (S.aku && $('#akuG')) grafik($('#akuG'), S.aku.iz, 7, 16);
}
function enjYaz() {
  const e = S.enj, r = enjSonuc(), y = (i, t) => { const n = $('#' + i); if (n && n.textContent !== t) n.textContent = t; }; if (!r || !e.x || !$('#enN')) return; const x = e.x;
  y('enN', r.neden || 'Rölantide, karar güncel.'); r.l.forEach(s => {
    const v = x.duz[s.no - 1], c = $('#enC' + s.no), d = $('#enD' + s.no); y('enV' + s.no, DZ(v)); y('enD' + s.no, s.durum); d.className = 'a' + (s.sev || 0); y('enA' + s.no, s.acik.trim());
    const g = Math.min(1, Math.abs(v) / 6) * 50; c.style.left = (v < 0 ? 50 - g : 50) + '%'; c.style.width = g + '%'; c.style.background = ['var(--iyi)', 'var(--soluk)', 'var(--amber)', 'var(--kotu)'][s.sev]; });
  y('enM', x.mazot.toFixed(1).replace('.', ',') + ' mg'); y('enR', Math.round(x.rail) + ' / ' + Math.round(x.railHedef) + ' bar'); y('enS', x.surHata ? surHataMetni(x.surHata) || 'kod ' + x.surHata : 'Hata yok');
  const m = e.C4 && e.C4.mazotIsi; y('enT', e.yok.C4 ? 'okunamıyor' : !e.C4 ? '–' : Math.round(m) + ' °C' + (m < -35 || m > 120 ? ' (sensör hatalı)' : '')); y('enK', e.yok.C7 ? 'okunamıyor' : !e.C7 ? '–' : e.C7.role ? 'Çekili' : 'Bırakık');
}
function guncelle() {
  document.querySelectorAll('[data-p]').forEach(e => { e.textContent = fmt(e.dataset.p, S.v[e.dataset.p]); });
  document.querySelectorAll('[data-c]').forEach(e => { const p = PID[e.dataset.c], v = S.v[e.dataset.c]; e.style.transform = `scaleX(${v === undefined ? 0 : Math.max(0, Math.min(1, (v - p[4]) / (p[5] - p[4])))})`; });
  const i = $('#ibre'); if (i) { const d = S.v['0C'] || 0; i.style.transform = `rotate(${-120 + Math.min(6000, d) / 6000 * 240}deg)`; $('#dvr').textContent = fmt('0C', S.v['0C']); }
  document.querySelectorAll('[data-d]').forEach(e => { const y = durumYaz(e.dataset.d, S.v, S.volt), m = y ? y[1] : ''; if (e.textContent !== m) e.textContent = m; e.className = 'dy' + (y ? ' d' + y[0] : ''); });
  const dl = $('#dlm'); if (dl) { const d = dolum(S.v); dl.textContent = d ? Math.round(d.oran) : '–'; $('#dlmg').textContent = d ? '%, ' + Math.round(d.mg) + ' mg' : '%'; }
  const ez = $('#enaz'), gz = S.gec[S.sec]; if (ez && gz && gz.length > 1) { const d = gz.map(x => x[1]); ez.textContent = 'En az ' + fmt(S.sec, Math.min(...d)) + ', en çok ' + fmt(S.sec, Math.max(...d)) + ' ' + PID[S.sec][1]; }
  if ($('#vlt')) $('#vlt').textContent = V(S.volt); const c = $('#grf'); if (c) grafik(c, S.gec[S.sec] || []);
}
function grafik(c, iz, alt, ust) {
  const k = devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight; if (!W) return; if (c.width !== W * k) { c.width = W * k; c.height = H * k; } const x = c.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W, H); x.font = '12px -apple-system,system-ui,sans-serif';
  if (iz.length < 2) { x.fillStyle = '#a3b2b5'; x.fillText('Veri bekleniyor', 14, 24); return; }
  if (alt === undefined) { const son = iz[iz.length - 1][0]; iz = iz.filter(p => p[0] > son - 60000); const d = iz.map(p => p[1]); alt = Math.min(...d); ust = Math.max(...d); const b = Math.max((ust - alt) * .12, Math.abs(ust) * .02, .5); alt -= b; ust += b; }
  const t0 = iz[0][0], t1 = iz[iz.length - 1][0], X = t => 50 + (t - t0) / Math.max(1, t1 - t0) * (W - 62), Y = v => 12 + (1 - (v - alt) / (ust - alt)) * (H - 36);
  x.strokeStyle = '#33424a'; x.fillStyle = '#a3b2b5'; x.lineWidth = 1; for (let i = 0; i < 4; i++) { const v = alt + (ust - alt) * i / 3, y = Y(v); x.beginPath(); x.moveTo(50, y); x.lineTo(W - 12, y); x.stroke(); x.fillText(Math.abs(ust - alt) < 12 ? v.toFixed(1).replace('.', ',') : Math.round(v), 8, y + 4); }
  x.textAlign = 'right'; x.fillText('son ' + Math.round((t1 - t0) / 1000) + ' sn', W - 12, H - 7); x.textAlign = 'left'; x.strokeStyle = '#ffb43a'; x.lineWidth = 2.2; x.lineJoin = 'round'; x.beginPath(); iz.forEach((p, i) => i ? x.lineTo(X(p[0]), Y(p[1])) : x.moveTo(X(p[0]), Y(p[1]))); x.stroke();
}
function pencere(h) { $('#di').innerHTML = h; if (!$('#d').open) $('#d').showModal(); $('#d').scrollTop = 0; }
const mesaj = (b, t) => pencere(`<h2>${esc(b)}</h2><p>${esc(t)}</p><button class="ana" data-a="kapat">Tamam</button>`);
function ayarAc() {
  const kilit = S.hal !== 'yok' ? 'disabled' : '';
  pencere(`<h2>Ayarlar</h2>${kilit ? '<p class="soluk">Değiştirmek için önce bağlantıyı kes.</p>' : ''}<div class="iki"><label>Adaptör adresi<input id="aH" value="${esc(ayar.host)}" inputmode="decimal" ${kilit}></label><label>Port<input id="aP" value="${esc(ayar.port)}" inputmode="numeric" ${kilit}></label></div><label>Protokol<select id="aR" ${kilit}>${[['oto', 'Otomatik (önce 206+)'], ['5', 'KWP hızlı başlatma'], ['4', 'KWP yavaş başlatma'], ['3', 'ISO 9141'], ['6', 'CAN 500k']].map(x => `<option value="${x[0]}"${ayar.protokol === x[0] ? ' selected' : ''}>${x[1]}</option>`).join('')}</select></label>${kilit ? '' : '<button class="ana" data-a="ayarKaydet">Kaydet</button>'}${S.hal === 'bagli' ? '<button class="yan" data-a="uzman">Uzman ekranı</button>' : ''}<button class="yan" data-a="logGonder" ${gunluk.length ? '' : 'disabled'}>Haberleşme kaydını gönder</button><button class="yan" data-a="kapat">Kapat</button>`);
}
const E = {
  baglan: () => baglan(false), demo: () => baglan(true), kes: () => kopar(), muayene, oku, silSor, sil() { $('#d').close(); sil(); }, kapat: () => $('#d').close(), aku: () => { S.aku = null; akuTest(); }, akuDur() { S.aku = null; }, enjAc, tara, taraDur() { S.taraDur = true; adim('Durduruluyor'); }, taraGonder: () => paylas('206_tarama.txt', S.tarama), kizTest, kizDur() { S.kiz = null; }, enjGonder: () => paylas('206_enjektor.txt', raporMetni(raporYap())),
  paylasSon: () => paylas('206_rapor.txt', raporMetni(S.rap)), logGonder: () => paylas('206_haberlesme.txt', gunluk.join('\n')),
  kayitAc() { if (S.kay) { kaydiBitir(); ciz(); mesaj('Kayıt bitti', 'Kayıtlar bölümünde bulabilirsin.'); } else { S.kay = { t: Date.now(), satir: [] }; ciz(); } },
  ayarKaydet() { const h = $('#aH').value.trim().replace(/,/g, '.'), p = +$('#aP').value; if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(h) || !(p > 0 && p < 65536)) return mesaj('Adres hatalı', 'Örnek: 192.168.0.10 ve port 35000'); Object.assign(ayar, { host: h, port: p, protokol: $('#aR').value }); depo.koy('ayar', ayar); $('#d').close(); },
  uzman() { pencere(`<h2>Uzman ekranı</h2><p class="soluk">Ham komut gönderir. Yalnız okuma komutları açıktır.</p><label>Komut<input id="uK" autocapitalize="characters" autocomplete="off" autocorrect="off" placeholder="0100 veya ATRV"></label><button class="ana" data-a="uzGonder">Gönder</button><pre id="uC">Cevap burada görünür</pre><button class="yan" data-a="kapat">Kapat</button>`); },
  async uzGonder() { const c = $('#uK').value.trim().toUpperCase(), y = t => { const e = $('#uC'); if (e) e.textContent = t; }; if (!c || !S.elm) return; if (!guvenliMi(c)) return y(c.startsWith('04') || c.startsWith('14') ? 'Silme buradan yapılmaz. Arızalar bölümünü kullan.' : 'Bu komut kapalı; beyne yazabilir veya ayar bozabilir.'); y('Bekleniyor'); try { y('> ' + c + '\n' + (await S.elm.komut(c, 8000)).replace(/[\r\n]+/g, '\n').trim()); } catch (e) { y(hataMetni(e)); } },
  kSil(b) { kayitlar.splice(+b.dataset.i, 1); depo.koy('kayit', kayitlar); $('#d').close(); ciz(); }, kGonder(b) { const r = kayitlar[+b.dataset.i]; paylas('206_' + new Date(r.t).toISOString().slice(0, 10) + (r.yol ? '_yol.csv' : '_rapor.txt'), r.yol ? '\ufeff' + r.yol.csv : raporMetni(r)); }
};
document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
  if (b.id === 'ayarBtn') ayarAc(); else if (d.s) { S.sek = d.s; ciz(); } else if (d.g) { S.sec = d.g; ciz(); } else if (d.k) pencere(`<h2>${esc(kayitlar[d.k].ad)}</h2><pre style="max-height:50dvh">${esc(raporMetni(kayitlar[d.k]))}</pre><button class="ana" data-a="kGonder" data-i="${d.k}">Gönder</button><button class="yan" data-a="kSil" data-i="${d.k}">Kaydı sil</button><button class="yan" data-a="kapat">Kapat</button>`); else if (d.a) E[d.a](b);
});
window.__test = S; ciz();
})();
