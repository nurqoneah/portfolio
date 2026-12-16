// Kamera + MediaPipe Pose Landmarker (numPoses: 2) dan pembagian pemain kiri/kanan.
const VERSI = '0.10.14';
const CDN_LIB = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSI}`;
const CDN_MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

async function ada(url) {
  try { const r = await fetch(url, { method: 'HEAD' }); return r.ok; } catch { return false; }
}

export class KameraPose {
  constructor(video) {
    this.video = video;
    this.landmarker = null;
    this.terakhir = [];
    this.tAkhir = -1;
    this.sumberLib = '';
  }

  async mulai(status = () => {}) {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Browser ini tidak mendukung akses kamera.');
    status('Meminta izin kamera…');
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }, audio: false,
    });
    this.video.srcObject = stream;
    await this.video.play();

    status('Memuat pendeteksi gerakan…');
    const libLokal = new URL('../vendor/tasks-vision', import.meta.url).href;
    const modelLokal = new URL('../vendor/pose_landmarker_lite.task', import.meta.url).href;
    const lib = (await ada(`${libLokal}/vision_bundle.mjs`)) ? libLokal : CDN_LIB;
    const model = (await ada(modelLokal)) ? modelLokal : CDN_MODEL;
    this.sumberLib = lib === libLokal ? 'lokal' : 'CDN';

    const vision = await import(/* @vite-ignore */ `${lib}/vision_bundle.mjs`);
    const fileset = await vision.FilesetResolver.forVisionTasks(`${lib}/wasm`);
    const buat = (delegate) => vision.PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: model, delegate },
      runningMode: 'VIDEO',
      numPoses: 2,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
    try { this.landmarker = await buat('GPU'); }
    catch { this.landmarker = await buat('CPU'); }
    status('Siap');
  }

  // Hasil: daftar pose, tiap pose 33 titik {x,y,v} ternormalisasi 0..1, sudah dicerminkan.
  baca() {
    const v = this.video;
    if (!this.landmarker || v.readyState < 2) return this.terakhir;
    if (v.currentTime === this.tAkhir) return this.terakhir;
    this.tAkhir = v.currentTime;
    try {
      const r = this.landmarker.detectForVideo(v, performance.now());
      this.terakhir = (r.landmarks || []).map((lm) => lm.map((p) => ({ x: 1 - p.x, y: p.y, v: p.visibility ?? 1 })));
    } catch (e) {
      console.warn('Deteksi pose gagal:', e);
    }
    return this.terakhir;
  }

  berhenti() {
    const s = this.video.srcObject;
    if (s) s.getTracks().forEach((t) => t.stop());
    this.video.srcObject = null;
  }
}

// Ukuran video saat digambar "cover" memenuhi layar.
export function tataVideo(video, L) {
  const va = (video.videoWidth || 16) / (video.videoHeight || 9);
  const sa = L.W / L.H;
  let dw, dh;
  if (va > sa) { dh = L.H; dw = dh * va; } else { dw = L.W; dh = dw / va; }
  return { ox: (L.W - dw) / 2, oy: (L.H - dh) / 2, dw, dh };
}

const tengah = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
export const KOSONG = () => ({ ada: false, pts: null, tangan: [], kepala: null, bahu: null, pinggul: null, torso: 0, lengkap: false });

// Dari 33 titik (piksel layar) menjadi ringkasan yang dipakai game.
export function ringkas(pts) {
  const bahu = tengah(pts[11], pts[12]);
  const pinggul = tengah(pts[23], pts[24]);
  const lebarBahu = Math.hypot(pts[11].x - pts[12].x, pts[11].y - pts[12].y);
  const pinggulTampak = (pts[23].v + pts[24].v) / 2 > 0.5;
  // Bila pinggul di luar frame (pemain terlalu dekat), posisinya hanya tebakan model:
  // pakai lebar bahu sebagai ukuran badan supaya kerangka tidak membengkak.
  const torso = Math.max(24, pinggulTampak ? Math.hypot(bahu.x - pinggul.x, bahu.y - pinggul.y) : lebarBahu * 1.4);
  const telinga = Math.hypot(pts[7].x - pts[8].x, pts[7].y - pts[8].y);
  const rKepala = telinga > 4 ? telinga * 0.8 : torso * 0.3;
  const tangan = [];
  for (const [siku, pergelangan] of [[13, 15], [14, 16]]) {
    const s = pts[siku], w = pts[pergelangan];
    if (w.v < 0.35) continue;
    // Titik tengah telapak: sedikit lebih jauh dari pergelangan.
    tangan.push({ x: w.x + (w.x - s.x) * 0.35, y: w.y + (w.y - s.y) * 0.35 });
  }
  const adaBahu = (pts[11].v + pts[12].v) / 2 > 0.5;
  const adaPinggul = (pts[23].v + pts[24].v) / 2 > 0.4;
  const lengkap = (pts[27].v + pts[28].v) / 2 > 0.4;
  return { ada: adaBahu, adaPinggul, pts, tangan, kepala: { x: pts[0].x, y: pts[0].y }, rKepala, bahu, pinggul, torso, lengkap };
}

function haluskan(baru, lama, a = 0.65) {
  if (!lama || !lama.pts) return baru;
  if (Math.hypot(baru.bahu.x - lama.bahu.x, baru.bahu.y - lama.bahu.y) > lama.torso * 1.5) return baru;
  const pts = baru.pts.map((p, i) => ({ x: lama.pts[i].x + (p.x - lama.pts[i].x) * a, y: lama.pts[i].y + (p.y - lama.pts[i].y) * a, v: p.v }));
  return ringkas(pts);
}

// Bagi pose ke slot pemain: kiri layar = Pemain 1, kanan layar = Pemain 2.
export function tetapkan(posePx, L, jumlah, lama) {
  let k = posePx.map(ringkas).filter((p) => p.ada);
  k.sort((a, b) => b.torso - a.torso);
  const hasil = Array.from({ length: jumlah }, KOSONG);
  if (jumlah === 1) {
    if (k[0]) hasil[0] = haluskan(k[0], lama[0]);
    return hasil;
  }
  k = k.slice(0, 2).sort((a, b) => a.bahu.x - b.bahu.x);
  if (k.length === 2) {
    hasil[0] = haluskan(k[0], lama[0]);
    hasil[1] = haluskan(k[1], lama[1]);
  } else if (k.length === 1) {
    const i = k[0].bahu.x < L.W / 2 ? 0 : 1;
    hasil[i] = haluskan(k[0], lama[i]);
  }
  return hasil;
}
