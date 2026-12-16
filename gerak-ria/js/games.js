// Tiga mini-game orisinal Gerak Ria.
// Antarmuka: mulai(L, jumlah, durasi), kalibrasi(dt, pemain), update(dt, pemain),
// gambarLatar(g), gambar(g, pemain), bot(i, p), dan properti skor[].
import { ledak, melayang, tulis } from './gambar.js';
import { suara } from './audio.js';

const acak = (a, b) => a + Math.random() * (b - a);
const jepit = (v, a, b) => Math.max(a, Math.min(b, v));

function jarakTangan(p, x, y) {
  if (!p || !p.ada) return Infinity;
  let m = Infinity;
  for (const t of p.tangan) m = Math.min(m, Math.hypot(t.x - x, t.y - y));
  return m;
}
const radiusTangan = (p) => (p && p.ada ? p.torso * 0.22 : 0);
const pusatZona = (z) => (z.x0 + z.x1) / 2;

function poin(game, i, nilai, x, y) {
  game.skor[i] = Math.max(0, game.skor[i] + nilai);
  melayang(x, y, (nilai > 0 ? '+' : '') + nilai, nilai > 0 ? '#fff176' : '#ff5252');
}

/* ------------------------------------------------------------------ */
/* 1. TEPUK KUNANG: tepuk kunang-kunang yang muncul, hindari tawon.     */
/* ------------------------------------------------------------------ */
export class TepukKunang {
  static info = {
    id: 'kunang', nama: 'Tepuk Kunang', warna: '#7c3aed',
    slogan: 'Tepuk kunang-kunang secepat mungkin!',
    petunjuk: ['Sentuh kunang-kunang kuning dengan tangan: +1', 'Kunang emas cepat hilang: +3', 'Jangan sentuh tawon merah: −2'],
  };

  mulai(L, jumlah) {
    this.L = L; this.jumlah = jumlah; this.t = 0;
    this.skor = new Array(jumlah).fill(0);
    this.target = Array.from({ length: jumlah }, () => []);
    this.jeda = new Array(jumlah).fill(0.4);
  }
  kalibrasi() {}

  muncul(i, p) {
    const { L } = this, z = L.zona[i], r = L.H * 0.055;
    const pusat = p && p.ada ? p.bahu : { x: pusatZona(z), y: L.H * 0.45 };
    const torso = p && p.ada ? p.torso : L.H * 0.16;
    for (let coba = 0; coba < 10; coba++) {
      const a = acak(-Math.PI * 1.15, Math.PI * 0.15), d = acak(0.8, 1.45) * torso;
      const x = jepit(pusat.x + Math.cos(a) * d, z.x0 + r + 12, z.x1 - r - 12);
      const y = jepit(pusat.y + Math.sin(a) * d, L.H * 0.17, L.H * 0.9);
      if (jarakTangan(p, x, y) < r * 2.6) continue;
      if (this.target[i].some((o) => Math.hypot(o.x - x, o.y - y) < r * 2.4)) continue;
      const u = Math.random();
      const jenis = u < 0.16 ? 'tawon' : u < 0.31 ? 'emas' : 'biasa';
      const hidup = jenis === 'emas' ? 1.4 : jenis === 'tawon' ? 2.6 : Math.max(1.7, 2.5 - this.t * 0.02);
      this.target[i].push({ x, y, r, jenis, umur: 0, hidup, fase: Math.random() * 6 });
      return;
    }
  }

  update(dt, pemain) {
    this.t += dt;
    const maks = this.t > 12 ? 3 : 2;
    for (let i = 0; i < this.jumlah; i++) {
      const p = pemain[i], list = this.target[i];
      this.jeda[i] -= dt;
      if (list.length < maks && this.jeda[i] <= 0) { this.muncul(i, p); this.jeda[i] = acak(0.3, 0.75); }
      for (let n = list.length - 1; n >= 0; n--) {
        const o = list[n];
        o.umur += dt;
        if (o.umur > o.hidup) { list.splice(n, 1); continue; }
        if (o.umur > 0.25 && jarakTangan(p, o.x, o.y) < o.r + radiusTangan(p)) {
          list.splice(n, 1);
          if (o.jenis === 'tawon') { poin(this, i, -2, o.x, o.y); ledak(o.x, o.y, '#ff5252', 16); suara.buruk(); }
          else if (o.jenis === 'emas') { poin(this, i, 3, o.x, o.y); ledak(o.x, o.y, '#ffd54f', 26, 1.3); suara.emas(); }
          else { poin(this, i, 1, o.x, o.y); ledak(o.x, o.y, '#d4ff5a', 14); suara.kena(); }
        }
      }
    }
  }

  bot(i, p) {
    let pilih = null;
    for (const o of this.target[i]) {
      if (o.jenis === 'tawon' || o.umur < 0.2) continue;
      if (!pilih || o.hidup - o.umur < pilih.hidup - pilih.umur) pilih = o;
    }
    return pilih ? { tangan: { x: pilih.x, y: pilih.y } } : null;
  }

  gambarLatar(g) {
    const { W, H } = this.L;
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, 'rgba(124,58,237,0.55)'); gr.addColorStop(1, 'rgba(244,114,182,0.45)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }

  gambar(g) {
    for (const list of this.target) for (const o of list) this.gambarTarget(g, o);
  }

  gambarTarget(g, o) {
    const sisa = 1 - o.umur / o.hidup;
    const masuk = Math.min(1, o.umur / 0.2);
    const goyang = Math.sin(o.umur * 9 + o.fase) * o.r * 0.08;
    const x = o.x, y = o.y + goyang, r = o.r * masuk;
    const warna = o.jenis === 'tawon' ? '#ff3b3b' : o.jenis === 'emas' ? '#ffc400' : '#c6ff3d';
    // Cahaya
    const gr = g.createRadialGradient(x, y, r * 0.3, x, y, r * 2);
    gr.addColorStop(0, warna); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.globalAlpha = 0.75; g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 2, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    // Sayap
    const kepak = Math.sin(o.umur * 40) * 0.35;
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (const s of [-1, 1]) {
      g.save(); g.translate(x + s * r * 0.35, y - r * 0.5); g.rotate(s * (0.7 + kepak));
      g.beginPath(); g.ellipse(0, -r * 0.45, r * 0.3, r * 0.6, 0, 0, Math.PI * 2); g.fill(); g.restore();
    }
    // Badan
    g.fillStyle = warna; g.strokeStyle = '#1e1b4b'; g.lineWidth = Math.max(3, r * 0.1);
    g.beginPath(); g.arc(x, y, r * 0.78, 0, Math.PI * 2); g.fill(); g.stroke();
    if (o.jenis === 'tawon') {
      g.save(); g.beginPath(); g.arc(x, y, r * 0.78, 0, Math.PI * 2); g.clip();
      g.fillStyle = '#1e1b4b';
      for (const k of [-0.3, 0.25]) g.fillRect(x - r, y + r * k, r * 2, r * 0.22);
      g.restore();
      // Alis galak
      g.strokeStyle = '#1e1b4b'; g.lineWidth = r * 0.1; g.beginPath();
      g.moveTo(x - r * 0.5, y - r * 0.55); g.lineTo(x - r * 0.12, y - r * 0.4);
      g.moveTo(x + r * 0.5, y - r * 0.55); g.lineTo(x + r * 0.12, y - r * 0.4); g.stroke();
    } else {
      // Mata ramah
      g.fillStyle = '#1e1b4b';
      for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * r * 0.28, y - r * 0.12, r * 0.1, 0, Math.PI * 2); g.fill(); }
      g.lineWidth = r * 0.08; g.beginPath(); g.arc(x, y + r * 0.08, r * 0.3, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
      if (o.jenis === 'emas') tulis(g, '★', x, y - r * 1.25, r * 0.7, '#fff', { garis: '#b45309' });
    }
    // Cincin sisa waktu
    g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = Math.max(4, r * 0.12);
    g.beginPath(); g.arc(x, y, r * 1.15, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * sisa); g.stroke();
  }
}

/* ------------------------------------------------------------------ */
/* 2. HUJAN MANGGA: tangkap mangga yang jatuh, hindari durian.          */
/* ------------------------------------------------------------------ */
export class HujanMangga {
  static info = {
    id: 'mangga', nama: 'Hujan Mangga', warna: '#f59e0b',
    slogan: 'Tangkap mangga sebelum jatuh ke tanah!',
    petunjuk: ['Tangkap mangga dengan tangan: +1', 'Mangga emas jatuh lebih cepat: +3', 'Awas durian berduri: −2'],
  };

  mulai(L, jumlah) {
    this.L = L; this.jumlah = jumlah; this.t = 0;
    this.skor = new Array(jumlah).fill(0);
    this.buah = Array.from({ length: jumlah }, () => []);
    this.jeda = new Array(jumlah).fill(0.5);
  }
  kalibrasi() {}

  update(dt, pemain) {
    this.t += dt;
    const { L } = this, tanah = L.H * 0.93;
    for (let i = 0; i < this.jumlah; i++) {
      const p = pemain[i], z = L.zona[i], list = this.buah[i];
      this.jeda[i] -= dt;
      if (this.jeda[i] <= 0) {
        const r = L.H * 0.05;
        const pusat = p && p.ada ? p.bahu.x : pusatZona(z);
        const torso = p && p.ada ? p.torso : L.H * 0.16;
        const u = Math.random();
        const jenis = u < 0.2 ? 'durian' : u < 0.32 ? 'emas' : 'mangga';
        const laju = L.H * (jenis === 'emas' ? acak(0.5, 0.6) : acak(0.3, 0.42)) * (1 + this.t / 45);
        list.push({ x: jepit(pusat + acak(-1.3, 1.3) * torso, z.x0 + r + 8, z.x1 - r - 8), y: -r, r, vy: laju, jenis, rot: acak(-0.4, 0.4), vr: acak(-2, 2) });
        this.jeda[i] = Math.max(0.45, acak(0.7, 1.1) - this.t * 0.012);
      }
      for (let n = list.length - 1; n >= 0; n--) {
        const o = list[n];
        o.y += o.vy * dt; o.rot += o.vr * dt;
        if (jarakTangan(p, o.x, o.y) < o.r + radiusTangan(p)) {
          list.splice(n, 1);
          if (o.jenis === 'durian') { poin(this, i, -2, o.x, o.y); ledak(o.x, o.y, '#84cc16', 16); suara.buruk(); }
          else if (o.jenis === 'emas') { poin(this, i, 3, o.x, o.y); ledak(o.x, o.y, '#ffd54f', 26, 1.3); suara.emas(); }
          else { poin(this, i, 1, o.x, o.y); ledak(o.x, o.y, '#fb923c', 14); suara.kena(); }
          continue;
        }
        if (o.y > tanah) { list.splice(n, 1); ledak(o.x, tanah, o.jenis === 'durian' ? '#65a30d' : '#fdba74', 8, 0.6); }
      }
    }
  }

  bot(i, p) {
    const H = this.L.H;
    let pilih = null;
    for (const o of this.buah[i]) {
      if (o.jenis === 'durian' || o.y < H * 0.12 || o.y > H * 0.8) continue;
      if (!pilih || o.y > pilih.y) pilih = o;
    }
    if (pilih) return { tangan: { x: pilih.x, y: Math.min(H * 0.6, pilih.y + pilih.vy * 0.12) } };
    return null;
  }

  gambarLatar(g) {
    const { W, H } = this.L;
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, 'rgba(56,189,248,0.5)'); gr.addColorStop(1, 'rgba(253,224,71,0.45)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // Dahan pohon di atas dan rumput di bawah
    g.fillStyle = '#16a34a';
    for (let x = 0; x < W + 120; x += 120) { g.beginPath(); g.arc(x, H * 0.1, 95, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#22c55e'; g.fillRect(0, H * 0.93, W, H * 0.07);
  }

  gambar(g) {
    for (const list of this.buah) for (const o of list) this.gambarBuah(g, o);
  }

  gambarBuah(g, o) {
    g.save(); g.translate(o.x, o.y); g.rotate(o.rot);
    const r = o.r;
    g.lineWidth = Math.max(3, r * 0.1); g.strokeStyle = '#3f2a14';
    if (o.jenis === 'durian') {
      g.fillStyle = '#a3b833';
      g.beginPath();
      for (let k = 0; k < 28; k++) {
        const a = (k / 28) * Math.PI * 2, rr = k % 2 ? r * 0.82 : r * 1.12;
        g[k ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr);
      }
      g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = '#3f2a14'; g.lineWidth = r * 0.1; g.beginPath();
      g.moveTo(-r * 0.45, -r * 0.3); g.lineTo(-r * 0.1, -r * 0.12);
      g.moveTo(r * 0.45, -r * 0.3); g.lineTo(r * 0.1, -r * 0.12);
      g.moveTo(-r * 0.25, r * 0.35); g.lineTo(r * 0.25, r * 0.35); g.stroke();
    } else {
      const gr = g.createLinearGradient(-r, -r, r, r);
      if (o.jenis === 'emas') { gr.addColorStop(0, '#fff59d'); gr.addColorStop(1, '#ffb300'); }
      else { gr.addColorStop(0, '#ffd54f'); gr.addColorStop(0.6, '#ff9800'); gr.addColorStop(1, '#ef5350'); }
      g.fillStyle = gr;
      g.beginPath(); g.ellipse(0, 0, r * 0.82, r * 1.08, 0.35, 0, Math.PI * 2); g.fill(); g.stroke();
      // Tangkai dan daun
      g.beginPath(); g.moveTo(-r * 0.2, -r * 1.0); g.lineTo(-r * 0.3, -r * 1.3); g.stroke();
      g.fillStyle = '#22c55e'; g.beginPath(); g.ellipse(r * 0.05, -r * 1.25, r * 0.38, r * 0.16, -0.4, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.ellipse(-r * 0.3, -r * 0.35, r * 0.14, r * 0.28, 0.5, 0, Math.PI * 2); g.fill();
      if (o.jenis === 'emas') tulis(g, '★', 0, r * 0.1, r * 0.8, '#fff', { garis: '#b45309' });
    }
    g.restore();
  }
}

/* ------------------------------------------------------------------ */
/* 3. OMBAK & LAYANGAN: lompati ombak, jongkok di bawah layangan.       */
/* ------------------------------------------------------------------ */
const JENDELA = 0.28; // detik toleransi sebelum/sesudah rintangan tiba
const TEMPUH = 1.9;   // detik dari tepi zona sampai ke pemain

export class OmbakLayangan {
  static info = {
    id: 'ombak', nama: 'Ombak & Layangan', warna: '#0ea5e9',
    slogan: 'Lompat dan jongkok di waktu yang tepat!',
    petunjuk: ['Ombak datang: LOMPAT', 'Layangan datang: JONGKOK', 'Lolos: +1, tiap 5 beruntun bonus +2'],
  };

  mulai(L, jumlah, durasi = 30) {
    this.L = L; this.jumlah = jumlah; this.t = 0;
    this.skor = new Array(jumlah).fill(0);
    // Urutan rintangan sama untuk semua pemain supaya adil.
    const urutan = [];
    for (let t = 2.2; t < durasi - 0.6;) {
      urutan.push({ t, jenis: Math.random() < 0.55 ? 'ombak' : 'layangan' });
      t += Math.max(0.95, 1.7 - t * 0.02) + acak(0, 0.4);
    }
    this.rintangan = Array.from({ length: jumlah }, () => urutan.map((o) => ({ ...o, hasil: null })));
    this.st = Array.from({ length: jumlah }, () => ({ dasar: null, lompat: false, jongkok: false, naik: 0, beruntun: 0, kilat: 0 }));
  }

  kalibrasi(dt, pemain) {
    for (let i = 0; i < this.jumlah; i++) this.sesuaikanDasar(i, pemain[i], 0.12);
  }

  sesuaikanDasar(i, p, a) {
    if (!p || !p.ada) return;
    const s = this.st[i];
    if (!s.dasar) { s.dasar = { pinggul: p.pinggul.y, kepala: p.kepala.y, torso: p.torso }; return; }
    s.dasar.pinggul += (p.pinggul.y - s.dasar.pinggul) * a;
    s.dasar.kepala += (p.kepala.y - s.dasar.kepala) * a;
    s.dasar.torso += (p.torso - s.dasar.torso) * a;
  }

  deteksi(i, p, dt) {
    const s = this.st[i];
    if (!p || !p.ada) { s.lompat = s.jongkok = false; s.naik = 0; return; }
    if (!s.dasar) this.sesuaikanDasar(i, p, 1);
    const d = s.dasar, naik = d.pinggul - p.pinggul.y;
    const tadiLompat = s.lompat;
    s.lompat = naik > d.torso * 0.18;
    s.jongkok = !s.lompat && p.kepala.y - d.kepala > d.torso * 0.35;
    s.naik = naik / d.torso;
    if (s.lompat && !tadiLompat) suara.lompat();
    // Saat berdiri biasa, garis dasar mengikuti pelan-pelan (pemain bisa bergeser).
    if (!s.lompat && !s.jongkok && Math.abs(naik) < d.torso * 0.1) this.sesuaikanDasar(i, p, Math.min(1, dt * 0.6));
  }

  posisiAvatar(i) { const z = this.L.zona[i]; return z.x0 + (z.x1 - z.x0) * 0.3; }

  update(dt, pemain) {
    this.t += dt;
    for (let i = 0; i < this.jumlah; i++) {
      const s = this.st[i];
      this.deteksi(i, pemain[i], dt);
      s.kilat = Math.max(0, s.kilat - dt);
      const ax = this.posisiAvatar(i), ay = this.L.H * 0.66;
      for (const o of this.rintangan[i]) {
        if (o.hasil) continue;
        const selisih = o.t - this.t;
        if (selisih > JENDELA) break;
        const benar = o.jenis === 'ombak' ? s.lompat : s.jongkok;
        if (benar) {
          o.hasil = 'lolos'; s.beruntun += 1;
          const bonus = s.beruntun % 5 === 0 ? 2 : 0;
          poin(this, i, 1 + bonus, ax, ay);
          if (bonus) { melayang(ax, ay - 60, `${s.beruntun} beruntun!`, '#fff'); suara.emas(); } else suara.kena();
          ledak(ax, ay + 60, o.jenis === 'ombak' ? '#7dd3fc' : '#f9a8d4', 12);
        } else if (selisih < -JENDELA) {
          o.hasil = 'kena'; s.beruntun = 0; s.kilat = 0.4;
          melayang(ax, ay, 'Aduh!', '#ff5252'); suara.buruk();
        }
      }
    }
  }

  berikut(i) { return this.rintangan[i].find((o) => !o.hasil); }

  bot(i) {
    const o = this.berikut(i);
    if (!o) return null;
    const selisih = o.t - this.t;
    if (o.jenis === 'ombak' && selisih < 0.2 && selisih > -0.15) return { aksi: 'lompat' };
    if (o.jenis === 'layangan' && selisih < 0.3) return { aksi: 'jongkok' };
    return null;
  }

  gambarLatar(g) {
    const { W, H } = this.L;
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, 'rgba(125,211,252,0.55)'); gr.addColorStop(0.7, 'rgba(254,240,138,0.5)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // Matahari
    g.fillStyle = 'rgba(253,224,71,0.9)'; g.beginPath(); g.arc(W * 0.5, H * 0.24, H * 0.07, 0, Math.PI * 2); g.fill();
    // Pasir dan laut
    const tanah = H * 0.86;
    g.fillStyle = '#fcd34d'; g.fillRect(0, tanah, W, H - tanah);
    g.fillStyle = '#38bdf8';
    g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 20) g.lineTo(x, H * 0.95 + Math.sin(x * 0.02 + this.t * 3) * 6);
    g.lineTo(W, H); g.closePath(); g.fill();
  }

  gambar(g) {
    const { L } = this, H = L.H, tanah = H * 0.86;
    for (let i = 0; i < this.jumlah; i++) {
      const z = L.zona[i], s = this.st[i], ax = this.posisiAvatar(i);
      g.save(); g.beginPath(); g.rect(z.x0, 0, z.x1 - z.x0, H); g.clip();
      const jarakPx = z.x1 - ax;
      for (const o of this.rintangan[i]) {
        const selisih = o.t - this.t;
        if (selisih > TEMPUH * 1.05 || selisih < -0.9) continue;
        const x = ax + (selisih / TEMPUH) * jarakPx;
        g.globalAlpha = o.hasil === 'lolos' ? 0.35 : 1;
        if (o.jenis === 'ombak') this.gambarOmbak(g, x, tanah, H * 0.085);
        else this.gambarLayangan(g, x, tanah - H * 0.2, H * 0.06);
        g.globalAlpha = 1;
      }
      this.gambarAvatar(g, ax, tanah, H * 0.2, s, i);
      // Aba-aba besar untuk rintangan berikutnya
      const o = this.berikut(i);
      if (o && o.t - this.t < 1.1) {
        const lompat = o.jenis === 'ombak';
        const denyut = 1 + Math.sin(this.t * 14) * 0.06;
        tulis(g, lompat ? '▲ LOMPAT!' : '▼ JONGKOK!', pusatZona(z), H * 0.3, H * 0.075 * denyut, lompat ? '#7dd3fc' : '#f9a8d4');
      }
      if (s.beruntun >= 3) tulis(g, `${s.beruntun} beruntun`, pusatZona(z), H * 0.2, H * 0.035, '#fff');
      g.restore();
    }
  }

  gambarOmbak(g, x, tanah, t) {
    g.fillStyle = '#0ea5e9'; g.strokeStyle = '#0c4a6e'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(x - t * 1.1, tanah);
    g.quadraticCurveTo(x - t * 0.6, tanah - t * 1.5, x + t * 0.15, tanah - t * 1.25);
    g.quadraticCurveTo(x - t * 0.15, tanah - t * 0.7, x + t * 0.5, tanah - t * 0.55);
    g.quadraticCurveTo(x + t * 0.9, tanah - t * 0.3, x + t * 1.1, tanah);
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#fff';
    for (const [dx, dy, r] of [[0.05, -1.3, 0.2], [-0.25, -1.28, 0.16], [0.3, -1.1, 0.14]]) {
      g.beginPath(); g.arc(x + t * dx, tanah + t * dy, t * r, 0, Math.PI * 2); g.fill();
    }
  }

  gambarLayangan(g, x, y, r) {
    g.strokeStyle = '#1e1b4b'; g.lineWidth = 4;
    // Ekor
    g.beginPath(); g.moveTo(x + r, y);
    for (let k = 1; k <= 5; k++) g.lineTo(x + r + k * r * 0.5, y + Math.sin(this.t * 10 + k) * r * 0.35);
    g.stroke();
    // Badan belah ketupat
    const titik = [[-r * 1.3, 0], [0, -r], [r, 0], [0, r]];
    const warna = ['#f472b6', '#facc15', '#34d399', '#60a5fa'];
    for (let k = 0; k < 4; k++) {
      const a = titik[k], b = titik[(k + 1) % 4];
      g.fillStyle = warna[k];
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + a[0], y + a[1]); g.lineTo(x + b[0], y + b[1]); g.closePath(); g.fill();
    }
    g.beginPath(); titik.forEach((p, k) => g[k ? 'lineTo' : 'moveTo'](x + p[0], y + p[1])); g.closePath(); g.stroke();
  }

  // Avatar "Si Gembul": ikut naik saat pemain melompat, gepeng saat jongkok.
  gambarAvatar(g, x, tanah, tinggi, s, i) {
    const naik = jepit(s.naik, 0, 0.8) * tinggi * 0.9;
    const gepeng = s.jongkok ? 0.48 : 1;
    const t = tinggi * gepeng, l = tinggi * 0.42 / Math.sqrt(gepeng);
    const y = tanah - naik;
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(x, tanah + 4, l * (1 - naik / tinggi * 0.5), 9, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = s.kilat > 0 ? '#ef4444' : (i === 0 ? '#ff3d81' : '#00c2ff');
    g.strokeStyle = '#1e1b4b'; g.lineWidth = 5;
    g.beginPath(); g.ellipse(x, y - t / 2, l, t / 2, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#fff';
    for (const k of [-1, 1]) { g.beginPath(); g.arc(x + k * l * 0.32 + l * 0.12, y - t * 0.62, l * 0.2, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#1e1b4b';
    for (const k of [-1, 1]) { g.beginPath(); g.arc(x + k * l * 0.32 + l * 0.2, y - t * 0.62, l * 0.09, 0, Math.PI * 2); g.fill(); }
  }
}

export const DAFTAR_GAME = [TepukKunang, HujanMangga, OmbakLayangan];
