/* 206 Teshis - ELM327 ve OBD cekirdegi. Arayuzden bagimsizdir, Node'da test edilir. */
(function (g) {
'use strict';
const hex2 = n => n.toString(16).toUpperCase().padStart(2, '0');
class ObdError extends Error { constructor(kod, msg) { super(msg || kod); this.kod = kod; } }

const HATA = [
  [/UNABLE TO CONNECT/, 'ECU_YOK'], [/BUS INIT.*ERROR|BUSINIT.*ERROR/, 'ECU_YOK'], [/NO ?DATA/, 'VERI_YOK'],
  [/STOPPED/, 'KESILDI'], [/CAN ?ERROR|BUS ?ERROR|FB ?ERROR|BUS ?BUSY/, 'HAT'], [/DATA ?ERROR|<RX/, 'BOZUK'],
  [/BUFFER ?FULL/, 'BOZUK'], [/LV ?RESET|LP ?ALERT/, 'VOLTAJ'], [/ACT ?ALERT/, 'KESILDI'], [/^\?$/, 'BILINMEYEN'], [/^ERR/, 'HAT']
];
const ACIKLA = {
  ECU_YOK: 'Motor beyni cevap vermiyor. Kontağı aç (2. konum, gösterge ışıkları yansın) ve tekrar dene.',
  VERI_YOK: 'Beyin bu soruya cevap vermedi.', KESILDI: 'Sorgu yarıda kesildi.',
  HAT: 'Araç hattında hata var. Adaptörü çıkarıp sıkıca yeniden tak.', BOZUK: 'Gelen veri bozuk, tekrar dene.',
  VOLTAJ: 'Adaptöre gelen voltaj düştü. Aküyü kontrol et.', BILINMEYEN: 'Adaptör bu komutu tanımıyor.',
  ZAMAN: 'Adaptör zamanında cevap vermedi.', KOPTU: 'Adaptörle bağlantı koptu.',
  AG: 'Adaptöre ulaşılamadı. iPhone’un Wi-Fi ayarından OBD ağına bağlı olduğunu kontrol et.',
  ADAPTOR: 'Bağlanıldı ama karşıdaki cihaz ELM327 gibi cevap vermiyor. Adres ve portu kontrol et.',
  RED: 'Beyin bu isteği reddetti.', MOTOR_ACIK: 'Motor çalışıyor. Silmek için motoru durdur, kontağı açık bırak.',
  YASAK: 'Bu komut kapalı.',
  PSA_YOK: 'Beyin, Peugeot’ya özel enjektör verisini bu adaptör üzerinden vermedi. Normal arıza okuma etkilenmez.'
};

function ayikla(ham, cmd) {
  return ham.replace(/\0/g, '').toUpperCase().split(/[\r\n]+/).map(s => s.trim())
    .filter(s => s && s.replace(/ /g, '') !== cmd.replace(/ /g, ''));
}
/* Ham metni mesaj listesine cevirir. KWP/ISO: her satir bir mesaj. CAN: "0:" "1:" satirlari birlestirilir. */
function mesajlar(ham, cmd) {
  const out = []; let cok = null, uz = 0, hata = null;
  const bitir = () => { if (cok) { out.push(uz ? cok.slice(0, uz) : cok); cok = null; uz = 0; } };
  for (let s of ayikla(ham, cmd)) {
    s = s.replace(/^SEARCHING\.*/, '').replace(/^BUS ?INIT: ?\.*(OK)?(?!.*ERROR)/, '').trim();
    if (!s) continue;
    const h = HATA.find(x => x[0].test(s)); if (h) { hata = hata || h[1]; continue; }
    const t = s.replace(/ /g, ''); let m;
    if (/^[0-9A-F]{3}$/.test(t)) { bitir(); uz = parseInt(t, 16); cok = []; continue; }
    if ((m = t.match(/^([0-9A-F]):([0-9A-F]*)$/))) { if (!cok) cok = []; cok.push(...bayt(m[2])); continue; }
    if (/^([0-9A-F]{2})+$/.test(t)) { bitir(); out.push(bayt(t)); }
  }
  bitir();
  return { list: out, hata };
}
const bayt = t => (t.match(/../g) || []).map(x => parseInt(x, 16));

function dtcCoz(a, b) { return 'PCBU'[a >> 6] + ((a >> 4) & 3) + (a & 15).toString(16).toUpperCase() + hex2(b); }
function dtcListe(list, servis, can) {
  const r = [];
  for (const m of list) {
    if (m[0] !== servis + 0x40) continue;
    let d = m.slice(1); if (can) d = d.slice(1, 1 + d[0] * 2);
    for (let i = 0; i + 1 < d.length; i += 2) if (d[i] || d[i + 1]) { const k = dtcCoz(d[i], d[i + 1]); if (!r.includes(k)) r.push(k); }
  }
  return r;
}

/* pid: [ad, birim, bayt sayisi, formul, alt, ust, ondalik] */
const s16 = (a, b) => { const v = a * 256 + b; return v > 32767 ? v - 65536 : v; };
const PID = {
  '04': ['Motor yükü', '%', 1, a => a * 100 / 255, 0, 100, 0],
  '05': ['Motor suyu sıcaklığı', '°C', 1, a => a - 40, -40, 130, 0],
  '0A': ['Yakıt basıncı (alçak)', 'kPa', 1, a => a * 3, 0, 765, 0],
  '0B': ['Emme manifold basıncı', 'kPa', 1, a => a, 0, 255, 0],
  '0C': ['Motor devri', 'd/dk', 2, (a, b) => (a * 256 + b) / 4, 0, 6000, 0],
  '0D': ['Hız', 'km/s', 1, a => a, 0, 200, 0],
  '0F': ['Emme havası sıcaklığı', '°C', 1, a => a - 40, -40, 120, 0],
  '10': ['Hava kütlesi (MAF)', 'g/sn', 2, (a, b) => (a * 256 + b) / 100, 0, 150, 1],
  '11': ['Kelebek konumu', '%', 1, a => a * 100 / 255, 0, 100, 0],
  '1F': ['Çalışma süresi', 'sn', 2, (a, b) => a * 256 + b, 0, 65535, 0],
  '21': ['Arıza lambasıyla gidilen', 'km', 2, (a, b) => a * 256 + b, 0, 65535, 0],
  '23': ['Rail (mazot) basıncı', 'bar', 2, (a, b) => (a * 256 + b) / 10, 0, 1800, 0],
  '2C': ['EGR komutu', '%', 1, a => a * 100 / 255, 0, 100, 0],
  '2D': ['EGR sapması', '%', 1, a => a * 100 / 128 - 100, -100, 100, 0],
  '2F': ['Yakıt seviyesi', '%', 1, a => a * 100 / 255, 0, 100, 0],
  '30': ['Silmeden beri ısınma sayısı', 'kez', 1, a => a, 0, 255, 0],
  '31': ['Silmeden beri yol', 'km', 2, (a, b) => a * 256 + b, 0, 65535, 0],
  '33': ['Hava basıncı', 'kPa', 1, a => a, 50, 110, 0],
  '42': ['Beyin besleme voltajı', 'V', 2, (a, b) => (a * 256 + b) / 1000, 8, 16, 1],
  '46': ['Dış hava sıcaklığı', '°C', 1, a => a - 40, -40, 60, 0],
  '49': ['Gaz pedalı D', '%', 1, a => a * 100 / 255, 0, 100, 0],
  '4A': ['Gaz pedalı E', '%', 1, a => a * 100 / 255, 0, 100, 0],
  '4D': ['Arıza lambasıyla süre', 'dk', 2, (a, b) => a * 256 + b, 0, 65535, 0],
  '4E': ['Silmeden beri süre', 'dk', 2, (a, b) => a * 256 + b, 0, 65535, 0],
  '59': ['Rail basıncı (mutlak)', 'bar', 2, (a, b) => (a * 256 + b) / 10, 0, 1800, 0],
  '5C': ['Motor yağı sıcaklığı', '°C', 1, a => a - 40, -40, 160, 0],
  '5E': ['Yakıt tüketimi', 'L/sa', 2, (a, b) => (a * 256 + b) / 20, 0, 60, 1]
};
function pidCoz(pid, d) { const p = PID[pid]; if (!p || d.length < p[2]) return null; return p[3](...d); }

function hazirlik(d) { // 0101
  const [A, B, C, D] = d, t = [];
  const ekle = (ad, var_, eksik) => { if (var_) t.push({ ad, tamam: !eksik }); };
  ekle('Ateşleme/yanma', B & 1, B & 16); ekle('Yakıt sistemi', B & 2, B & 32); ekle('Genel parçalar', B & 4, B & 64);
  const dizel = !!(B & 8);
  (dizel ? ['NMHC katalizör', 'NOx sistemi', null, 'Turbo basıncı', null, 'Egzoz sensörü', 'Partikül filtresi', 'EGR sistemi']
         : ['Katalizör', 'Isıtmalı katalizör', 'Yakıt buharı', 'İkincil hava', null, 'Oksijen sensörü', 'Oksijen ısıtıcı', 'EGR sistemi'])
    .forEach((ad, i) => ad && ekle(ad, C & (1 << i), D & (1 << i)));
  return { lamba: !!(A & 128), adet: A & 127, dizel, testler: t };
}

/* ---- Peugeot'ya ozel motor kayitlari (Bosch EDC16, 1.4 HDi DV4) ----
   Kaynak: github.com/prototux/PSA-RE, diag/AEE2001.full/CMM/EDC16C3DV4. Yalniz okuma (21 xx).
   Belgedeki n. bayt = d[n-1]; d, "61 xx" sonrasidir. */
const HAZIRLIK = ['ATL0', 'ATS0', 'ATH0', 'ATAT1', 'ATST64'];
const PSA_UZ = { C8: 17, C7: 15, C5: 4, C4: 22 };
const PSA = {
  C8: d => ({ devir: d[0] * 32.1255, rail: d[1] * 7.8431, mazot: d[3] * 0.3922, surHata: d[8], duz: [10, 11, 12, 13].map(i => d[i] * 0.0471 - 6), railHedef: d[16] * 7.8431 }),
  C7: d => ({ devir: d[0] * 32.1255, aku: d[1] * 0.1004, egrKomut: d[13] * 0.3922, role: !!(d[14] & 1) }),
  C5: d => ({ su: d[3] * 0.9961 - 40 }),
  C4: d => ({ mazotIsi: d[21] * 0.9961 - 40 })
};
const SUR_HATA = [[1, 'sürme voltajı yüksek'], [2, 'sürme voltajı düşük'], [4, 'sürme akımı düşük'], [8, 'sürme akımı yüksek'], [16, 'sürme süresi kısa'], [64, 'püskürtme dışında akım var'], [128, 'sürme süresi uzun']];
const surHataMetni = b => SUR_HATA.filter(x => b & x[0]).map(x => x[1]).join(', ');
/* Beyne ulasma yollari, en zararsizdan baslar. 82 10 F1: 2 baytlik istek, hedef motor beyni, gonderen cihaz. */
const YOL_K = [
  { ad: 'ortak', kur: [] },
  { ad: 'adres10', kur: ['ATSH8210F1'] },
  { ad: 'adres10-hizli', kur: ['ATPC', 'ATSP5', 'ATSH8210F1'] },
  { ad: 'adres10-yavas', kur: ['ATPC', 'ATSP4', 'ATIIA10', 'ATSH8210F1'] },
  { ad: 'can500', kur: ['ATPC', 'ATSP6', 'ATSH6A8', 'ATCRA688', 'ATFCSH6A8', 'ATFCSD300000', 'ATFCSM1'], ilk: '81' }
];
const YOL_CAN = [{ ad: 'can', kur: ['ATSH6A8', 'ATCRA688', 'ATFCSH6A8', 'ATFCSD300000', 'ATFCSM1'], ilk: '81' }, ...YOL_K.slice(2, 4)];

class Elm {
  constructor(tasima, log) {
    this.t = tasima; this.log = log || (() => {}); this.zincir = Promise.resolve(); this.bekleyen = null; this.buf = '';
    this.bagli = false; this.can = false; this.hizli = false; this.destek = []; this.onKopma = null; this.psa = null; this.psaMod = false; this.dinlen = 5500; this._don = null;
    this.t.ondata = s => this._veri(s);
    this.t.onclose = () => { const v = this.bagli; this.bagli = false; if (this.bekleyen) this.bekleyen.red(new ObdError('KOPTU')); if (v && this.onKopma) this.onKopma(); };
  }
  _veri(s) {
    this.buf += s; const i = this.buf.indexOf('>');
    if (i >= 0 && this.bekleyen) { const r = this.buf.slice(0, i); this.buf = ''; this.log('<', r.replace(/[\r\n]+/g, ' | ')); this.bekleyen.ok(r); }
  }
  _tek(cmd, ms) {
    return new Promise((ok, red) => {
      let saat; const son = f => x => { clearTimeout(saat); this.bekleyen = null; f(x); };
      this.buf = ''; this.bekleyen = { ok: son(ok), red: son(red) };
      saat = setTimeout(() => this.bekleyen && this.bekleyen.red(new ObdError('ZAMAN')), ms);
      this.log('>', cmd || '(kes)'); this.t.send(cmd + '\r');
    });
  }
  /* Komutlar sirayla gider; ayni anda iki soru sorulmaz. */
  komut(cmd, ms = 5000) {
    const is = async () => {
      try { return await this._tek(cmd, ms); }
      catch (e) { if (e.kod === 'ZAMAN') { try { await this._tek('', 1200); } catch (_) {} } throw e; }
    };
    const p = this.zincir.then(is, is); this.zincir = p.catch(() => {}); return p;
  }
  async at(cmd, ms) { return ayikla(await this.komut(cmd, ms), cmd).join(' '); }
  async sor(cmd, ms) {
    const sv = parseInt(cmd.slice(0, 2), 16);
    if (sv < 0x10 && (this.psaMod || this._don)) await this.obdDon();
    const { list, hata } = mesajlar(await this.komut(cmd, ms), cmd);
    const iyi = list.filter(m => m[0] === sv + 0x40); if (iyi.length) return iyi;
    if (list.some(m => m[0] === 0x7F)) throw new ObdError('RED');
    throw new ObdError(hata || 'VERI_YOK');
  }
  async baglan({ host, port, protokol = 'oto', adim = () => {} }) {
    adim('Adaptöre bağlanılıyor');
    await this.t.connect(host, port); this.bagli = true;
    adim('Adaptör hazırlanıyor');
    let kim = ''; try { kim = await this.at('ATZ', 5000); } catch (e) { if (e.kod === 'KOPTU') throw e; }
    let e0 = ''; try { e0 = await this.at('ATE0', 3000); } catch (e) { if (e.kod === 'KOPTU') throw e; }
    if (!/OK|ELM/.test(e0 + kim)) throw new ObdError('ADAPTOR');
    for (const c of HAZIRLIK) await this.at(c, 3000);
    if (!/ELM|OBD|V\d/.test(kim)) kim = await this.at('ATI', 3000);
    this.kimlik = (kim.match(/(ELM|OBD)[^ ]* ?V?[\d.A-Z]*/) || [kim])[0];
    const dene = protokol === 'oto' ? ['5', '5', '4', '0'] : [protokol, protokol];
    let son, m;
    for (const p of dene) {
      adim(p === '0' ? 'Bütün protokoller taranıyor' : 'Motor beynine bağlanılıyor');
      await this.at('ATPC', 3000).catch(() => {}); await this.at('ATSP' + p, 3000);
      try { m = await this.sor('0100', p === '0' ? 30000 : 12000); break; } catch (e) { son = e; if (e.kod === 'KOPTU') throw e; }
    }
    if (!m) throw new ObdError(son.kod === 'VERI_YOK' || son.kod === 'HAT' || son.kod === 'ZAMAN' ? 'ECU_YOK' : son.kod);
    const dpn = (await this.at('ATDPN', 3000)).replace(/ /g, ''); this.protokol = dpn.slice(-1);
    this.can = /[6-9A-C]/.test(this.protokol);
    adim('Desteklenen bilgiler okunuyor'); await this._destek(m);
    if (this.destek.includes('0C')) { try { await this.sor('010C1', 4000); this.hizli = true; } catch (_) { this.hizli = false; } }
    return { kimlik: this.kimlik, protokol: this.protokol, destek: this.destek };
  }
  async _destek(ilk) {
    const s = new Set(); let taban = 0, m = ilk;
    while (m) {
      let devam = false;
      for (const x of m) for (let i = 0; i < 32; i++) if (x[2 + (i >> 3)] & (128 >> (i & 7))) { const p = taban + i + 1; s.add(hex2(p)); if (i === 31) devam = true; }
      taban += 32; if (!devam || taban > 0xA0) break;
      try { m = await this.sor('01' + hex2(taban)); } catch (_) { m = null; }
    }
    this.destek = [...s];
  }
  olcumler() { return this.destek.filter(p => PID[p]); }
  async oku(pid) {
    const m = await this.sor('01' + pid + (this.hizli ? '1' : ''), 3000), x = m.find(y => y[1] === parseInt(pid, 16));
    return x ? pidCoz(pid, x.slice(2)) : null;
  }
  async voltaj() { const v = parseFloat(((await this.at('ATRV', 2500)).match(/\d+\.?\d*/) || [])[0]); return v > 1 && v < 30 ? v : null; }
  async durum() { const m = await this.sor('0101'); return hazirlik(m[0].slice(2)); }
  /* Cevap gelmezse "ariza yok" denmez: hata yukari cikar. */
  async kodlar() { return dtcListe(await this.sor('03', 8000), 3, this.can); }
  async bekleyenKodlar() { try { return dtcListe(await this.sor('07', 8000), 7, this.can); } catch (e) { if (e.kod === 'VERI_YOK' || e.kod === 'RED') return null; throw e; } }
  async donmus() {
    try {
      const m = (await this.sor('020200'))[0]; if (!m[3] && !m[4]) return null;
      const r = { kod: dtcCoz(m[3], m[4]), deger: {} };
      for (const p of ['04', '05', '0B', '0C', '0D', '0F', '10', '23']) {
        try { const x = (await this.sor('02' + p + '00'))[0], v = pidCoz(p, x.slice(3)); if (v !== null) r.deger[p] = v; } catch (e) { if (e.kod === 'KOPTU') throw e; }
      }
      return r;
    } catch (e) { if (e.kod === 'KOPTU') throw e; return null; }
  }
  async sasi() {
    try {
      const m = await this.sor('0902', 6000); let b = [];
      if (this.can) b = m[0].slice(3); else m.slice().sort((x, y) => x[2] - y[2]).forEach(x => b.push(...x.slice(3)));
      const s = String.fromCharCode(...b.filter(c => c > 32 && c < 127)); return /^[A-HJ-NPR-Z0-9]{17}$/.test(s) ? s : null;
    } catch (e) { if (e.kod === 'KOPTU') throw e; return null; }
  }
  async sil() {
    const d = await this.oku('0C'); if (d === null) throw new ObdError('VERI_YOK'); if (d > 0) throw new ObdError('MOTOR_ACIK');
    await this.sor('04', 10000); return true;
  }
  /* Adaptoru normal OBD ayarina dondurur. Ayni anda iki kez calismaz. */
  obdDon() {
    if (!this._don) this._don = (async () => {
      this.psaMod = false;
      await this._birak(); await this.at('ATZ', 5000).catch(kopmaysa); await this.at('ATE0', 3000);
      for (const c of [...HAZIRLIK, 'ATSP' + this.protokol]) await this.at(c, 3000);
      for (let k = 0; ; k++) { try { mesajlar(await this.komut('0100', 12000), '0100').list.length || hataAt('ECU_YOK'); return; } catch (e) { if (e.kod === 'KOPTU' || k > 1) throw e; await this._birak(); } }
    })().finally(() => { this._don = null; });
    return this._don;
  }
  /* K-line kurali: beyin eski oturumu 5 sn sessizlikte kapatir. Beklemeden yeni baslatma "BUS ERROR" verir. */
  async _birak() { await this.at('ATPC', 3000).catch(kopmaysa); if (!this.can && this.dinlen) await new Promise(r => setTimeout(r, this.dinlen)); }
  /* Beyin taramasi: hangi kayitlar aciliyor, tek tek sorar. Yalniz okuma servisleri: 21, 1A. Sonuc: [{yol, soru, cevap}] */
  async tara({ adim = () => {}, surer = () => true } = {}) {
    const bul = [], ham = async (c, ms = 3000) => (await this.komut(c, ms)).replace(/[\r\n]+/g, ' ').trim();
    const dene = async (yol, soru) => {
      const { list, hata } = mesajlar(await this.komut(soru, 3000), soru), sv = parseInt(soru.slice(0, 2), 16) + 0x40;
      const m = list.find(x => x[0] === sv); if (m) { bul.push({ yol, soru, cevap: m.map(hex2).join('') }); return 'var'; }
      return list.some(x => x[0] === 0x7F) ? 'ret' : hata || 'bos';
    };
    const hepsi = async yol => {
      let bos = 0; for (let i = 0; i < 256 && surer(); i++) {
        if (i % 8 === 0) adim((yol === 'ortak' ? '1. tur' : '2. tur') + ': kayıt ' + (i + 1) + ' / 256, bulunan ' + bul.length);
        const r = await dene(yol, '21' + hex2(i)); bos = r === 'var' || r === 'ret' ? 0 : bos + 1; if (bos > 5) return false;
      } return true;
    };
    /* Beynin adresi cevap basligindan okunur, varsayilmaz */
    adim('Beynin adresi okunuyor'); await this.sor('0100', 12000); await this.at('ATAL', 3000); await this.at('ATH1', 3000);
    const b = bayt((await ham('0100')).replace(/[^0-9A-F]/g, '')), i = b.indexOf(0xF1); let adres = !this.can && i >= 0 && i < 3 && b[i + 2] === 0x41 ? b[i + 1] : 0x10;
    await this.at('ATH0', 3000);
    for (const s of ['1A80', '1A90', '21C801', '21C8FF']) await dene('ortak', s);
    await hepsi('ortak');
    adim('Karşılaştırma için ikinci okuma'); const ilk = bul.filter(x => x.yol === 'ortak');
    if (ilk.length) for (const x of ilk.slice(0, 40)) { const { list } = mesajlar(await this.komut(x.soru, 9000), x.soru); const m = list.find(y => y[0] === parseInt(x.cevap.slice(0, 2), 16)); if (m) x.ikinci = m.map(hex2).join(''); }
    if (!this.can && surer()) {
      const ad = hex2(adres);
      for (const bas of ['81', '82']) {
        if (!surer()) break; adim('2. tur: beyne doğrudan bağlanılıyor'); this.psaMod = true;
        await this._birak(); await this.at('ATSP5', 3000); await this.at('ATSH' + bas + ad + 'F1', 3000); const yol = 'adres ' + bas + ad;
        const r = []; for (const s of ['21C8', '2180', '1A80']) r.push(await dene(yol, s));
        if (r.some(x => x === 'var' || x === 'ret')) { await hepsi(yol); break; }
      }
    }
    if (this.psaMod) await this.obdDon();
    const obd = {}; for (const p of ['0C', '05', '23', '0B', '10', '0F']) if (this.destek.includes(p)) try { obd[p] = await this.oku(p); } catch (e) { kopmaysa(e); }
    return { adres, bul, obd };
  }
  async psaHam(lid, ms = 4000) {
    const m = (await this.sor('21' + lid, ms)).find(x => x[1] === parseInt(lid, 16));
    if (!m) throw new ObdError('VERI_YOK'); const d = m.slice(2); if (d.length < PSA_UZ[lid]) throw new ObdError('BOZUK'); return d;
  }
  async psaOku(lid) { const d = await this.psaHam(lid); return Object.assign(PSA[lid](d), { ham: d.map(hex2).join('') }); }
  async _yolKur(y) {
    if (y.kur.length) this.psaMod = true;
    for (const c of y.kur) { if (c === 'ATPC') { await this._birak(); continue; } const r = await this.at(c, 3000); if (/\?/.test(r) && !/^ATFC|^ATII/.test(c)) throw new ObdError('BILINMEYEN'); }
    await this.at('ATAL', 3000);
    if (y.ilk) await this.komut(y.ilk, 4000).catch(kopmaysa);
  }
  /* Ekrana donunce bilinen yolu yeniden kurar */
  async psaGir() { if (this._don) await this._don; if (!this.psa) throw new ObdError('PSA_YOK'); if (this.psa.yol.kur.length && !this.psaMod) await this._yolKur(this.psa.yol); }
  /* Enjektor kaydina giden yolu bulur, sonra cozumu standart OBD degerleriyle karsilastirip dogrular. */
  async psaAc({ tercih, adim = () => {} } = {}) {
    adim('Karşılaştırma değerleri okunuyor'); const o = {};
    for (const [k, p] of [['su', '05'], ['rail', '23'], ['devir', '0C']]) if (this.destek.includes(p)) try { o[k] = await this.oku(p); } catch (e) { kopmaysa(e); }
    let yollar = this.can ? YOL_CAN : YOL_K; yollar = [...yollar.filter(y => y.ad === tercih), ...yollar.filter(y => y.ad !== tercih)];
    let bulunan = null;
    for (let i = 0; i < yollar.length && !bulunan; i++) {
      const y = yollar[i]; adim('Enjektör kaydı aranıyor, yol ' + (i + 1) + ' / ' + yollar.length);
      try {
        await this._yolKur(y);
        try { await this.psaHam('C8', 9000); }
        catch (e) { if (e.kod !== 'RED') throw e; await this.sor('10C0', 4000).catch(kopmaysa); await this.psaHam('C8', 5000); }
        bulunan = y;
      } catch (e) { kopmaysa(e); }
    }
    if (!bulunan) { if (this.psaMod) await this.obdDon(); throw new ObdError('PSA_YOK'); }
    this.psa = { yol: bulunan, dogru: false, kanit: [] };
    adim('Okunan değerler doğrulanıyor');
    const c8 = await this.psaOku('C8'), c5 = await this.psaOku('C5').catch(e => { kopmaysa(e); return null; });
    this.psa.kanit = psaKarsilastir(o, c8, c5); this.psa.dogru = this.psa.kanit.length >= 2 && this.psa.kanit.every(x => x.uyar);
    return this.psa;
  }
  kapat() { this.bagli = false; this.t.close(); }
}

function kopmaysa(e) { if (e.kod === 'KOPTU') throw e; return null; }
function hataAt(k) { throw new ObdError(k); }
/* Iki ayri yoldan okunan ayni buyukluk tutuyorsa bayt sirasi bu beyin icin dogrudur. */
function psaKarsilastir(o, c8, c5) {
  const r = [], ekle = (ad, a, b, pay, br) => { if (a !== undefined && a !== null) r.push({ ad, obd: Math.round(a), psa: Math.round(b), br, uyar: Math.abs(a - b) <= pay }); };
  ekle('Motor devri', o.devir, c8.devir, o.devir ? 160 : 35, 'd/dk'); ekle('Rail basıncı', o.rail, c8.rail, o.devir ? 60 : 25, 'bar');
  if (c5) ekle('Su sıcaklığı', o.su, c5.su, 4, '°C');
  return r;
}
const ortanca = l => { const s = [...l].sort((a, b) => a - b), n = s.length; return n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2; };
/* Silindire ait kayitli kodlar, ada gore: "2. silindir ..." */
function silindirKod(kodlar, no, konular, DTC) { return kodlar.filter(k => { const m = DTC.M[k]; return m && konular.includes(m.konu) && m.ad.startsWith(no + '. silindir'); }); }
/* 4 enjektor icin karar. ornek: rolantide toplanmis [d1,d2,d3,d4] listesi.
   Esikler servis pratigidir: 2'ye kadar olagan, 3 ustu supheli, 5 Peugeot cihazinin kabul siniri. */
function enjektorYorum({ ornek = [], devir = 0, su, kodlar = [], dogru, DTC }) {
  const neden = !dogru ? 'Okunan kayıt doğrulanamadı, karar vermiyorum.' : !(devir > 300) ? 'Motor çalışmıyor. Düzeltmeler ancak rölantide anlamlıdır.' : devir > 1100 ? 'Gazı bırak, karar rölantide verilir.' : su !== undefined && su < 60 ? 'Motor soğuk (' + Math.round(su) + ' °C). Kesin karar için 60 °C üstünü bekle.' : ornek.length < 8 ? 'Ölçüm toplanıyor.' : null;
  const l = [1, 2, 3, 4].map(no => {
    const v = ornek.length ? ortanca(ornek.map(o => o[no - 1])) : null, dv = silindirKod(kodlar, no, ['enj'], DTC), dn = silindirKod(kodlar, no, ['denge', 'tekleme'], DTC);
    if (dv.length) return { no, v, sev: 3, durum: 'Devre arızası', acik: dv.join(', ') + ' kayıtlı. Soketi ve kabloyu motor kapalıyken kontrol et.' };
    if (neden || v === null) return { no, v, sev: dn.length ? 2 : 1, durum: dn.length ? 'Kod var' : 'Karar yok', acik: dn.length ? dn.join(', ') + ' kayıtlı.' : '' };
    const a = Math.abs(v), yon = v > 0 ? 'Beyin bu silindire ek mazot veriyor: enjektör az püskürtüyor ya da kompresyon düşük olabilir.' : 'Beyin bu silindirin mazotunu kısıyor: enjektör fazla püskürtüyor ya da kaçırıyor olabilir.';
    if (a < 2 && !dn.length) return { no, v, sev: 0, durum: 'Normal', acik: '' };
    if (a < 3) return { no, v, sev: 2, durum: 'İzle', acik: (a < 2 ? '' : yon) + (dn.length ? ' ' + dn.join(', ') + ' kayıtlı.' : '') };
    return { no, v, sev: 3, durum: a >= 5 ? 'Sınırda, arızalı olabilir' : 'Şüpheli', acik: yon + ' Geri dönüş testi yap.' };
  });
  return { neden, l };
}
/* Kizdirma testi: role cekiliyken bujiler onlarca amper ceker ve aku voltaji duser; role birakinca geri cikar.
   iz: kontak acildiktan sonraki [ms, V] olcumleri. bas: kontak kapaliyken voltaj. */
function kizdirmaAnaliz(iz, bas, kontak) {
  if (iz.length < 12) return { tip: 'az' };
  const y = iz.map((p, i) => [p[0], ortanca(iz.slice(Math.max(0, i - 1), i + 2).map(q => q[1]))]), t1 = y[y.length - 1][0];
  const hamMin = Math.min(...iz.map(p => p[1])), son = ortanca(y.filter(p => p[0] > t1 - 3000).map(p => p[1])), min = Math.min(...y.map(p => p[1]));
  if (son > 13.2 && son > bas + 0.5) return { tip: 'calisti' }; if (hamMin < bas - 2.5) return { tip: 'mars' };
  if (kontak === false) return { tip: 'kontak' };
  if (kontak !== true && bas - min < 0.15) return { tip: 'kontak' };
  const fark = son - min, esik = min + fark / 2; let ilk = null, bit = null; for (const [t, v] of y) if (v <= esik) { if (ilk === null) ilk = t; bit = t; }
  const sure = (bit - ilk) / 1000;
  return { tip: fark >= 0.35 && sure >= 0.8 ? 'akim' : fark >= 0.2 && sure >= 0.8 ? 'zayif' : 'yok', fark, sure, min, son };
}
/* Uzman ekrani: yalniz okuma komutlari. Yazma, kodlama, silme buradan gitmez. */
function guvenliMi(c) {
  c = c.replace(/ /g, '').toUpperCase();
  if (/^AT/.test(c)) return !/^AT(PP|@|SD|BRD|BRT|CV|LP|WM|MA)/.test(c);
  if (/^10(81|C0)$/.test(c)) return true;
  return /^([0-9A-F]{2})+[0-9A-F]?$/.test(c) && ['01', '02', '03', '05', '06', '07', '09', '12', '13', '17', '18', '19', '1A', '21', '22', '3E'].includes(c.slice(0, 2));
}

/* Silindire giren havanin, o basinc ve sicaklikta girebilecek en cok havaya orani (hacimsel dolum).
   1398 cc, 4 silindir: strok basina 349,5 cc. Egzoz gazi (EGR) girince taze hava azalir, oran duser. */
function dolum(v) {
  const n = v['0C'], q = v['10'], p = v['0B'], t = v['0F']; if (!(n > 600 && n < 1100) || v['0D'] > 0 || !(q > 0) || !(p > 50) || t === undefined || t < -35) return null;
  const mg = q * 1000 / (n / 30), tam = p * 1000 * 349.5e-6 / (287 * (t + 273)) * 1e6; return { mg, oran: mg / tam * 100 };
}
/* Tek bir degerin altina yazilacak kisa durum: [0 iyi / 1 bilgi / 2 dikkat / 3 acil, metin]. Olcu yoksa null. */
function durumYaz(p, v, volt) {
  const x = v[p], n = v['0C'], acik = n > 300, rol = n > 600 && n < 1100 && !v['0D'], su = v['05'];
  if (p === 'V') return volt === null || volt === undefined || n === undefined ? null : !acik ? volt < 11.8 ? [2, 'Akü çok düşük'] : volt < 12.3 ? [1, 'Akü biraz düşük'] : [0, 'Akü iyi'] : volt < 13 ? [2, 'Şarj zayıf'] : volt > 15.2 ? [3, 'Şarj fazla'] : [0, 'Şarj normal'];
  if (p === 'DOLUM') {
    const d = dolum(v); if (!d || !rol) return [1, acik ? 'Rölantide değerlendirilir' : 'Motor duruyor'];
    if (d.oran > 115) return [2, 'Hava ölçer fazla okuyor olabilir']; if (d.oran < 25) return [2, 'Çok az hava: hava ölçer ya da EGR'];
    return d.oran >= 68 ? [1, su < 60 ? 'EGR kapalı görünüyor, soğukta olağan' : 'EGR kapalı görünüyor'] : d.oran < 58 ? [1, 'EGR açık görünüyor'] : [1, 'EGR az açık olabilir'];
  }
  if (x === undefined) return null;
  switch (p) {
    case '05': return x <= -39 ? [2, 'Sensör okunmuyor'] : x >= 110 ? [3, 'Çok sıcak'] : x >= 105 ? [2, 'Yüksek'] : x >= 78 ? [0, 'Çalışma sıcaklığı'] : acik ? [1, x < 50 ? 'Motor soğuk, ısınıyor' : 'Isınıyor'] : [1, 'Motor duruyor'];
    case '0C': return !acik ? [1, 'Motor duruyor'] : v['0D'] ? null : x < 650 ? [2, 'Rölanti düşük'] : x <= 950 ? [0, 'Rölanti normal'] : null;
    case '23': return !acik ? [1, 'Motor duruyor'] : !rol ? null : x < 150 ? [2, 'Rölantide düşük'] : x <= 380 ? [0, 'Rölantide normal'] : [1, 'Rölantide yüksekçe'];
    case '0B': return !acik ? [1, 'Dış hava basıncı'] : rol ? x < 60 ? [2, 'Beklenenden düşük'] : x <= 115 ? [0, 'Rölantide normal'] : [2, 'Rölantide yüksek'] : x > 115 ? [0, 'Turbo basıyor'] : null;
    case '0F': return x <= -39 ? [2, 'Sensör okunmuyor'] : x > 75 ? [2, 'Yüksek'] : [0, 'Makul'];
    case '10': return !acik ? x > 3 ? [2, 'Motor dururken yüksek'] : [1, 'Motor duruyor'] : x < 1 ? [2, 'Hava ölçer okumuyor olabilir'] : null;
    case '21': return x === 0 ? [0, 'Lambayla yol yapılmamış'] : [2, 'Lamba yanarken gidilmiş'];
  } return null;
}
/* Olculen degerlerden bulgu cikarir. sev: 0 iyi, 1 bilgi, 2 dikkat, 3 acil */
function bulgular({ kodlar = [], bekleyen = [], v = {}, volt = null, DTC }) {
  const r = [], ekle = (sev, bas, acik) => r.push({ sev, bas, acik }), devir = v['0C'], acik = devir > 300, su = v['05'];
  if (volt !== null) {
    const y = volt.toFixed(1) + ' V';
    if (acik) {
      if (volt < 13) ekle(2, 'Şarj zayıf: ' + y, 'Motor çalışırken 13,5–14,8 V beklenir. Kayışa, şarj dinamosuna ve akü kutup başlarına bak.');
      else if (volt > 15.2) ekle(3, 'Şarj fazla: ' + y, 'Dinamo regülatörü bozuk olabilir. Yüksek voltaj aküye ve beyinlere zarar verir.');
      else ekle(0, 'Şarj normal: ' + y, 'Dinamo aküyü besliyor.');
    } else if (volt < 11.8) ekle(2, 'Akü çok düşük: ' + y, 'Düşük voltaj sahte arıza kodları da üretir. Önce aküyü şarj et, sonra kodları yeniden oku.');
    else if (volt < 12.3) ekle(1, 'Akü biraz düşük: ' + y, 'Kontak açıkken bir miktar düşer. Marş ağırsa Akü testini yap.');
    else ekle(0, 'Akü voltajı iyi: ' + y, 'Marş gücünü görmek için Akü testini yap.');
  }
  if (su !== undefined) {
    if (su <= -39) ekle(2, 'Su sıcaklık sensörü okunmuyor', '-40 °C görünüyor; bu genelde sensör soketi çıkmış ya da kablosu kopuk demektir.');
    else if (su >= 110) ekle(3, 'Motor çok sıcak: ' + su + ' °C', 'Motoru durdur, soğumadan radyatör kapağını açma. Su seviyesine, fana ve termostata bak.');
    else if (acik && su < 70 && v['1F'] > 1200) ekle(2, 'Motor ısınmıyor: ' + su + ' °C', '20 dakikadan uzun çalışmış ama ısınmamış. Termostat açık kalmış olabilir.');
    else if (acik && su >= 75) ekle(0, 'Motor sıcaklığı normal: ' + su + ' °C', 'Çalışma sıcaklığında.');
  }
  if (devir === 0 && v['0B'] !== undefined && v['33'] !== undefined && Math.abs(v['0B'] - v['33']) > 10)
    ekle(2, 'Emme basınç sensörü şüpheli', 'Motor dururken manifold (' + v['0B'] + ' kPa) ile hava basıncı (' + v['33'] + ' kPa) aynı olmalı. Sensöre ve soketine bak.');
  const rail = v['23'] !== undefined ? v['23'] : v['59'];
  if (rail !== undefined && devir > 600 && devir < 1100) {
    if (rail < 150) ekle(2, 'Rölantide rail basıncı düşük: ' + Math.round(rail) + ' bar', 'Bu tip motorda rölantide kabaca 200–350 bar beklenir. Mazot filtresi, hava kaçağı ve enjektör geri dönüşüne bak.');
    else ekle(0, 'Rail basıncı oluşuyor: ' + Math.round(rail) + ' bar', 'Yüksek basınç pompası çalışıyor.');
  }
  const hepsi = [...new Set([...kodlar, ...bekleyen])];
  if (DTC) {
    const g = hepsi.map(k => DTC.bul(k)), say = f => g.filter(f).length;
    if (say(x => x.elektrik) >= 3) ekle(2, 'Birden çok sensör aynı anda hata veriyor', 'Hepsinin birden bozulması zor. Parça almadan önce akü, şase bağlantıları, motor tesisatı ve 5 V beslemeye bak.');
    if (hepsi.some(k => ['P0087', 'P1113', 'P0093', 'P0094'].includes(k)) && hepsi.some(k => /^P026[369]|^P0272/.test(k)))
      ekle(2, 'Basınç düşük ve bir silindir dengesiz', 'İkisi birlikte gelince önce o silindirin enjektöründen geri dönüş kaçağına bak.');
    if (hepsi.some(k => ['P0401', 'P0402', 'P0409', 'P0490', 'P1459', 'P1461'].includes(k)) && hepsi.some(k => /^P010[0-4]$/.test(k)))
      ekle(2, 'EGR ve hava ölçer birlikte hata veriyor', 'Beyin EGR’yi hava ölçerden hesaplar. EGR almadan önce hava ölçeri ve emme hortumlarını kontrol et.');
  }
  return r.sort((a, b) => b.sev - a.sev);
}
const X = { Elm, ObdError, ACIKLA, PID, mesajlar, dtcCoz, dtcListe, pidCoz, hazirlik, guvenliMi, bulgular, dolum, durumYaz, PSA, psaKarsilastir, surHataMetni, silindirKod, enjektorYorum, kizdirmaAnaliz };
if (typeof module !== 'undefined') module.exports = X; g.OBD = X;
})(typeof window !== 'undefined' ? window : globalThis);
