// Pembantu gambar: efek partikel, teks melayang, dan kerangka pemain.
const partikel = [];
const teks = [];

export function ledak(x, y, warna, n = 14, kuat = 1) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = (120 + Math.random() * 320) * kuat;
    partikel.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, umur: 0, hidup: 0.4 + Math.random() * 0.4, r: 4 + Math.random() * 7, warna });
  }
}

export function melayang(x, y, isi, warna = '#fff', ukuran = 44) {
  teks.push({ x, y, isi, warna, ukuran, umur: 0, hidup: 0.9 });
}

export function bersihkanEfek() { partikel.length = 0; teks.length = 0; }

export function updateEfek(dt) {
  for (let i = partikel.length - 1; i >= 0; i--) {
    const p = partikel[i];
    p.umur += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 700 * dt;
    if (p.umur > p.hidup) partikel.splice(i, 1);
  }
  for (let i = teks.length - 1; i >= 0; i--) {
    const t = teks[i];
    t.umur += dt; t.y -= 90 * dt;
    if (t.umur > t.hidup) teks.splice(i, 1);
  }
}

export function gambarEfek(g) {
  for (const p of partikel) {
    g.globalAlpha = Math.max(0, 1 - p.umur / p.hidup);
    g.fillStyle = p.warna;
    g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
  }
  for (const t of teks) {
    g.globalAlpha = Math.max(0, 1 - t.umur / t.hidup);
    tulis(g, t.isi, t.x, t.y, t.ukuran, t.warna);
  }
  g.globalAlpha = 1;
}

export function tulis(g, isi, x, y, ukuran, warna = '#fff', { rata = 'center', garis = '#1e1b4b', tebal = 900 } = {}) {
  g.font = `${tebal} ${ukuran}px "Segoe UI", system-ui, sans-serif`;
  g.textAlign = rata; g.textBaseline = 'middle';
  if (garis) { g.lineJoin = 'round'; g.lineWidth = Math.max(3, ukuran * 0.16); g.strokeStyle = garis; g.strokeText(isi, x, y); }
  g.fillStyle = warna; g.fillText(isi, x, y);
}

const TULANG = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];

export function gambarKerangka(g, p, warna) {
  if (!p || !p.ada || !p.pts) return;
  const pts = p.pts, lebar = Math.min(16, Math.max(6, p.torso * 0.09));
  g.lineCap = 'round';
  for (const [tebal, gaya] of [[lebar + 8, 'rgba(255,255,255,0.9)'], [lebar, warna]]) {
    g.lineWidth = tebal; g.strokeStyle = gaya;
    g.beginPath();
    for (const [a, b] of TULANG) {
      if (pts[a].v < 0.5 || pts[b].v < 0.5) continue;
      g.moveTo(pts[a].x, pts[a].y); g.lineTo(pts[b].x, pts[b].y);
    }
    g.stroke();
  }
  // Kepala: cincin tembus pandang supaya wajah pemain tetap terlihat.
  const rk = p.rKepala || p.torso * 0.3;
  g.globalAlpha = 0.3; g.fillStyle = warna; g.beginPath(); g.arc(p.kepala.x, p.kepala.y, rk, 0, Math.PI * 2); g.fill();
  g.globalAlpha = 1;
  g.lineWidth = lebar + 6; g.strokeStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(p.kepala.x, p.kepala.y, rk, 0, Math.PI * 2); g.stroke();
  g.lineWidth = lebar; g.strokeStyle = warna; g.beginPath(); g.arc(p.kepala.x, p.kepala.y, rk, 0, Math.PI * 2); g.stroke();
  // Telapak tangan: lingkaran besar bercahaya, inilah "alat pukul/tangkap".
  for (const t of p.tangan) {
    const r = Math.min(p.torso * 0.2, 60);
    const gr = g.createRadialGradient(t.x, t.y, r * 0.2, t.x, t.y, r * 1.8);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.45, warna); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(t.x, t.y, r * 1.8, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(t.x, t.y, r * 0.55, 0, Math.PI * 2); g.fill();
  }
}
