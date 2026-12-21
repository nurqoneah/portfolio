import { STICKERS, drawSticker, geomFromLandmarks } from './stickers.js';
import { FRAMES, renderStrip } from './strip.js';
import { renderNewspaper } from './newspaper.js';
import { DITHERS, hitungBukanSatuBit } from './dither.js';
import { canvasToEscPos, cetakSerial, cetakUsb, dukungSerial, dukungUsb } from './escpos.js';
import { makeTestStills } from './testimages.js';

const W = 960;
const H = 720;
const $ = (id) => document.getElementById(id);
const jeda = (ms) => new Promise((r) => setTimeout(r, ms));

const FILTERS = [
  { id: 'normal', name: 'Asli', css: 'none' },
  { id: 'cerah', name: 'Cerah', css: 'brightness(1.12) saturate(1.35) contrast(1.05)' },
  { id: 'hangat', name: 'Hangat', css: 'sepia(0.35) saturate(1.4) brightness(1.05)' },
  { id: 'dingin', name: 'Dingin', css: 'saturate(1.1) hue-rotate(-12deg) brightness(1.05) contrast(1.05)' },
  { id: 'bw', name: 'Hitam putih', css: 'grayscale(1) contrast(1.15)' },
  { id: 'sepia', name: 'Sepia', css: 'sepia(0.9) contrast(1.05)' },
  { id: 'jadul', name: 'Jadul', css: 'sepia(0.5) contrast(1.25) saturate(0.8) brightness(0.95)', vinyet: true },
  { id: 'pop', name: 'Pop', css: 'saturate(2.1) contrast(1.2)' },
];

const state = {
  mode: 'camera', // 'camera' | 'still'
  stills: [],
  stillIndex: 0,
  filter: 'normal',
  sticker: 'none',
  timer: 3,
  shots: [],
  sibuk: false,
  faces: [],
  landmarker: null,
  stream: null,
  frame: 'putih',
  lebar: 58,
  seed: Math.floor(Math.random() * 100000),
  tabAktif: 'strip',
  stripCanvas: null,
  koranCanvas: null,
};

const video = $('video');
const live = $('live');
const ctx = live.getContext('2d');
const raw = document.createElement('canvas');
raw.width = W;
raw.height = H;
const rctx = raw.getContext('2d', { willReadFrequently: true });

// ---------------------------------------------------------------- deteksi wajah
let cap = 0;
function capWaktu() {
  cap = Math.max(cap + 1, Math.round(performance.now()));
  return cap;
}

async function muatDeteksiWajah() {
  const el = $('status-wajah');
  try {
    const mp = await import('../vendor/mediapipe/vision_bundle.mjs');
    state.mp = mp;
    const fileset = await mp.FilesetResolver.forVisionTasks('vendor/mediapipe/wasm');
    state.landmarker = await mp.FaceLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: 'models/face_landmarker.task', delegate: 'CPU' },
      runningMode: 'VIDEO',
      numFaces: 4,
    });
    el.textContent = 'Deteksi wajah siap';
    el.className = 'lencana siap';
  } catch (e) {
    console.error('Deteksi wajah gagal dimuat', e);
    el.textContent = 'Deteksi wajah gagal dimuat (stiker tidak aktif)';
    el.className = 'lencana gagal';
  }
}

function deteksi(kanvas) {
  if (!state.landmarker) return [];
  try {
    const hasil = state.landmarker.detectForVideo(kanvas, capWaktu());
    return (hasil.faceLandmarks || []).map((lm) => geomFromLandmarks(lm, W, H));
  } catch (e) {
    console.warn('Deteksi wajah gagal pada frame ini', e);
    return [];
  }
}

/** Landmark mentah (x, y, z ternormalisasi) untuk semua wajah, dipakai model 3D. */
function deteksiMentah(kanvas) {
  if (!state.landmarker) return [];
  try {
    return state.landmarker.detectForVideo(kanvas, capWaktu()).faceLandmarks || [];
  } catch (e) {
    console.warn('Deteksi wajah gagal pada frame ini', e);
    return [];
  }
}

// ---------------------------------------------------------------- wajah 3D
const tiga = { ctl: null, segitiga: null, modul: null };

async function scan3D() {
  if (!state.landmarker) {
    pesanKamera('Deteksi wajah belum siap atau gagal dimuat, jadi scan 3D belum bisa dipakai.');
    return;
  }
  renderFrame(); // menyegarkan frame mentah (tanpa filter dan stiker) di kanvas `raw`
  const wajah = deteksiMentah(raw);
  if (!wajah.length) {
    if ($('layar-3d').hidden) pesanKamera('Wajah tidak terdeteksi. Hadapkan wajah ke kamera dengan cahaya cukup, lalu coba lagi.');
    else $('info-3d').textContent = 'Wajah tidak terdeteksi. Hadapkan wajah ke kamera, lalu tekan Scan ulang.';
    return;
  }
  pesanKamera('');
  tiga.modul ??= await import('./wajah3d.js');
  tiga.segitiga ??= tiga.modul.segitigaDariTesselasi(state.mp.FaceLandmarker.FACE_LANDMARKS_TESSELATION);
  $('layar-foto').hidden = true;
  $('layar-hasil').hidden = true;
  $('layar-3d').hidden = false;
  if (!tiga.ctl) {
    tiga.ctl = tiga.modul.buat3D($('wadah-3d'));
    buatChip('pilih-mode3d', tiga.modul.MODE_3D, 'foto', (v) => tiga.ctl.setMode(v));
  }
  tiga.ctl.ukur();
  tiga.ctl.tampilkan(wajah, raw, tiga.segitiga, true);
  $('live-3d').disabled = state.mode !== 'camera';
  if (state.mode !== 'camera') $('live-3d').checked = false;
  const info = tiga.ctl.info();
  $('info-3d').textContent = `${info.wajah} wajah terdeteksi, ${info.segitiga.toLocaleString('id-ID')} segitiga.`;
  window.scrollTo(0, 0);
}

function langsung3D() {
  renderFrame();
  const wajah = deteksiMentah(raw);
  if (wajah.length) tiga.ctl.tampilkan(wajah, raw, tiga.segitiga, false);
}

// ---------------------------------------------------------------- dunia 3D
const dunia = { ctl: null, modul: null };

async function masukDunia() {
  if (!state.landmarker) {
    pesanKamera('Deteksi wajah belum siap atau gagal dimuat, jadi dunia 3D belum bisa dipakai.');
    return;
  }
  renderFrame();
  const wajah = deteksiMentah(raw);
  if (!wajah.length) {
    const teks = 'Wajah tidak terdeteksi. Hadapkan wajah ke kamera dengan cahaya cukup, lalu coba lagi.';
    if ($('layar-3d').hidden) pesanKamera(teks);
    else $('info-3d').textContent = teks;
    return;
  }
  pesanKamera('');
  tiga.modul ??= await import('./wajah3d.js');
  tiga.segitiga ??= tiga.modul.segitigaDariTesselasi(state.mp.FaceLandmarker.FACE_LANDMARKS_TESSELATION);
  dunia.modul ??= await import('./dunia3d.js');
  $('layar-foto').hidden = true;
  $('layar-3d').hidden = true;
  $('layar-hasil').hidden = true;
  $('layar-dunia').hidden = false;
  dunia.ctl?.hentikan();
  $('hud-dunia').textContent = '⭐ 0 / 12';
  dunia.ctl = dunia.modul.buatDunia($('wadah-dunia'), {
    daftarWajah: wajah,
    sumber: raw,
    segitiga: tiga.segitiga,
    saatBintang: (n, total) => {
      $('hud-dunia').textContent = n >= total ? `⭐ ${n} / ${total}  Semua terkumpul!` : `⭐ ${n} / ${total}`;
    },
  });
  window.scrollTo(0, 0);
}

function keluarDunia() {
  dunia.ctl?.hentikan();
  dunia.ctl = null;
  $('layar-dunia').hidden = true;
  $('layar-foto').hidden = false;
}

function kembaliDari3D() {
  $('layar-3d').hidden = true;
  $('layar-foto').hidden = false;
}

// ---------------------------------------------------------------- gambar frame
function gambarCover(c, sumber, sw, sh) {
  const skala = Math.max(W / sw, H / sh);
  const dw = sw * skala;
  const dh = sh * skala;
  c.drawImage(sumber, (W - dw) / 2, (H - dh) / 2, dw, dh);
}

function renderFrame() {
  let faces = [];
  if (state.mode === 'camera') {
    if (video.readyState < 2 || !video.videoWidth) {
      ctx.fillStyle = '#16130f';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#8a8172';
      ctx.font = '28px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Menunggu kamera…', W / 2, H / 2);
      return;
    }
    rctx.save();
    rctx.translate(W, 0);
    rctx.scale(-1, 1); // cermin, supaya terasa seperti berkaca
    gambarCover(rctx, video, video.videoWidth, video.videoHeight);
    rctx.restore();
    if (state.sticker !== 'none') state.faces = deteksi(raw);
    faces = state.faces;
  } else {
    const s = state.stills[state.stillIndex];
    if (!s) return;
    rctx.drawImage(s.canvas, 0, 0, W, H);
    if (!s.faces && state.landmarker) s.faces = deteksi(s.canvas);
    faces = s.faces || [];
  }

  const f = FILTERS.find((x) => x.id === state.filter) || FILTERS[0];
  ctx.filter = f.css;
  ctx.drawImage(raw, 0, 0);
  ctx.filter = 'none';
  if (f.vinyet) {
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.8);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.6)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  if (state.sticker !== 'none') faces.forEach((g) => drawSticker(ctx, state.sticker, g));
}

function putaran() {
  if (!$('layar-foto').hidden) renderFrame();
  else if (!$('layar-3d').hidden && tiga.ctl && $('live-3d').checked && state.mode === 'camera') langsung3D();
  requestAnimationFrame(putaran);
}

// ---------------------------------------------------------------- sumber gambar
function pesanKamera(teks) {
  const el = $('pesan-kamera');
  el.hidden = !teks;
  el.textContent = teks || '';
}

function matikanKamera() {
  if (state.stream) state.stream.getTracks().forEach((t) => t.stop());
  state.stream = null;
  video.srcObject = null;
}

async function pakaiKamera() {
  state.mode = 'camera';
  tandaiSumber();
  pesanKamera('');
  if (!navigator.mediaDevices?.getUserMedia) {
    pesanKamera('Browser ini tidak mengizinkan kamera di alamat ini. Buka lewat http://localhost, atau pakai "Gambar uji" / "Unggah foto".');
    return;
  }
  try {
    matikanKamera();
    state.stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 960 }, facingMode: 'user' },
      audio: false,
    }).catch((e) => {
      // sebagian kamera menolak permintaan resolusi; coba lagi tanpa syarat apa pun
      if (e.name === 'OverconstrainedError' || e.name === 'NotReadableError') {
        return navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      throw e;
    });
    video.srcObject = state.stream;
    await video.play();
  } catch (e) {
    console.warn('Kamera tidak bisa dibuka', e);
    const sebab = {
      NotAllowedError: 'Izin kamera ditolak. Klik ikon di kiri alamat (gembok/kamera), setel Kamera ke "Izinkan", lalu tekan tombol Kamera di panel kanan.',
      NotReadableError: 'Kamera sedang dipakai aplikasi lain (Zoom, Teams, aplikasi Kamera, atau tab lain), atau dimatikan lewat tombol kamera di keyboard. Tutup aplikasi itu, lalu tekan tombol Kamera di panel kanan.',
      NotFoundError: 'Tidak ada kamera yang terdeteksi. Pastikan kamera terpasang dan aktif.',
      OverconstrainedError: 'Kamera tidak mendukung pengaturan yang diminta.',
      AbortError: 'Kamera gagal dimulai. Coba tekan tombol Kamera di panel kanan sekali lagi.',
    }[e.name] || 'Kamera tidak bisa dibuka.';
    pesanKamera(`[${e.name || 'galat'}] ${sebab} Sementara itu bisa pakai "Gambar uji" atau "Unggah foto".`);
  }
}

function pakaiStill(stills) {
  matikanKamera();
  state.mode = 'still';
  state.stills = stills;
  state.stillIndex = 0;
  tandaiSumber();
  pesanKamera('');
  renderFrame();
}

function tandaiSumber() {
  $('btn-kamera').classList.toggle('utama', state.mode === 'camera');
  $('btn-uji').classList.toggle('utama', state.mode === 'still');
}

async function unggah(files) {
  const stills = [];
  for (const file of Array.from(files).slice(0, 4)) {
    const bmp = await createImageBitmap(file);
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const skala = Math.max(W / bmp.width, H / bmp.height);
    c.getContext('2d').drawImage(bmp, (W - bmp.width * skala) / 2, (H - bmp.height * skala) / 2, bmp.width * skala, bmp.height * skala);
    stills.push({ canvas: c, faces: null });
  }
  if (stills.length) pakaiStill(stills);
}

// ---------------------------------------------------------------- sesi foto
async function hitungMundur(detik) {
  const el = $('hitung');
  el.hidden = false;
  for (let i = detik; i > 0; i--) {
    el.textContent = i;
    await jeda(state.mode === 'still' ? 350 : 1000);
  }
  el.hidden = true;
}

function perbaruiThumbs() {
  [...$('thumbs').children].forEach((el, i) => {
    el.innerHTML = '';
    el.classList.toggle('terisi', !!state.shots[i]);
    if (state.shots[i]) el.appendChild(state.shots[i].cloneNode(true)).getContext('2d').drawImage(state.shots[i], 0, 0);
    else el.textContent = i + 1;
  });
}

async function mulaiSesi() {
  if (state.sibuk) return;
  state.sibuk = true;
  $('btn-mulai').disabled = true;
  state.shots = [];
  perbaruiThumbs();
  try {
    for (let i = 0; i < 4; i++) {
      if (state.mode === 'still') state.stillIndex = i % state.stills.length;
      await hitungMundur(state.mode === 'still' ? 1 : state.timer);
      renderFrame();
      const salinan = document.createElement('canvas');
      salinan.width = W;
      salinan.height = H;
      salinan.getContext('2d').drawImage(live, 0, 0);
      state.shots.push(salinan);
      const kilat = $('kilat');
      kilat.classList.add('nyala');
      await jeda(60);
      kilat.classList.remove('nyala');
      perbaruiThumbs();
      await jeda(state.mode === 'still' ? 200 : 900);
    }
    tampilkanHasil();
  } finally {
    state.sibuk = false;
    $('btn-mulai').disabled = false;
  }
}

// ---------------------------------------------------------------- hasil
const tanggalPanjang = () =>
  new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const tanggalPendek = () => new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

function renderStripHasil() {
  state.stripCanvas = renderStrip(state.shots, {
    frame: state.frame,
    title: $('strip-judul').value,
    dateText: $('strip-tanggal').checked ? tanggalPendek() : '',
  });
  $('wadah-strip').replaceChildren(state.stripCanvas);
}

function opsiKoran() {
  return {
    lebar: state.lebar,
    seed: state.seed,
    judul: $('koran-judul').value,
    namaKoran: $('koran-nama').value,
    tanggal: tanggalPanjang(),
    tata: $('koran-tata').value,
    fotoUtama: Number($('koran-utama').value),
    metode: $('koran-metode').value,
    kecerahan: Number($('koran-cerah').value),
    kontras: Number($('koran-kontras').value),
  };
}

function renderKoranHasil() {
  const c = renderNewspaper(state.shots, opsiKoran());
  state.koranCanvas = c;
  $('wadah-koran').replaceChildren(c);
  $('out-cerah').textContent = $('koran-cerah').value;
  $('out-kontras').textContent = $('koran-kontras').value;
  const panjangMm = Math.round(c.height / 8);
  $('koran-info').textContent =
    `Ukuran cetak: ${c.dataset.lebarCetakMm} × ${panjangMm} mm (${c.width} × ${c.height} titik) di kertas ${c.dataset.lebarKertasMm} mm.`;
}

function tampilkanHasil() {
  $('layar-foto').hidden = true;
  $('layar-hasil').hidden = false;
  renderStripHasil();
  renderKoranHasil();
  window.scrollTo(0, 0);
}

function fotoUlang() {
  state.shots = [];
  state.stillIndex = 0;
  perbaruiThumbs();
  $('layar-hasil').hidden = true;
  $('layar-foto').hidden = false;
}

function pilihTab(nama) {
  state.tabAktif = nama;
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('aktif', t.dataset.tab === nama));
  $('tab-strip').hidden = nama !== 'strip';
  $('tab-koran').hidden = nama !== 'koran';
}

// ---------------------------------------------------------------- unduh & cetak
function capBerkas() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function unduh(canvas, nama) {
  canvas.toBlob((blob) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nama;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }, 'image/png');
}

// ---------------------------------------------------------------- WhatsApp & bagikan
const keBlob = (canvas) => new Promise((r) => canvas.toBlob(r, 'image/png'));

/** "0812-3456 789" -> "628123456789"; kosong jika tidak ada angka. */
export function rapikanNomorWa(teks) {
  let n = (teks || '').replace(/\D/g, '');
  if (n.startsWith('0')) n = '62' + n.slice(1);
  else if (n.startsWith('8')) n = '62' + n;
  return n;
}

/**
 * WhatsApp tidak menerima gambar lewat tautan, jadi gambar disalin ke papan klip,
 * lalu obrolan WhatsApp dibuka dan pengguna tinggal menempel (Ctrl+V) dan mengirim.
 */
async function kirimWa(jenis) {
  const canvas = jenis === 'strip' ? state.stripCanvas : state.koranCanvas;
  const st = $(`${jenis}-wa-status`);
  const nomor = rapikanNomorWa($(`${jenis}-wa-nomor`).value);
  if ($(`${jenis}-wa-nomor`).value.trim() && nomor.length < 9) {
    st.textContent = 'Nomor WhatsApp terlalu pendek. Periksa lagi, atau kosongkan untuk memilih kontak di WhatsApp.';
    return;
  }
  // jendela dibuka dulu selagi masih dalam klik pengguna, supaya tidak diblokir browser
  const jendela = window.open(nomor ? `https://wa.me/${nomor}` : 'https://web.whatsapp.com/', '_blank');
  let tersalin = false;
  try {
    const blob = await keBlob(canvas);
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    tersalin = true;
  } catch (e) {
    console.warn('Gagal menyalin gambar', e);
  }
  if (!tersalin) {
    unduh(canvas, `${jenis === 'strip' ? 'strip-foto' : 'koran-thermal'}-${capBerkas()}.png`);
    st.textContent = 'Gambar tidak bisa disalin otomatis, jadi diunduh. Lampirkan berkas itu di obrolan WhatsApp.';
  } else if (!jendela) {
    st.textContent = 'Gambar sudah disalin, tetapi browser memblokir jendela WhatsApp. Buka WhatsApp sendiri, lalu tekan Ctrl+V dan kirim.';
  } else {
    st.textContent = 'Gambar sudah disalin. Di obrolan WhatsApp yang terbuka, tekan Ctrl+V lalu kirim.';
  }
}

/** Lembar bagikan bawaan sistem (praktis di HP/tablet: pilih WhatsApp dari daftar). */
async function bagikan(jenis) {
  const canvas = jenis === 'strip' ? state.stripCanvas : state.koranCanvas;
  const st = $(`${jenis}-wa-status`);
  try {
    const file = new File([await keBlob(canvas)], `${jenis === 'strip' ? 'strip-foto' : 'koran-mini'}.png`, { type: 'image/png' });
    if (!navigator.canShare?.({ files: [file] })) {
      st.textContent = 'Browser ini tidak mendukung bagikan berkas. Pakai "Kirim ke WhatsApp" atau "Unduh PNG".';
      return;
    }
    await navigator.share({ files: [file], title: 'Photobooth' });
    st.textContent = '';
  } catch (e) {
    if (e.name !== 'AbortError') st.textContent = 'Gagal membagikan: ' + (e.message || e.name);
  }
}

/** Menyiapkan halaman cetak: ukuran kertas lewat @page, gambar dengan ukuran fisik dalam mm. */
export function siapkanCetak(canvas, { lebarHalamanMm, tinggiHalamanMm, lebarGambarMm, salinan = 1, marginMm = 0, rata = 'center' }) {
  $('gaya-halaman-cetak').textContent =
    `@page { size: ${lebarHalamanMm}mm ${tinggiHalamanMm}mm; margin: ${marginMm}mm; }\n` +
    `@media print { #area-cetak { justify-content: ${rata}; width: 100%; } ` +
    `#area-cetak img { width: ${lebarGambarMm}mm; height: auto; } }`;
  const url = canvas.toDataURL('image/png');
  const area = $('area-cetak');
  area.replaceChildren();
  const muat = [];
  for (let i = 0; i < salinan; i++) {
    const img = new Image();
    muat.push(new Promise((r) => { img.onload = r; img.onerror = r; }));
    img.src = url;
    area.appendChild(img);
  }
  return Promise.all(muat);
}

async function cetakStrip() {
  const jenis = $('strip-kertas').value;
  const opsi = {
    '4r2': { lebarHalamanMm: 101.6, tinggiHalamanMm: 152.4, lebarGambarMm: 50.8, salinan: 2 },
    strip: { lebarHalamanMm: 50.8, tinggiHalamanMm: 152.4, lebarGambarMm: 50.8 },
    a4: { lebarHalamanMm: 210, tinggiHalamanMm: 297, lebarGambarMm: 50.8, marginMm: 10, rata: 'flex-start' },
  }[jenis];
  await siapkanCetak(state.stripCanvas, opsi);
  window.print();
}

async function cetakKoran() {
  const c = state.koranCanvas;
  const tinggiMm = Math.ceil(c.height / 8) + 6; // 8 titik per mm, ditambah sedikit ruang sobek
  await siapkanCetak(c, {
    lebarHalamanMm: Number(c.dataset.lebarKertasMm),
    tinggiHalamanMm: tinggiMm,
    lebarGambarMm: Number(c.dataset.lebarCetakMm),
  });
  window.print();
}

async function cetakLangsung(jalur) {
  const st = $('escpos-status');
  try {
    const bytes = canvasToEscPos(state.koranCanvas);
    st.textContent = `Mengirim ${bytes.length.toLocaleString('id-ID')} byte ke printer…`;
    if (jalur === 'serial') await cetakSerial(bytes, Number($('escpos-baud').value));
    else await cetakUsb(bytes);
    st.textContent = 'Terkirim. Kalau printer diam atau mencetak karakter acak, pakai tombol Cetak biasa.';
  } catch (e) {
    st.textContent = 'Gagal: ' + (e.message || e.name);
  }
}

// ---------------------------------------------------------------- UI
function buatChip(wadah, daftar, aktif, saatPilih) {
  const el = $(wadah);
  el.replaceChildren(
    ...daftar.map((d) => {
      const b = document.createElement('button');
      b.className = 'chip' + (d.id === aktif ? ' aktif' : '');
      b.textContent = d.name;
      b.dataset.nilai = d.id;
      return b;
    })
  );
  pasangChip(wadah, saatPilih);
}

function pasangChip(wadah, saatPilih) {
  $(wadah).addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    [...$(wadah).children].forEach((c) => c.classList.toggle('aktif', c === b));
    saatPilih(b.dataset.nilai);
  });
}

function tandaiChip(wadah, nilai) {
  [...$(wadah).children].forEach((c) => c.classList.toggle('aktif', c.dataset.nilai === String(nilai)));
}

function init() {
  buatChip('pilih-filter', FILTERS, state.filter, (v) => { state.filter = v; renderFrame(); });
  buatChip('pilih-stiker', STICKERS, state.sticker, (v) => { state.sticker = v; renderFrame(); });
  buatChip('pilih-bingkai', FRAMES, state.frame, (v) => { state.frame = v; renderStripHasil(); });
  pasangChip('pilih-timer', (v) => { state.timer = Number(v); });
  tandaiChip('pilih-timer', state.timer);
  pasangChip('pilih-lebar', (v) => { state.lebar = Number(v); renderKoranHasil(); });
  tandaiChip('pilih-lebar', state.lebar);

  $('koran-metode').replaceChildren(...DITHERS.map((d) => new Option(d.name, d.id)));

  $('btn-mulai').addEventListener('click', mulaiSesi);
  $('btn-scan3d').addEventListener('click', scan3D);
  $('scan-ulang-3d').addEventListener('click', scan3D);
  $('kembali-3d').addEventListener('click', kembaliDari3D);
  $('putar-3d').addEventListener('change', (e) => tiga.ctl?.setPutarOtomatis(e.target.checked));
  $('simpan-3d').addEventListener('click', () => unduh(tiga.ctl.kanvas(), `wajah-3d-${capBerkas()}.png`));
  $('btn-dunia').addEventListener('click', masukDunia);
  $('dunia-dari-3d').addEventListener('click', masukDunia);
  $('dunia-keluar').addEventListener('click', keluarDunia);
  $('dunia-depan').addEventListener('click', () => dunia.ctl?.lihatDepan());
  $('dunia-belakang').addEventListener('click', () => dunia.ctl?.lihatBelakang());
  $('dunia-simpan').addEventListener('click', () => unduh(dunia.ctl.gambar(), `dunia-3d-${capBerkas()}.png`));
  document.querySelectorAll('.dpad button').forEach((b) => {
    const nyala = (v) => (e) => { e.preventDefault(); dunia.ctl?.setKunci(b.dataset.aksi, v); };
    b.addEventListener('pointerdown', nyala(true));
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, nyala(false));
  });
  $('btn-kamera').addEventListener('click', pakaiKamera);
  $('btn-uji').addEventListener('click', () => pakaiStill(makeTestStills(W, H)));
  $('unggah').addEventListener('change', (e) => unggah(e.target.files));
  $('btn-ulangi').addEventListener('click', fotoUlang);
  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => pilihTab(t.dataset.tab)));

  $('strip-judul').addEventListener('input', renderStripHasil);
  $('strip-tanggal').addEventListener('change', renderStripHasil);
  $('strip-unduh').addEventListener('click', () => unduh(state.stripCanvas, `strip-foto-${capBerkas()}.png`));
  $('strip-cetak').addEventListener('click', cetakStrip);

  for (const id of ['koran-judul', 'koran-nama', 'koran-cerah', 'koran-kontras']) $(id).addEventListener('input', renderKoranHasil);
  for (const id of ['koran-tata', 'koran-utama', 'koran-metode']) $(id).addEventListener('change', renderKoranHasil);
  $('koran-acak').addEventListener('click', () => {
    state.seed = Math.floor(Math.random() * 100000);
    $('koran-judul').value = '';
    renderKoranHasil();
  });
  $('koran-unduh').addEventListener('click', () => unduh(state.koranCanvas, `koran-thermal-${state.lebar}mm-${capBerkas()}.png`));
  $('koran-cetak').addEventListener('click', cetakKoran);
  for (const jenis of ['strip', 'koran']) {
    $(`${jenis}-wa`).addEventListener('click', () => kirimWa(jenis));
    $(`${jenis}-bagikan`).addEventListener('click', () => bagikan(jenis));
  }
  $('escpos-serial').addEventListener('click', () => cetakLangsung('serial'));
  $('escpos-usb').addEventListener('click', () => cetakLangsung('usb'));
  $('escpos-serial').disabled = !dukungSerial();
  $('escpos-usb').disabled = !dukungUsb();

  muatDeteksiWajah();
  if (new URLSearchParams(location.search).has('uji')) pakaiStill(makeTestStills(W, H));
  else pakaiKamera();
  requestAnimationFrame(putaran);
}

init();

// Pegangan untuk pengujian dari konsol browser.
window.__pb = {
  state, renderFrame, mulaiSesi, tampilkanHasil, renderStripHasil, renderKoranHasil, pilihTab,
  siapkanCetak, rapikanNomorWa, scan3D, tiga, masukDunia, dunia, canvasToEscPos, hitungBukanSatuBit, makeTestStills, pakaiStill,
};
