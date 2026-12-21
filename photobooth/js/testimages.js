// Gambar uji buatan (tanpa kamera): wajah kartun dengan posisi titik wajah yang diketahui,
// ditambah gradasi abu-abu dan batang warna untuk memeriksa dithering.

function wajahKartun(ctx, cx, cy, r, miring, kulit) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(miring);
  ctx.fillStyle = '#3b2a20';
  ctx.beginPath();
  ctx.arc(0, -r * 0.15, r * 1.08, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = kulit;
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * 1.15, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(s * r * 0.4, -r * 0.2, r * 0.17, r * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(s * r * 0.4, -r * 0.2, r * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#a0522d';
  ctx.lineWidth = r * 0.05;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.05);
  ctx.lineTo(-r * 0.08, r * 0.22);
  ctx.lineTo(r * 0.06, r * 0.22);
  ctx.stroke();
  ctx.strokeStyle = '#b02a37';
  ctx.lineWidth = r * 0.07;
  ctx.beginPath();
  ctx.arc(0, r * 0.4, r * 0.35, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.restore();

  // titik wajah yang sama dengan yang dipakai stiker, diputar mengikuti kemiringan kepala
  const putar = (x, y) => ({
    x: cx + x * Math.cos(miring) - y * Math.sin(miring),
    y: cy + x * Math.sin(miring) + y * Math.cos(miring),
  });
  return {
    mataKiri: putar(-r * 0.4, -r * 0.2),
    mataKanan: putar(r * 0.4, -r * 0.2),
    hidung: putar(0, r * 0.18),
    bawahHidung: putar(0, r * 0.32),
    mulut: putar(0, r * 0.66),
    dahi: putar(0, -r * 0.95),
    dagu: putar(0, r * 1.15),
    lebar: r * 2,
  };
}

const ADEGAN = [
  { latar: ['#74c0fc', '#d0ebff'], wajah: [[480, 380, 170, 0, '#f1c27d']] },
  { latar: ['#ffa94d', '#ffe8cc'], wajah: [[300, 390, 130, -0.18, '#e0ac69'], [680, 370, 120, 0.22, '#c68642']] },
  { latar: ['#8ce99a', '#ebfbee'], wajah: [[520, 400, 190, 0.3, '#f1c27d']] },
  { latar: ['#b197fc', '#f3f0ff'], wajah: [[250, 420, 105, 0.1, '#8d5524'], [480, 360, 115, -0.08, '#f1c27d'], [720, 430, 100, -0.25, '#e0ac69']] },
];

export function makeTestStills(W = 960, H = 720) {
  return ADEGAN.map((a, i) => {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, a.latar[0]);
    grad.addColorStop(1, a.latar[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // gradasi abu-abu halus 0..255 (uji rentang nada dithering)
    const abu = ctx.createLinearGradient(40, 0, W - 40, 0);
    abu.addColorStop(0, '#000');
    abu.addColorStop(1, '#fff');
    ctx.fillStyle = abu;
    ctx.fillRect(40, 30, W - 80, 50);
    // 8 tingkat abu-abu
    for (let k = 0; k < 8; k++) {
      const v = Math.round((k / 7) * 255);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(40 + (k * (W - 80)) / 8, 90, (W - 80) / 8, 30);
    }
    // batang warna
    ['#e03131', '#f08c00', '#ffd43b', '#2f9e44', '#1c7ed6', '#7048e8', '#d6336c'].forEach((w, k) => {
      ctx.fillStyle = w;
      ctx.fillRect(40 + (k * (W - 80)) / 7, H - 60, (W - 80) / 7, 36);
    });

    const faces = a.wajah.map((w) => wajahKartun(ctx, ...w));

    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.font = 'bold 44px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`GAMBAR UJI ${i + 1}`, 44, H - 80);
    return { canvas, faces };
  });
}
