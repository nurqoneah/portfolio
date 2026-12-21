// Stiker dan topeng yang menempel di wajah. Semua digambar dengan canvas, tanpa file gambar.
// Setiap stiker digambar dalam sistem koordinat wajah: 1 satuan = lebar wajah, sumbu x mengikuti garis mata.

export const STICKERS = [
  { id: 'none', name: 'Tanpa stiker' },
  { id: 'kacamata', name: 'Kacamata hitam' },
  { id: 'kumis', name: 'Kumis' },
  { id: 'topi', name: 'Topi pesta' },
  { id: 'mahkota', name: 'Mahkota' },
  { id: 'kucing', name: 'Kucing' },
  { id: 'kelinci', name: 'Kelinci' },
  { id: 'badut', name: 'Hidung badut' },
  { id: 'lengkap', name: 'Paket lengkap' },
];

const jarak = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const tengah = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** Titik-titik penting wajah dari 478 landmark MediaPipe (koordinat ternormalisasi) ke piksel. */
export function geomFromLandmarks(lm, W, H) {
  const p = (i) => ({ x: lm[i].x * W, y: lm[i].y * H });
  let mataA = tengah(p(33), p(133));
  let mataB = tengah(p(263), p(362));
  if (mataA.x > mataB.x) [mataA, mataB] = [mataB, mataA];
  let sisiA = p(234);
  let sisiB = p(454);
  if (sisiA.x > sisiB.x) [sisiA, sisiB] = [sisiB, sisiA];
  return {
    mataKiri: mataA,
    mataKanan: mataB,
    hidung: p(4),
    bawahHidung: p(164),
    mulut: tengah(p(13), p(14)),
    dahi: p(10),
    dagu: p(152),
    lebar: jarak(sisiA, sisiB),
  };
}

function bingkaiWajah(ctx, g, jangkar, gambar) {
  const sudut = Math.atan2(g.mataKanan.y - g.mataKiri.y, g.mataKanan.x - g.mataKiri.x);
  ctx.save();
  ctx.translate(jangkar.x, jangkar.y);
  ctx.rotate(sudut);
  ctx.scale(g.lebar, g.lebar);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  gambar(jarak(g.mataKiri, g.mataKanan) / g.lebar);
  ctx.restore();
}

function kacamata(ctx, g) {
  bingkaiWajah(ctx, g, tengah(g.mataKiri, g.mataKanan), (d) => {
    const r = Math.max(0.13, d * 0.36);
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 0.028;
    ctx.beginPath();
    ctx.moveTo(-d / 2 + r * 0.8, -0.01);
    ctx.quadraticCurveTo(0, -0.06, d / 2 - r * 0.8, -0.01);
    ctx.moveTo(-d / 2 - r, -0.02);
    ctx.lineTo(-0.52, -0.05);
    ctx.moveTo(d / 2 + r, -0.02);
    ctx.lineTo(0.52, -0.05);
    ctx.stroke();
    for (const s of [-1, 1]) {
      const cx = (s * d) / 2;
      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.roundRect(cx - r, -r * 0.72, r * 2, r * 1.55, r * 0.55);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(cx - r * 0.35, -r * 0.25, r * 0.28, r * 0.12, -0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function kumis(ctx, g) {
  bingkaiWajah(ctx, g, tengah(g.bawahHidung, tengah(g.bawahHidung, g.mulut)), () => {
    ctx.fillStyle = '#2b1a10';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, -0.015);
      ctx.bezierCurveTo(s * 0.08, -0.07, s * 0.2, -0.03, s * 0.27, -0.09);
      ctx.bezierCurveTo(s * 0.25, 0.03, s * 0.1, 0.07, 0, 0.03);
      ctx.closePath();
      ctx.fill();
    }
  });
}

function topi(ctx, g) {
  bingkaiWajah(ctx, g, g.dahi, () => {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-0.3, -0.02);
    ctx.lineTo(0.3, -0.02);
    ctx.lineTo(0.02, -0.78);
    ctx.closePath();
    ctx.fillStyle = '#ff4d6d';
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = '#ffd43b';
    ctx.lineWidth = 0.05;
    for (let i = -6; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(-0.5 + i * 0.14, 0);
      ctx.lineTo(-0.1 + i * 0.14, -0.9);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#4dabf7';
    ctx.beginPath();
    ctx.roundRect(-0.33, -0.06, 0.66, 0.07, 0.03);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0.02, -0.8, 0.07, 0, Math.PI * 2);
    ctx.fill();
  });
}

function mahkota(ctx, g) {
  bingkaiWajah(ctx, g, g.dahi, () => {
    ctx.fillStyle = '#ffc93c';
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 0.015;
    ctx.beginPath();
    ctx.moveTo(-0.38, -0.02);
    ctx.lineTo(-0.42, -0.4);
    ctx.lineTo(-0.2, -0.2);
    ctx.lineTo(0, -0.48);
    ctx.lineTo(0.2, -0.2);
    ctx.lineTo(0.42, -0.4);
    ctx.lineTo(0.38, -0.02);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    const permata = [
      [-0.42, -0.4, '#e03131'],
      [0, -0.48, '#1c7ed6'],
      [0.42, -0.4, '#e03131'],
      [0, -0.12, '#2f9e44'],
      [-0.2, -0.1, '#fff'],
      [0.2, -0.1, '#fff'],
    ];
    for (const [x, y, w] of permata) {
      ctx.fillStyle = w;
      ctx.beginPath();
      ctx.arc(x, y, 0.035, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function telinga(ctx, g, tinggi, warnaLuar, warnaDalam) {
  bingkaiWajah(ctx, g, g.dahi, () => {
    for (const s of [-1, 1]) {
      ctx.fillStyle = warnaLuar;
      ctx.beginPath();
      if (tinggi > 0.5) {
        ctx.ellipse(s * 0.2, -tinggi / 2, 0.09, tinggi / 2, s * 0.15, 0, Math.PI * 2);
      } else {
        ctx.moveTo(s * 0.12, -0.02);
        ctx.lineTo(s * 0.4, -0.02);
        ctx.lineTo(s * 0.34, -tinggi);
        ctx.closePath();
      }
      ctx.fill();
      ctx.fillStyle = warnaDalam;
      ctx.beginPath();
      if (tinggi > 0.5) {
        ctx.ellipse(s * 0.2, -tinggi / 2, 0.045, tinggi / 2 - 0.07, s * 0.15, 0, Math.PI * 2);
      } else {
        ctx.moveTo(s * 0.19, -0.05);
        ctx.lineTo(s * 0.35, -0.05);
        ctx.lineTo(s * 0.32, -tinggi + 0.1);
        ctx.closePath();
      }
      ctx.fill();
    }
  });
}

function hidungDanKumisHewan(ctx, g, warna) {
  bingkaiWajah(ctx, g, g.hidung, () => {
    ctx.fillStyle = warna;
    ctx.beginPath();
    ctx.moveTo(-0.055, -0.03);
    ctx.lineTo(0.055, -0.03);
    ctx.lineTo(0, 0.04);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 0.012;
    ctx.beginPath();
    for (const s of [-1, 1]) {
      for (const dy of [-0.04, 0.02, 0.08]) {
        ctx.moveTo(s * 0.12, 0.03);
        ctx.lineTo(s * 0.4, 0.03 + dy);
      }
    }
    ctx.stroke();
  });
}

function badut(ctx, g) {
  bingkaiWajah(ctx, g, g.hidung, () => {
    ctx.fillStyle = 'rgba(255,105,135,0.45)';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(s * 0.27, 0.05, 0.08, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#e03131';
    ctx.beginPath();
    ctx.arc(0, 0, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.arc(-0.035, -0.035, 0.025, 0, Math.PI * 2);
    ctx.fill();
  });
}

/** Menggambar stiker `id` untuk satu wajah `g` (hasil geomFromLandmarks) di atas ctx. */
export function drawSticker(ctx, id, g) {
  if (!g || !g.lebar || id === 'none') return;
  switch (id) {
    case 'kacamata':
      kacamata(ctx, g);
      break;
    case 'kumis':
      kumis(ctx, g);
      break;
    case 'topi':
      topi(ctx, g);
      break;
    case 'mahkota':
      mahkota(ctx, g);
      break;
    case 'kucing':
      telinga(ctx, g, 0.36, '#343a40', '#ffa8a8');
      hidungDanKumisHewan(ctx, g, '#ff8787');
      break;
    case 'kelinci':
      telinga(ctx, g, 0.72, '#f8f9fa', '#ffc9c9');
      hidungDanKumisHewan(ctx, g, '#f783ac');
      break;
    case 'badut':
      badut(ctx, g);
      break;
    case 'lengkap':
      topi(ctx, g);
      kacamata(ctx, g);
      kumis(ctx, g);
      break;
  }
}
