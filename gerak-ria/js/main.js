// Gerak Ria: alur layar, putaran permainan, skor, dan gambar utama.
import { KameraPose, tataVideo, tetapkan, KOSONG } from './pose.js';
import { Simulasi } from './sim.js';
import { suara } from './audio.js';
import * as G from './gambar.js';
import { DAFTAR_GAME } from './games.js';

const q = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const kanvas = $('kanvas');
const g = kanvas.getContext('2d');
const video = $('video');

const WARNA = ['#ff3d81', '#00c2ff'];
const NAMA = ['Pemain 1', 'Pemain 2'];
const L = { W: 0, H: 0, jumlah: 2, zona: [] };

const S = {
  layar: 'beranda',      // beranda | kalibrasi | menu | intro | hitung | main | hasil | akhir
  sumber: null,          // 'kamera' | 'uji'
  jumlah: 2,
  bot: q.get('bot') === '1',
  auto: q.get('auto') === '1',
  durasi: Math.max(5, Number(q.get('durasi')) || 30),
  pemain: [KOSONG(), KOSONG()],
  hilang: [0, 0],
  game: null, antre: [], idx: 0, turnamen: false,
  hitung: 0, sisa: 0, tunda: 0, kalibSiap: 0, kalibLama: 0, detikAkhir: -1,
  sesi: sesiBaru(),
};
let kamera = null;
const sim = new Simulasi();

function sesiBaru() { return { menang: [0, 0], seri: 0, poin: [0, 0], riwayat: [] }; }
const semuaGame = () => DAFTAR_GAME.map((_, i) => i);

/* ----------------------------- Tata letak ----------------------------- */
let dpr = 1;
function ukur() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  L.W = window.innerWidth; L.H = window.innerHeight;
  kanvas.width = Math.round(L.W * dpr); kanvas.height = Math.round(L.H * dpr);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  tataZona();
}
// Dipanggil tiap frame: ukuran jendela atau skala layar bisa berubah tanpa event resize,
// dan browser bisa mengatur ulang kanvas (mis. saat GPU dipakai pendeteksi pose).
function pastikanUkuran() {
  const d = Math.min(2, window.devicePixelRatio || 1);
  if (d !== dpr || L.W !== window.innerWidth || L.H !== window.innerHeight
    || kanvas.width !== Math.round(L.W * dpr) || kanvas.height !== Math.round(L.H * dpr)) ukur();
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.globalAlpha = 1; g.setLineDash([]);
}
function tataZona() {
  L.jumlah = S.jumlah;
  L.zona = S.jumlah === 2 ? [{ x0: 0, x1: L.W / 2 }, { x0: L.W / 2, x1: L.W }] : [{ x0: 0, x1: L.W }];
}
addEventListener('resize', ukur);

/* ------------------------------- Layar -------------------------------- */
const PANEL = ['beranda', 'memuat', 'pesan', 'kalibrasi', 'menu', 'intro', 'hasil', 'akhir'];
function tampil(id) { for (const p of PANEL) $(p).hidden = p !== id; }
function keLayar(nama, panel = null) { S.layar = nama; tampil(panel); }

async function mulaiSumber(sumber, jumlah) {
  suara.buka(); suara.klik();
  S.jumlah = jumlah; tataZona();
  S.sesi = sesiBaru();
  S.pemain = Array.from({ length: jumlah }, KOSONG);
  $('bantuan-uji').hidden = sumber !== 'uji';
  $('bantuan-p2').hidden = jumlah < 2;
  if (sumber === 'uji') {
    S.sumber = 'uji';
    bukaMenu();
    return;
  }
  tampil('memuat');
  try {
    if (!kamera) kamera = new KameraPose(video);
    if (!kamera.landmarker) await kamera.mulai((t) => { $('memuat-teks').textContent = t; });
    S.sumber = 'kamera';
    S.kalibSiap = 0; S.kalibLama = 0;
    $('kalib-satu').hidden = jumlah === 1;
    keLayar('kalibrasi', 'kalibrasi');
  } catch (e) {
    console.error(e);
    const izin = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError');
    const tiada = e && (e.name === 'NotFoundError' || e.name === 'OverconstrainedError');
    $('pesan-teks').textContent = izin ? 'Izin kamera ditolak. Izinkan kamera untuk halaman ini di pengaturan browser, lalu coba lagi.'
      : tiada ? 'Tidak ada kamera yang terdeteksi di perangkat ini.'
      : `Pendeteksi gerakan gagal dimuat (${e?.message || e}). Periksa koneksi internet, atau jalankan "node unduh-vendor.js" agar bisa dipakai tanpa internet.`;
    if (kamera) { kamera.berhenti(); kamera = null; }
    S.sumber = null; S.layar = 'beranda';
    tampil('pesan');
  }
}

function keBeranda() {
  if (kamera) { kamera.berhenti(); kamera = null; }
  S.sumber = null; S.game = null;
  $('bantuan-uji').hidden = true;
  keLayar('beranda', 'beranda');
}

function bukaMenu() {
  S.game = null;
  G.bersihkanEfek();
  $('papan-sesi').innerHTML = S.sesi.riwayat.length ? tabelSesi() : '';
  $('btn-reset').hidden = !S.sesi.riwayat.length;
  keLayar('menu', 'menu');
}

function mulaiRangkaian(antre, turnamen) {
  suara.klik();
  S.antre = antre; S.idx = 0; S.turnamen = turnamen;
  if (turnamen) S.sesi = sesiBaru();
  mulaiIntro();
}

function mulaiIntro() {
  const Kelas = DAFTAR_GAME[S.antre[S.idx]];
  S.game = new Kelas();
  S.game.mulai(L, S.jumlah, S.durasi);
  G.bersihkanEfek();
  const info = Kelas.info;
  $('intro-ronde').textContent = S.turnamen ? `Ronde ${S.idx + 1} dari ${S.antre.length}` : 'Permainan';
  $('intro-nama').textContent = info.nama;
  $('intro-nama').style.color = info.warna;
  $('intro-slogan').textContent = info.slogan;
  $('intro-petunjuk').innerHTML = info.petunjuk.map((p) => `<li>${p}</li>`).join('');
  S.tunda = S.auto ? 0.5 : 8;
  keLayar('intro', 'intro');
}

function mulaiHitung() {
  S.hitung = 3.999; S.detikAkhir = -1;
  keLayar('hitung');
}

function selesaiRonde() {
  const skor = S.game.skor.slice();
  const info = S.game.constructor.info;
  let pemenang = -1; // -1 = seri atau satu pemain
  if (S.jumlah === 2 && skor[0] !== skor[1]) pemenang = skor[0] > skor[1] ? 0 : 1;
  if (S.jumlah === 2) { if (pemenang >= 0) S.sesi.menang[pemenang] += 1; else S.sesi.seri += 1; }
  skor.forEach((v, i) => { S.sesi.poin[i] += v; });
  S.sesi.riwayat.push({ nama: info.nama, skor, pemenang });

  let rekorBaru = false, rekor = 0;
  if (S.jumlah === 1) {
    const kunci = `gerakria.rekor.${info.id}.${S.durasi}`;
    try { rekor = Number(localStorage.getItem(kunci)) || 0; } catch {}
    if (skor[0] > rekor) { rekorBaru = true; rekor = skor[0]; try { localStorage.setItem(kunci, String(rekor)); } catch {} }
  }

  $('hasil-ronde').textContent = S.turnamen ? `Ronde ${S.idx + 1}: ${info.nama}` : info.nama;
  const judul = $('hasil-judul');
  if (S.jumlah === 1) { judul.textContent = rekorBaru ? 'Rekor baru!' : 'Selesai!'; judul.style.color = '#7c3aed'; }
  else if (pemenang < 0) { judul.textContent = 'Seri!'; judul.style.color = '#7c3aed'; }
  else { judul.textContent = `${NAMA[pemenang]} menang!`; judul.style.color = WARNA[pemenang]; }
  $('hasil-skor').innerHTML = skor.map((v, i) =>
    `<div class="p${i + 1} ${pemenang === i ? 'menang' : ''}">${NAMA[i]}<b>${v}</b></div>`).join('')
    + (S.jumlah === 1 ? `<div class="rekor">Rekor<b>${rekor}</b></div>` : '');
  $('hasil-papan').innerHTML = S.sesi.riwayat.length > 1 ? tabelSesi() : '';
  const terakhir = S.idx + 1 >= S.antre.length;
  $('hasil-lanjut-teks').textContent = !terakhir ? 'Ronde berikutnya' : S.turnamen ? 'Lihat juara' : 'Kembali ke menu';
  S.tunda = S.auto ? 0.5 : 15;
  if (pemenang >= 0 || rekorBaru) suara.menang(); else suara.selesai();
  keLayar('hasil', 'hasil');
}

function lanjut() {
  if (S.layar !== 'hasil') return;
  if (S.idx + 1 < S.antre.length) { S.idx += 1; mulaiIntro(); }
  else if (S.turnamen) tampilAkhir();
  else bukaMenu();
}

function juara() {
  const s = S.sesi;
  if (S.jumlah === 1) return -1;
  if (s.menang[0] !== s.menang[1]) return s.menang[0] > s.menang[1] ? 0 : 1;
  if (s.poin[0] !== s.poin[1]) return s.poin[0] > s.poin[1] ? 0 : 1;
  return -1;
}

function tabelSesi() {
  const s = S.sesi, dua = S.jumlah === 2;
  const kepala = `<tr><th>Permainan</th>${NAMA.slice(0, S.jumlah).map((n, i) => `<th><span class="titik" style="background:${WARNA[i]}"></span>${n}</th>`).join('')}</tr>`;
  const baris = s.riwayat.map((r) => `<tr><td>${r.nama}</td>${r.skor.map((v, i) => `<td>${v}${r.pemenang === i ? ' ★' : ''}</td>`).join('')}</tr>`).join('');
  const total = `<tr class="total"><td>Total poin</td>${s.poin.slice(0, S.jumlah).map((v) => `<td>${v}</td>`).join('')}</tr>`
    + (dua ? `<tr><td>Ronde dimenangkan</td><td>${s.menang[0]}</td><td>${s.menang[1]}</td></tr>` : '');
  return `<table>${kepala}${baris}${total}</table>`;
}

function tampilAkhir() {
  const j = juara(), judul = $('akhir-judul');
  if (S.jumlah === 1) { judul.textContent = `Total ${S.sesi.poin[0]} poin`; judul.style.color = '#7c3aed'; }
  else if (j < 0) { judul.textContent = 'Seri! Sama kuat'; judul.style.color = '#7c3aed'; }
  else { judul.textContent = `Juara: ${NAMA[j]}!`; judul.style.color = WARNA[j]; }
  $('akhir-tabel').innerHTML = tabelSesi();
  suara.menang();
  const warna = ['#ff3d81', '#00c2ff', '#facc15', '#34d399'];
  for (let n = 0; n < 6; n++) G.ledak(L.W * (0.15 + Math.random() * 0.7), L.H * (0.2 + Math.random() * 0.3), warna[n % 4], 30, 1.5);
  keLayar('akhir', 'akhir');
}

/* --------------------------- Baca pose pemain -------------------------- */
function bacaPemain(dt) {
  if (S.sumber === 'uji') {
    S.pemain = sim.baca(dt, L, S.jumlah, { bot: S.bot, game: S.layar === 'main' ? S.game : null, sebelumnya: S.pemain });
    return;
  }
  if (S.sumber !== 'kamera' || !kamera) return;
  const v = tataVideo(video, L);
  const posePx = kamera.baca().map((lm) => lm.map((p) => ({ x: v.ox + p.x * v.dw, y: v.oy + p.y * v.dh, v: p.v })));
  const baru = tetapkan(posePx, L, S.jumlah, S.pemain);
  // Tahan pose terakhir sebentar supaya pemain tidak "berkedip" saat deteksi lepas sesaat.
  for (let i = 0; i < S.jumlah; i++) {
    if (baru[i].ada) S.hilang[i] = 0;
    else { S.hilang[i] += dt; if (S.hilang[i] < 0.25 && S.pemain[i]?.ada) baru[i] = S.pemain[i]; }
  }
  S.pemain = baru;
}

const dalamZona = (p, z) => p.ada && p.bahu.x > z.x0 && p.bahu.x < z.x1;
function pemainSiap(i) { const p = S.pemain[i]; return !!p && dalamZona(p, L.zona[i]) && !!p.adaPinggul; }

function updateKalibrasi(dt) {
  const siap = L.zona.map((_, i) => pemainSiap(i));
  const semua = siap.every(Boolean);
  S.kalibLama += dt;
  S.kalibSiap = semua ? S.kalibSiap + dt : 0;
  const lengkap = S.pemain.every((p) => !p.ada || p.lengkap);
  $('kalib-judul').textContent = semua ? 'Mantap! Tahan posisi…' : S.jumlah === 2 ? 'Berdiri di area masing-masing' : 'Berdiri di depan kamera';
  $('kalib-teks').textContent = !lengkap ? 'Mundur sedikit sampai kaki ikut terlihat.'
    : S.jumlah === 2 && !semua && S.kalibLama > 7 && siap.some(Boolean) ? 'Baru satu pemain terlihat. Tunggu temanmu atau pilih "Main 1 Pemain saja".'
    : 'Seluruh badan harus terlihat di kamera, beri jarak antar pemain.';
  if (S.kalibSiap >= 2) { suara.mulai(); bukaMenu(); }
}

/* ------------------------------ Putaran ------------------------------- */
function tick(dt) {
  bacaPemain(dt);
  switch (S.layar) {
    case 'kalibrasi': updateKalibrasi(dt); break;
    case 'intro': S.tunda -= dt; if (S.tunda <= 0) mulaiHitung(); break;
    case 'hitung': {
      S.hitung -= dt;
      S.game.kalibrasi(dt, S.pemain);
      const d = Math.ceil(S.hitung);
      if (d !== S.detikAkhir && d > 0) { S.detikAkhir = d; suara.hitung(); }
      if (S.hitung <= 0) { S.sisa = S.durasi; S.detikAkhir = -1; S.layar = 'main'; suara.mulai(); }
      break;
    }
    case 'main': {
      S.sisa -= dt;
      S.game.update(dt, S.pemain);
      const d = Math.ceil(S.sisa);
      if (d <= 3 && d > 0 && d !== S.detikAkhir) { S.detikAkhir = d; suara.hitung(); }
      if (S.sisa <= 0) selesaiRonde();
      break;
    }
    case 'hasil': S.tunda -= dt; if (S.tunda <= 0 && (S.auto || S.turnamen)) lanjut(); break;
  }
  G.updateEfek(dt);
}

/* ------------------------------- Gambar ------------------------------- */
function gambar() {
  pastikanUkuran();
  const { W, H } = L;
  const gr = g.createLinearGradient(0, 0, W, H);
  gr.addColorStop(0, '#7dd3fc'); gr.addColorStop(0.5, '#c4b5fd'); gr.addColorStop(1, '#fda4af');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);

  const bermain = S.layar === 'hitung' || S.layar === 'main';
  if (S.sumber === 'kamera' && video.readyState >= 2) {
    const v = tataVideo(video, L);
    g.save();
    g.globalAlpha = S.layar === 'kalibrasi' ? 0.95 : 0.55;
    g.translate(W, 0); g.scale(-1, 1);
    g.drawImage(video, v.ox, v.oy, v.dw, v.dh);
    g.restore();
  }
  if (S.game && (bermain || S.layar === 'intro' || S.layar === 'hasil')) S.game.gambarLatar(g);

  if (S.sumber && S.layar !== 'beranda') {
    if (S.jumlah === 2 && S.layar !== 'kalibrasi') {
      g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 6; g.setLineDash([18, 16]);
      g.beginPath(); g.moveTo(W / 2, H * 0.13); g.lineTo(W / 2, H); g.stroke(); g.setLineDash([]);
    }
    S.pemain.forEach((p, i) => G.gambarKerangka(g, p, WARNA[i]));
  }
  if (S.game && bermain) S.game.gambar(g, S.pemain);
  if (S.layar === 'kalibrasi') gambarKalibrasi();
  if (bermain) gambarHUD();
  G.gambarEfek(g);
  if (S.layar === 'hitung') {
    const d = Math.ceil(S.hitung), pecahan = S.hitung - Math.floor(S.hitung);
    G.tulis(g, String(d), W / 2, H * 0.5, H * (0.28 + pecahan * 0.12), '#facc15');
    G.tulis(g, 'Berdiri tegak, bersiap!', W / 2, H * 0.76, H * 0.05, '#fff');
  }
}

function gambarKalibrasi() {
  const { H } = L;
  L.zona.forEach((z, i) => {
    const siap = pemainSiap(i), ada = S.pemain[i]?.ada;
    const m = 22, x = z.x0 + m, w = z.x1 - z.x0 - m * 2, y = H * 0.05, h = H * 0.78;
    g.lineWidth = 8; g.strokeStyle = siap ? '#22c55e' : WARNA[i];
    g.setLineDash(siap ? [] : [22, 16]);
    g.beginPath(); g.roundRect(x, y, w, h, 28); g.stroke(); g.setLineDash([]);
    G.tulis(g, NAMA[i].toUpperCase(), (z.x0 + z.x1) / 2, y + H * 0.06, H * 0.055, WARNA[i]);
    G.tulis(g, siap ? 'Siap ✓' : ada ? 'Masuk ke area ini' : 'Menunggu pemain…', (z.x0 + z.x1) / 2, y + H * 0.125, H * 0.038, siap ? '#86efac' : '#fff');
  });
  if (S.kalibSiap > 0) {
    const lebar = L.W * 0.4, x = (L.W - lebar) / 2, y = H * 0.74;
    g.fillStyle = 'rgba(30,27,75,0.6)'; g.beginPath(); g.roundRect(x, y, lebar, 22, 11); g.fill();
    g.fillStyle = '#22c55e'; g.beginPath(); g.roundRect(x, y, lebar * Math.min(1, S.kalibSiap / 2), 22, 11); g.fill();
  }
}

function gambarHUD() {
  const { W, H } = L, t = H * 0.1, y = H * 0.02, info = S.game.constructor.info;
  const kotak = (x, lebar, warna, label, nilai, rata) => {
    g.fillStyle = warna; g.strokeStyle = '#1e1b4b'; g.lineWidth = 5;
    g.beginPath(); g.roundRect(x, y, lebar, t, 20); g.fill(); g.stroke();
    const tepi = rata === 'left' ? x + lebar * 0.08 : x + lebar * 0.92;
    const lain = rata === 'left' ? x + lebar * 0.92 : x + lebar * 0.08;
    G.tulis(g, label, tepi, y + t / 2, t * 0.3, '#fff', { rata, garis: null });
    G.tulis(g, String(nilai), lain, y + t / 2, t * 0.68, '#fff', { rata: rata === 'left' ? 'right' : 'left' });
  };
  const lebar = Math.min(W * 0.3, 420);
  kotak(W * 0.02, lebar, WARNA[0], NAMA[0], S.game.skor[0], 'left');
  if (S.jumlah === 2) kotak(W * 0.98 - lebar, lebar, WARNA[1], NAMA[1], S.game.skor[1], 'right');
  // Jam di tengah
  const sisa = S.layar === 'main' ? Math.max(0, S.sisa) : S.durasi;
  const r = t * 0.62, cx = W / 2, cy = y + t / 2 + 4;
  g.fillStyle = '#fffdf5'; g.strokeStyle = '#1e1b4b'; g.lineWidth = 5;
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill(); g.stroke();
  g.strokeStyle = sisa <= 5 ? '#ef4444' : info.warna; g.lineWidth = r * 0.2;
  g.beginPath(); g.arc(cx, cy, r * 0.78, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (sisa / S.durasi)); g.stroke();
  G.tulis(g, String(Math.ceil(sisa)), cx, cy + 2, r * 0.8, '#1e1b4b', { garis: null });
  G.tulis(g, info.nama, cx, y + t + H * 0.04, H * 0.03, '#fff');
  // Peringatan pemain tidak terlihat
  S.pemain.forEach((p, i) => {
    if (!p.ada) G.tulis(g, `${NAMA[i]} tidak terlihat`, (L.zona[i].x0 + L.zona[i].x1) / 2, H * 0.5, H * 0.045, '#fff');
  });
}

/* ------------------------------ Masukan ------------------------------- */
document.querySelectorAll('[data-mulai]').forEach((b) => b.addEventListener('click', () => {
  S.bot = $('cek-bot').checked || q.get('bot') === '1';
  mulaiSumber(b.dataset.mulai, Number(b.dataset.jumlah));
}));
$('pesan-uji').onclick = () => mulaiSumber('uji', S.jumlah);
$('pesan-kembali').onclick = keBeranda;
$('kalib-satu').onclick = () => { S.jumlah = 1; tataZona(); S.pemain = [KOSONG()]; S.kalibSiap = 0; $('kalib-satu').hidden = true; };
$('kalib-kembali').onclick = keBeranda;
$('btn-turnamen').onclick = () => mulaiRangkaian(semuaGame(), true);
$('btn-reset').onclick = () => { S.sesi = sesiBaru(); bukaMenu(); };
$('btn-beranda').onclick = keBeranda;
$('intro-mulai').onclick = () => { suara.klik(); mulaiHitung(); };
$('hasil-lanjut').onclick = () => { suara.klik(); lanjut(); };
$('akhir-lagi').onclick = () => mulaiRangkaian(semuaGame(), true);
$('akhir-menu').onclick = () => { S.sesi = sesiBaru(); bukaMenu(); };

$('daftar-game').innerHTML = DAFTAR_GAME.map((K, i) =>
  `<button class="kartu-game" data-game="${i}" style="background:${K.info.warna}"><b>${K.info.nama}</b><span>${K.info.slogan}</span></button>`).join('');
document.querySelectorAll('[data-game]').forEach((b) => b.addEventListener('click', () => mulaiRangkaian([Number(b.dataset.game)], false)));

addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'enter') {
    if (S.layar === 'intro') { e.preventDefault(); mulaiHitung(); }
    else if (S.layar === 'hasil') { e.preventDefault(); lanjut(); }
  } else if (k === 'escape') {
    if (['intro', 'hitung', 'main', 'hasil', 'akhir'].includes(S.layar)) bukaMenu();
    else if (S.layar === 'menu' || S.layar === 'kalibrasi') keBeranda();
  } else if (k === 'm') suara.setBisu(!suara.bisu);
  else if (k === 'f') {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }
});

/* ------------------------------- Mulai -------------------------------- */
ukur();
let lalu = performance.now();
function bingkai(now) {
  const dt = Math.min(0.05, (now - lalu) / 1000);
  lalu = now;
  tick(dt);
  gambar();
}
function putar(now) {
  bingkai(now);
  requestAnimationFrame(putar);
}
// Cadangan: bila browser menahan requestAnimationFrame (mis. jendela tidak digambar),
// permainan tetap berjalan lewat timer.
function jagaPutaran() {
  setInterval(() => { const now = performance.now(); if (now - lalu > 250) bingkai(now); }, 33);
}

// Kait untuk pengujian otomatis (lihat README): langkah(dt, n) memajukan waktu secara manual.
window.__uji = {
  S, L, sim,
  langkah(dt = 1 / 60, n = 1) { for (let i = 0; i < n; i++) tick(dt); gambar(); return S.layar; },
  mulai: mulaiSumber,
  turnamen: () => mulaiRangkaian(semuaGame(), true),
  satu: (i) => mulaiRangkaian([i], false),
};

if (q.get('manual') === '1') gambar(); else { requestAnimationFrame(putar); jagaPutaran(); }
if (q.get('uji') === '1') {
  mulaiSumber('uji', q.get('pemain') === '1' ? 1 : 2).then(() => { if (S.auto) mulaiRangkaian(semuaGame(), true); });
}
