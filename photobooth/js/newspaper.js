// "Koran mini" untuk printer thermal: canvas hitam-putih 1-bit selebar titik cetak printer.
// 58 mm -> 384 titik (area cetak 48 mm), 80 mm -> 576 titik (area cetak 72 mm), keduanya 8 titik/mm.

import { ditherFoto, ambangCanvas } from './dither.js';
import {
  JUDUL, SUBJUDUL, ARTIKEL, KETERANGAN_FOTO, KUTIPAN, CUACA, IKLAN,
  NAMA_KORAN_DEFAULT, mulberry32, pilih, pilihBeberapa,
} from './captions.js';

export const KERTAS = {
  58: { titik: 384, lebarKertasMm: 58, lebarCetakMm: 48 },
  80: { titik: 576, lebarKertasMm: 80, lebarCetakMm: 72 },
};

const SERIF = 'Georgia, "Times New Roman", Times, serif';
const KEPALA = '"Old English Text MT", "Blackadder ITC", Georgia, "Times New Roman", serif';

function bungkus(ctx, teks, lebar) {
  const baris = [];
  let kini = '';
  for (const kata of teks.split(/\s+/)) {
    const coba = kini ? `${kini} ${kata}` : kata;
    if (ctx.measureText(coba).width <= lebar || !kini) kini = coba;
    else {
      baris.push(kini);
      kini = kata;
    }
  }
  if (kini) baris.push(kini);
  return baris;
}

function barisRata(ctx, baris, x, y, lebar, terakhir) {
  const kata = baris.split(' ');
  if (terakhir || kata.length < 3) {
    ctx.fillText(baris, x, y);
    return;
  }
  const total = kata.reduce((s, k) => s + ctx.measureText(k).width, 0);
  const sela = (lebar - total) / (kata.length - 1);
  if (sela > ctx.measureText(' ').width * 3.2) {
    ctx.fillText(baris, x, y);
    return;
  }
  let cx = x;
  for (const k of kata) {
    ctx.fillText(k, Math.round(cx), y);
    cx += ctx.measureText(k).width + sela;
  }
}

/**
 * @param {HTMLCanvasElement[]} shots  4 foto hasil jepretan
 * @param {object} o  { lebar: 58|80, seed, judul, namaKoran, tanggal, tata: 'utama'|'urut', fotoUtama, metode, kecerahan, kontras }
 */
export function renderNewspaper(shots, o = {}) {
  const kertas = KERTAS[o.lebar] || KERTAS[58];
  const W = kertas.titik;
  const besar = W >= 500;
  const rng = mulberry32((o.seed ?? 1) * 7919 + 13);
  const M = besar ? 14 : 8;
  const L = W - M * 2;

  const c = document.createElement('canvas');
  c.width = W;
  c.height = 6000;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, W, c.height);
  ctx.fillStyle = '#000';
  ctx.strokeStyle = '#000';
  ctx.textBaseline = 'top';
  let y = 10;

  const garis = (tebal = 2, jarakBawah = 6) => {
    ctx.fillRect(M, y, L, tebal);
    y += tebal + jarakBawah;
  };
  const garisGanda = () => {
    ctx.fillRect(M, y, L, 4);
    ctx.fillRect(M, y + 7, L, 1);
    y += 14;
  };
  const tengah = (teks, font, tinggiBaris, lebar = L) => {
    ctx.font = font;
    ctx.textAlign = 'center';
    for (const b of bungkus(ctx, teks, lebar)) {
      ctx.fillText(b, W / 2, y);
      y += tinggiBaris;
    }
    ctx.textAlign = 'left';
  };
  const paragraf = (teks, x, yAwal, lebar, font, tinggiBaris, rata = true) => {
    ctx.font = font;
    ctx.textAlign = 'left';
    const baris = bungkus(ctx, teks, lebar);
    baris.forEach((b, i) => barisRata(ctx, b, x, yAwal + i * tinggiBaris, lebar, !rata || i === baris.length - 1));
    return yAwal + baris.length * tinggiBaris;
  };
  const foto = (sumber, x, lebar, tinggi) => {
    if (sumber) {
      ctx.putImageData(ditherFoto(sumber, lebar, tinggi, o), x, y);
    }
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, lebar - 2, tinggi - 2);
  };

  // ---------- Kepala koran ----------
  garisGanda();
  const nama = (o.namaKoran || NAMA_KORAN_DEFAULT).trim();
  let uk = Math.round(W * 0.13);
  ctx.textAlign = 'center';
  do {
    ctx.font = `bold ${uk}px ${KEPALA}`;
    uk -= 2;
  } while (ctx.measureText(nama).width > L && uk > 16);
  ctx.fillText(nama, W / 2, y);
  y += Math.round(uk * 1.25) + 4;
  ctx.textAlign = 'left';
  garis(1, 5);
  const edisi = 100 + Math.floor(rng() * 900);
  ctx.font = `bold ${besar ? 17 : 14}px ${SERIF}`;
  const infoKiri = `No. ${edisi}`;
  const infoKanan = 'Harga: Senyum';
  ctx.fillText(infoKiri, M, y);
  ctx.textAlign = 'right';
  ctx.fillText(infoKanan, W - M, y);
  ctx.textAlign = 'left';
  y += besar ? 22 : 18;
  tengah(o.tanggal || '', `${besar ? 17 : 14}px ${SERIF}`, besar ? 22 : 18);
  y += 2;
  garisGanda();

  // ---------- Judul ----------
  const judul = ((o.judul || '').trim() || pilih(JUDUL, rng)).toUpperCase();
  const ukJudul = besar ? 54 : 38;
  y += 2;
  tengah(judul, `900 ${ukJudul}px ${SERIF}`, Math.round(ukJudul * 1.08));
  y += 6;
  tengah(pilih(SUBJUDUL, rng), `italic bold ${besar ? 21 : 17}px ${SERIF}`, besar ? 26 : 21);
  y += 8;
  garis(1, 8);

  // ---------- Foto ----------
  const urutan = [0, 1, 2, 3];
  const utama = Math.min(3, Math.max(0, (o.fotoUtama ?? 1) - 1));
  urutan.splice(urutan.indexOf(utama), 1);
  urutan.unshift(utama);
  const ket = pilihBeberapa(KETERANGAN_FOTO, 4, rng);
  const fontKet = `italic ${besar ? 18 : 15}px ${SERIF}`;
  const tKet = besar ? 22 : 18;
  const tinggiPenuh = Math.round((L * 3) / 4);

  if (o.tata === 'urut') {
    urutan.forEach((idx, i) => {
      foto(shots[idx], M, L, tinggiPenuh);
      y += tinggiPenuh + 4;
      y = paragraf(`${i + 1}. ${ket[i]}`, M, y, L, fontKet, tKet, false) + 8;
    });
  } else {
    foto(shots[urutan[0]], M, L, tinggiPenuh);
    y += tinggiPenuh + 4;
    y = paragraf(ket[0], M, y, L, fontKet, tKet, false) + 8;
  }

  // ---------- Artikel ----------
  const fontIsi = `${besar ? 20 : 19}px ${SERIF}`;
  const tIsi = besar ? 25 : 24;
  const artikel = pilih(ARTIKEL, rng);
  const kota = pilih(['PHOTOBOOTH', 'TKP', 'LOKASI ACARA', 'BILIK FOTO'], rng);
  const isi = `${kota} — ${artikel}`;
  if (besar) {
    const sela = 18;
    const lk = Math.floor((L - sela) / 2);
    ctx.font = fontIsi;
    const baris = bungkus(ctx, isi, lk);
    const separuh = Math.ceil(baris.length / 2);
    const kolom = [baris.slice(0, separuh), baris.slice(separuh)];
    kolom.forEach((kb, k) => {
      const x = M + k * (lk + sela);
      kb.forEach((b, i) => barisRata(ctx, b, x, y + i * tIsi, lk, i === kb.length - 1 && k === 1));
    });
    ctx.fillRect(M + lk + sela / 2, y, 1, separuh * tIsi - 4);
    y += separuh * tIsi + 8;
  } else {
    y = paragraf(isi, M, y, L, fontIsi, tIsi) + 8;
  }

  // ---------- Tiga foto kecil ----------
  if (o.tata !== 'urut') {
    garis(1, 8);
    const sela = besar ? 8 : 6;
    const lk = Math.floor((L - sela * 2) / 3);
    const tk = Math.round((lk * 3) / 4);
    urutan.slice(1).forEach((idx, i) => foto(shots[idx], M + i * (lk + sela), lk, tk));
    y += tk + 4;
    ctx.font = `italic ${besar ? 15 : 12}px ${SERIF}`;
    ctx.textAlign = 'center';
    ['Hal. 2', 'Hal. 3', 'Hal. 4'].forEach((t, i) => ctx.fillText(t, M + i * (lk + sela) + lk / 2, y));
    ctx.textAlign = 'left';
    y += besar ? 22 : 18;
  }

  // ---------- Kutipan ----------
  garisGanda();
  tengah('KATA HARI INI', `bold ${besar ? 18 : 15}px ${SERIF}`, besar ? 24 : 20);
  tengah(`"${pilih(KUTIPAN, rng)}"`, `italic bold ${besar ? 25 : 21}px ${SERIF}`, besar ? 31 : 26, L - 16);
  y += 8;

  // ---------- Cuaca + iklan baris ----------
  garis(1, 8);
  const kotak = (judulKotak, teksKotak, x, lebar) => {
    const yAwal = y;
    ctx.fillRect(x, yAwal, lebar, besar ? 26 : 22);
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${besar ? 17 : 15}px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.fillText(judulKotak, x + lebar / 2, yAwal + 4);
    ctx.fillStyle = '#000';
    ctx.textAlign = 'left';
    const yAkhir = paragraf(teksKotak, x + 6, yAwal + (besar ? 32 : 27), lebar - 12, `${besar ? 18 : 16}px ${SERIF}`, besar ? 23 : 20, false) + 6;
    return yAkhir;
  };
  const tutupKotak = (x, lebar, yAwal, yAkhir) => {
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, yAwal + 1, lebar - 2, yAkhir - yAwal - 2);
  };
  const cuaca = pilih(CUACA, rng);
  const iklan = pilihBeberapa(IKLAN, 2, rng).join('  •  ');
  if (besar) {
    const sela = 10;
    const lk = Math.floor((L - sela) / 2);
    const y0 = y;
    const a = kotak('PRAKIRAAN CUACA', cuaca, M, lk);
    const b = kotak('IKLAN BARIS', iklan, M + lk + sela, lk);
    const yAkhir = Math.max(a, b);
    tutupKotak(M, lk, y0, yAkhir);
    tutupKotak(M + lk + sela, lk, y0, yAkhir);
    y = yAkhir + 10;
  } else {
    let y0 = y;
    let a = kotak('PRAKIRAAN CUACA', cuaca, M, L);
    tutupKotak(M, L, y0, a);
    y = a + 8;
    y0 = y;
    a = kotak('IKLAN BARIS', iklan, M, L);
    tutupKotak(M, L, y0, a);
    y = a + 10;
  }

  // ---------- Kaki: kode batang hiasan ----------
  garis(1, 8);
  let x = M + Math.round(L * 0.15);
  const batasX = W - M - Math.round(L * 0.15);
  while (x < batasX) {
    const w = 1 + Math.floor(rng() * 4);
    if (rng() > 0.35) ctx.fillRect(x, y, w, besar ? 44 : 36);
    x += w + 1;
  }
  y += (besar ? 44 : 36) + 6;
  tengah('Terima kasih sudah mampir. Sampai jumpa di edisi berikutnya!', `bold ${besar ? 17 : 14}px ${SERIF}`, besar ? 22 : 18);
  y += 4;
  garisGanda();
  y += 10;

  // potong sesuai tinggi isi, lalu paksa semua piksel menjadi hitam/putih murni
  const hasil = document.createElement('canvas');
  hasil.width = W;
  hasil.height = Math.min(y, c.height);
  hasil.getContext('2d', { willReadFrequently: true }).drawImage(c, 0, 0);
  ambangCanvas(hasil, 185); // ambang tinggi supaya garis tipis huruf tidak hilang
  hasil.dataset.lebarCetakMm = String(kertas.lebarCetakMm);
  hasil.dataset.lebarKertasMm = String(kertas.lebarKertasMm);
  hasil.dataset.judul = judul;
  return hasil;
}
