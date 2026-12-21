// Mengubah foto menjadi hitam-putih 1-bit untuk printer thermal.

export const DITHERS = [
  { id: 'floyd', name: 'Floyd–Steinberg (halus)' },
  { id: 'atkinson', name: 'Atkinson (kontras, gaya komik)' },
  { id: 'bayer', name: 'Titik teratur (gaya koran)' },
  { id: 'ambang', name: 'Tanpa dithering (ambang batas)' },
];

const BAYER8 = [
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21],
];

/** Abu-abu (Float32Array 0..255) dari ImageData, dengan kecerahan (-100..100) dan kontras (-100..100). */
export function keAbuAbu(imageData, kecerahan = 0, kontras = 0) {
  const { data, width, height } = imageData;
  const g = new Float32Array(width * height);
  const k = (259 * (kontras * 1.27 + 255)) / (255 * (259 - kontras * 1.27));
  const b = kecerahan * 1.27;
  for (let i = 0, j = 0; i < data.length; i += 4, j++) {
    let v = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    v = k * (v - 128) + 128 + b;
    g[j] = v < 0 ? 0 : v > 255 ? 255 : v;
  }
  return g;
}

/** Mengembalikan Uint8Array berisi 0 (hitam) atau 1 (putih) per piksel. */
export function dither(gray, width, height, metode = 'floyd') {
  const out = new Uint8Array(width * height);
  if (metode === 'ambang') {
    for (let i = 0; i < gray.length; i++) out[i] = gray[i] >= 128 ? 1 : 0;
    return out;
  }
  if (metode === 'bayer') {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const t = ((BAYER8[y & 7][x & 7] + 0.5) / 64) * 255;
        out[y * width + x] = gray[y * width + x] > t ? 1 : 0;
      }
    }
    return out;
  }
  const g = Float32Array.from(gray);
  const add = (x, y, e) => {
    if (x >= 0 && x < width && y < height) g[y * width + x] += e;
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const lama = g[i];
      const baru = lama >= 128 ? 255 : 0;
      out[i] = baru ? 1 : 0;
      const err = lama - baru;
      if (metode === 'atkinson') {
        const e = err / 8;
        add(x + 1, y, e);
        add(x + 2, y, e);
        add(x - 1, y + 1, e);
        add(x, y + 1, e);
        add(x + 1, y + 1, e);
        add(x, y + 2, e);
      } else {
        add(x + 1, y, (err * 7) / 16);
        add(x - 1, y + 1, (err * 3) / 16);
        add(x, y + 1, (err * 5) / 16);
        add(x + 1, y + 1, (err * 1) / 16);
      }
    }
  }
  return out;
}

/** Foto (canvas/gambar) -> ImageData 1-bit berukuran w x h. */
export function ditherFoto(sumber, w, h, opsi = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  // potong tengah supaya rasio sumber tidak gepeng
  const sw = sumber.width;
  const sh = sumber.height;
  const skala = Math.max(w / sw, h / sh);
  const dw = sw * skala;
  const dh = sh * skala;
  ctx.drawImage(sumber, (w - dw) / 2, (h - dh) / 2, dw, dh);
  const img = ctx.getImageData(0, 0, w, h);
  const bits = dither(keAbuAbu(img, opsi.kecerahan, opsi.kontras), w, h, opsi.metode);
  for (let i = 0, j = 0; j < bits.length; i += 4, j++) {
    const v = bits[j] ? 255 : 0;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  return img;
}

/** Memaksa seluruh canvas menjadi hitam atau putih murni (untuk teks yang masih beranti-alias). */
export function ambangCanvas(canvas, batas = 150) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2] >= batas ? 255 : 0;
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Hitung piksel yang bukan hitam/putih murni (dipakai untuk verifikasi). */
export function hitungBukanSatuBit(canvas) {
  const d = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height).data;
  let n = 0;
  let hitam = 0;
  for (let i = 0; i < d.length; i += 4) {
    const murni = (d[i] === 0 || d[i] === 255) && d[i] === d[i + 1] && d[i] === d[i + 2];
    if (!murni) n++;
    else if (d[i] === 0) hitam++;
  }
  return { bukanSatuBit: n, hitam, total: d.length / 4 };
}
