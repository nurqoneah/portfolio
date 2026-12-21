// EKSPERIMENTAL: cetak langsung ke printer thermal dengan perintah ESC/POS (gambar raster GS v 0),
// lewat Web Serial (port COM / Bluetooth serial) atau WebUSB. Belum diuji pada printer fisik.

/** Canvas 1-bit -> byte ESC/POS. Lebar canvas sebaiknya kelipatan 8 (384 atau 576). */
export function canvasToEscPos(canvas, { potong = true, maju = 4, barisPerBlok = 128 } = {}) {
  const W = canvas.width;
  const H = canvas.height;
  const bpr = Math.ceil(W / 8);
  const px = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  const bagian = [Uint8Array.from([0x1b, 0x40])]; // ESC @ : reset
  for (let y0 = 0; y0 < H; y0 += barisPerBlok) {
    const n = Math.min(barisPerBlok, H - y0);
    const blok = new Uint8Array(8 + bpr * n);
    blok.set([0x1d, 0x76, 0x30, 0x00, bpr & 0xff, bpr >> 8, n & 0xff, n >> 8]);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < W; x++) {
        if (px[((y0 + y) * W + x) * 4] < 128) {
          blok[8 + y * bpr + (x >> 3)] |= 0x80 >> (x & 7); // bit 1 = titik hitam
        }
      }
    }
    bagian.push(blok);
  }
  bagian.push(Uint8Array.from([0x1b, 0x64, maju])); // ESC d n : majukan kertas
  if (potong) bagian.push(Uint8Array.from([0x1d, 0x56, 0x42, 0x00])); // GS V B 0 : potong
  const total = bagian.reduce((s, b) => s + b.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const b of bagian) {
    out.set(b, o);
    o += b.length;
  }
  return out;
}

const jeda = (ms) => new Promise((r) => setTimeout(r, ms));

export const dukungSerial = () => 'serial' in navigator;
export const dukungUsb = () => 'usb' in navigator;

export async function cetakSerial(bytes, baudRate = 9600) {
  const port = await navigator.serial.requestPort();
  await port.open({ baudRate });
  const penulis = port.writable.getWriter();
  try {
    for (let i = 0; i < bytes.length; i += 2048) {
      await penulis.write(bytes.subarray(i, i + 2048));
      await jeda(20);
    }
  } finally {
    penulis.releaseLock();
    await port.close();
  }
}

export async function cetakUsb(bytes) {
  const dev = await navigator.usb.requestDevice({ filters: [] });
  await dev.open();
  try {
    if (!dev.configuration) await dev.selectConfiguration(1);
    let sasaran = null;
    for (const antarmuka of dev.configuration.interfaces) {
      for (const alt of antarmuka.alternates) {
        const keluar = alt.endpoints.find((e) => e.direction === 'out' && e.type === 'bulk');
        if (keluar && (!sasaran || alt.interfaceClass === 7)) {
          sasaran = { nomor: antarmuka.interfaceNumber, endpoint: keluar.endpointNumber };
        }
      }
    }
    if (!sasaran) throw new Error('Perangkat ini tidak punya jalur keluar untuk data cetak.');
    await dev.claimInterface(sasaran.nomor);
    for (let i = 0; i < bytes.length; i += 4096) {
      await dev.transferOut(sasaran.endpoint, bytes.subarray(i, i + 4096));
    }
    await dev.releaseInterface(sasaran.nomor);
  } finally {
    await dev.close();
  }
}
