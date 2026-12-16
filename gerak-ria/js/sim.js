// Mode uji tanpa kamera: kerangka tiruan yang digerakkan keyboard, mouse, atau bot.
import { ringkas, KOSONG } from './pose.js';

const TOMBOL = [
  { kiri: 'a', kanan: 'd', atas: 'w', bawah: 's', lompat: 'q', jongkok: 'e' },
  { kiri: 'j', kanan: 'l', atas: 'i', bawah: 'k', lompat: 'u', jongkok: 'o' },
];
const LAMA_LOMPAT = 0.5;
const JANGKAU = 1.5; // dalam satuan panjang torso

export class Simulasi {
  constructor() {
    this.k = new Set();
    this.s = [this.baru(), this.baru()];
    this.mouse = null;
    this.kecBot = [5.5, 3.6];
    addEventListener('keydown', (e) => {
      const key = e.key.toLowerCase();
      this.k.add(key);
      TOMBOL.forEach((t, i) => { if (key === t.lompat) this.lompat(i); });
    });
    addEventListener('keyup', (e) => this.k.delete(e.key.toLowerCase()));
    addEventListener('mousemove', (e) => { this.mouse = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  }

  baru() { return { hx: 0.9, hy: 0.4, lompatT: 0, jongkok: 0, mauJongkok: false }; }
  lompat(i) { if (this.s[i].lompatT <= 0) this.s[i].lompatT = LAMA_LOMPAT; }

  // game: mini-game aktif (untuk petunjuk bot), sebelumnya: pose frame lalu.
  baca(dt, L, jumlah, { bot = false, game = null, sebelumnya = [] } = {}) {
    const hasil = [];
    for (let i = 0; i < jumlah; i++) {
      const s = this.s[i], t = TOMBOL[i], z = L.zona[i];
      const torso = L.H * 0.16;
      const cx = (z.x0 + z.x1) / 2;
      const bahuY0 = L.H * 0.45;

      // Masukan
      let aksi = null;
      const petunjuk = bot && game && game.bot ? game.bot(i, sebelumnya[i]) : null;
      if (petunjuk) {
        aksi = petunjuk.aksi || null;
        if (petunjuk.tangan) {
          const tx = (petunjuk.tangan.x - cx) / torso, ty = (petunjuk.tangan.y - bahuY0) / torso;
          const dx = tx - s.hx, dy = ty - s.hy, d = Math.hypot(dx, dy);
          const langkah = this.kecBot[i] * dt;
          if (d <= langkah) { s.hx = tx; s.hy = ty; } else { s.hx += (dx / d) * langkah; s.hy += (dy / d) * langkah; }
        }
        if (aksi === 'lompat') this.lompat(i);
      } else if (!bot) {
        const v = 2.4 * dt;
        if (this.k.has(t.kiri)) s.hx -= v;
        if (this.k.has(t.kanan)) s.hx += v;
        if (this.k.has(t.atas)) s.hy -= v;
        if (this.k.has(t.bawah)) s.hy += v;
        if (i === 0 && this.mouse && performance.now() - this.mouse.t < 1500) {
          s.hx = (this.mouse.x - cx) / torso;
          s.hy = (this.mouse.y - bahuY0) / torso;
        }
      }
      s.mauJongkok = bot ? aksi === 'jongkok' : this.k.has(t.jongkok);
      const r = Math.hypot(s.hx, s.hy);
      if (r > JANGKAU) { s.hx *= JANGKAU / r; s.hy *= JANGKAU / r; }

      // Gerak badan
      if (s.lompatT > 0) s.lompatT = Math.max(0, s.lompatT - dt);
      const fase = s.lompatT > 0 ? 1 - s.lompatT / LAMA_LOMPAT : 0;
      const naik = s.lompatT > 0 ? Math.sin(Math.PI * fase) * 0.5 * torso : 0;
      s.jongkok += ((s.mauJongkok ? 1 : 0) - s.jongkok) * Math.min(1, dt * 14);
      const turunBahu = s.jongkok * 0.6 * torso, turunPinggul = s.jongkok * 0.3 * torso;

      const bahuY = bahuY0 - naik + turunBahu;
      const pinggulY = bahuY0 + torso - naik + turunPinggul;
      const kakiY = bahuY0 + torso * 2.5 - naik;
      const P = (x, y) => ({ x, y, v: 1 });
      const pts = new Array(33);
      const hidung = P(cx, bahuY - torso * 0.45);
      for (let n = 0; n <= 10; n++) pts[n] = hidung;
      pts[11] = P(cx - torso * 0.35, bahuY);
      pts[12] = P(cx + torso * 0.35, bahuY);
      // Tangan kanan dikendalikan; pergelangan dihitung agar telapak tepat di sasaran.
      const sasaran = { x: cx + s.hx * torso, y: bahuY0 + s.hy * torso - naik };
      const wKanan = P((sasaran.x + 0.175 * pts[12].x) / 1.175, (sasaran.y + 0.175 * pts[12].y) / 1.175);
      const wKiri = P(cx - torso * 0.6, pinggulY - torso * 0.1);
      pts[15] = wKiri; pts[16] = wKanan;
      pts[13] = P((pts[11].x + wKiri.x) / 2 - torso * 0.08, (pts[11].y + wKiri.y) / 2);
      pts[14] = P((pts[12].x + wKanan.x) / 2, (pts[12].y + wKanan.y) / 2);
      for (const n of [17, 19, 21]) pts[n] = wKiri;
      for (const n of [18, 20, 22]) pts[n] = wKanan;
      pts[23] = P(cx - torso * 0.22, pinggulY);
      pts[24] = P(cx + torso * 0.22, pinggulY);
      const lututY = (pinggulY + kakiY) / 2;
      pts[25] = P(cx - torso * (0.24 + s.jongkok * 0.2), lututY);
      pts[26] = P(cx + torso * (0.24 + s.jongkok * 0.2), lututY);
      pts[27] = P(cx - torso * 0.25, kakiY);
      pts[28] = P(cx + torso * 0.25, kakiY);
      for (const n of [29, 31]) pts[n] = pts[27];
      for (const n of [30, 32]) pts[n] = pts[28];
      hasil.push(ringkas(pts));
    }
    while (hasil.length < jumlah) hasil.push(KOSONG());
    return hasil;
  }
}
