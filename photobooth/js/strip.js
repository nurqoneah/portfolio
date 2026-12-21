// Strip foto berwarna: 4 foto vertikal, 600 x 1800 piksel (2 x 6 inci pada 300 dpi).

export const FRAMES = [
  { id: 'putih', name: 'Putih klasik', bg: '#ffffff', fg: '#222222' },
  { id: 'hitam', name: 'Hitam elegan', bg: '#111111', fg: '#ffffff' },
  { id: 'pink', name: 'Pink hati', bg: '#ffd6e7', fg: '#b0306a', deco: 'hati' },
  { id: 'polkadot', name: 'Kuning polkadot', bg: '#ffe066', fg: '#3d3d3d', deco: 'titik' },
  { id: 'film', name: 'Rol film', bg: '#1a1a1a', fg: '#f5d76e', deco: 'film' },
  { id: 'pelangi', name: 'Pelangi', bg: ['#ff8787', '#ffd43b', '#69db7c', '#4dabf7', '#b197fc'], fg: '#ffffff' },
];

export const STRIP_W = 600;
export const STRIP_H = 1800;
const SISI = 40;
const FOTO_W = STRIP_W - SISI * 2; // 520
const FOTO_H = (FOTO_W * 3) / 4; // 390
const ATAS = 40;
const JEDA = 22;

function hati(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.3);
  ctx.bezierCurveTo(x - s, y - s * 0.5, x - s * 0.5, y - s, x, y - s * 0.35);
  ctx.bezierCurveTo(x + s * 0.5, y - s, x + s, y - s * 0.5, x, y + s * 0.3);
  ctx.fill();
}

export function renderStrip(shots, opsi = {}) {
  const frame = FRAMES.find((f) => f.id === opsi.frame) || FRAMES[0];
  const c = document.createElement('canvas');
  c.width = STRIP_W;
  c.height = STRIP_H;
  const ctx = c.getContext('2d');

  if (Array.isArray(frame.bg)) {
    const g = ctx.createLinearGradient(0, 0, 0, STRIP_H);
    frame.bg.forEach((w, i) => g.addColorStop(i / (frame.bg.length - 1), w));
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = frame.bg;
  }
  ctx.fillRect(0, 0, STRIP_W, STRIP_H);

  if (frame.deco === 'titik') {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let y = 14; y < STRIP_H; y += 44) {
      for (let x = (Math.round(y / 44) % 2) * 22 + 12; x < STRIP_W; x += 44) {
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (frame.deco === 'hati') {
    ctx.fillStyle = 'rgba(224,49,108,0.35)';
    for (let y = 20; y < STRIP_H; y += 60) {
      hati(ctx, 20, y, 11);
      hati(ctx, STRIP_W - 20, y + 30, 11);
    }
  } else if (frame.deco === 'film') {
    ctx.fillStyle = '#f1f3f5';
    for (let y = 12; y < STRIP_H - 20; y += 44) {
      ctx.beginPath();
      ctx.roundRect(11, y, 18, 26, 4);
      ctx.roundRect(STRIP_W - 29, y, 18, 26, 4);
      ctx.fill();
    }
  }

  for (let i = 0; i < 4; i++) {
    const y = ATAS + i * (FOTO_H + JEDA);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(SISI + 3, y + 4, FOTO_W, FOTO_H);
    const foto = shots[i];
    if (foto) {
      const skala = Math.max(FOTO_W / foto.width, FOTO_H / foto.height);
      const sw = FOTO_W / skala;
      const sh = FOTO_H / skala;
      ctx.drawImage(foto, (foto.width - sw) / 2, (foto.height - sh) / 2, sw, sh, SISI, y, FOTO_W, FOTO_H);
    } else {
      ctx.fillStyle = '#ced4da';
      ctx.fillRect(SISI, y, FOTO_W, FOTO_H);
    }
    ctx.strokeStyle = frame.id === 'hitam' || frame.id === 'film' ? '#f8f9fa' : '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(SISI, y, FOTO_W, FOTO_H);
  }

  const bawah = ATAS + 4 * FOTO_H + 3 * JEDA; // 1666
  const tengahFooter = bawah + (STRIP_H - bawah) / 2;
  ctx.fillStyle = frame.fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (Array.isArray(frame.bg)) {
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 6;
  }
  const judul = (opsi.title || 'Photobooth').trim();
  let ukuran = 50;
  do {
    ctx.font = `bold ${ukuran}px "Segoe Script", "Comic Sans MS", "Trebuchet MS", cursive`;
    ukuran -= 2;
  } while (ctx.measureText(judul).width > STRIP_W - 90 && ukuran > 18);
  ctx.fillText(judul, STRIP_W / 2, tengahFooter - 20);
  ctx.font = '24px "Trebuchet MS", Arial, sans-serif';
  ctx.fillText(opsi.dateText || '', STRIP_W / 2, tengahFooter + 28);
  ctx.shadowBlur = 0;
  return c;
}
