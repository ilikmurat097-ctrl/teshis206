/* Demo arabasi: KWP konusan sahte ELM327. Gercek araba verisi degildir. */
(function (g) {
'use strict';
const h = n => Math.max(0, Math.min(255, Math.round(n))).toString(16).toUpperCase().padStart(2, '0'), w = n => h(Math.floor(n / 256)) + h(Math.floor(n) % 256);
class Sim {
  constructor(o = {}) { this.o = Object.assign({ gecikme: 60, calisiyor: true, kodlar: ['0401', '1351', '0087'], bekleyen: ['0101'], kontak: true, initHata: 0 }, o); this.t0 = Date.now(); this.ilk = true; }
  async connect() { if (this.o.agYok) throw new g.OBD.ObdError('AG'); }
  close() {}
  send(s) { const c = s.replace(/\r$/, '').toUpperCase(); if (this.o.sessiz === c) return; const r = this.cevap(c); setTimeout(() => this.ondata(r + '\r\r>'), this.o.gecikme); }
  volt() { if (this.o.mars) { const t = Date.now() - this.o.mars; if (t < 900) return 9.8 + Math.random() * .5; if (t < 1600) return 12.6; return 14.2; } return this.o.calisiyor ? 14.1 + Math.random() * .1 : 12.4; }
  deger(p) {
    const t = (Date.now() - this.t0) / 1000, a = this.o.calisiyor, gaz = a ? Math.max(0, Math.sin(t / 5)) ** 2 : 0, d = a ? 820 + gaz * 1900 + Math.random() * 12 : 0;
    return { '01': (this.o.kodlar.length ? h(128 + this.o.kodlar.length) : '00') + '0E8080', '04': h(a ? 55 + gaz * 150 : 0), '05': h(40 + Math.min(88, 64 + t / 3)), '0B': h(a ? 99 + gaz * 60 : 98), '0C': w(d * 4), '0D': h(gaz * 60), '0F': h(40 + 24), '10': w(a ? 900 + gaz * 4200 : 0), '1F': w(t), '21': w(37), '23': w(a ? 2450 + gaz * 7000 : 6), '31': w(412), '33': h(98), '42': w(this.volt() * 1000), '49': h(38 + gaz * 150) }[p];
  }
  cevap(c) {
    if (c === 'ATZ') return '\r\rELM327 v1.5'; if (c === 'ATI') return 'ELM327 v1.5'; if (c === 'ATDPN') return '5'; if (c === 'ATRV') return this.volt().toFixed(1) + 'V';
    if (/^AT/.test(c)) return 'OK'; if (!c) return 'STOPPED';
    if (!this.o.kontak || this.o.initHata-- > 0) return 'BUS INIT: ...ERROR';
    let on = ''; if (this.ilk) { on = 'BUS INIT: ...OK\r'; this.ilk = false; }
    const m = c.slice(0, 2), p = c.slice(2, 4), kod = (s, l) => { if (!l.length) return s + '000000000000'; const r = []; for (let i = 0; i < l.length; i += 3) r.push(s + l.slice(i, i + 3).join('').padEnd(12, '0')); return r.join('\r'); };
    if (m === '01') { const v = { '00': '983B8003', '20': 'A0006001', '40': '40800000' }[p] || this.deger(p); return on + (v ? '41' + p + v : 'NO DATA'); }
    if (m === '02') { if (!this.o.kodlar.length) return 'NO DATA'; const v = { '02': this.o.kodlar[0], '04': h(140), '05': h(118), '0B': h(121), '0C': w(2150 * 4), '0D': h(64) }[p]; return v ? '42' + p + '00' + v : 'NO DATA'; }
    if (m === '03') return kod('43', this.o.kodlar); if (m === '07') return kod('47', this.o.bekleyen);
    if (m === '04') { this.o.kodlar = this.o.kalici || []; this.o.bekleyen = []; return '44'; }
    if (c === '0902') return ['49020100000056', '49020246334445', '4902034D413030', '49020430303030', '49020530323036'].join('\r');
    return '7F' + m + '11';
  }
}
if (typeof module !== 'undefined') module.exports = Sim; g.Sim = Sim;
})(typeof window !== 'undefined' ? window : globalThis);
