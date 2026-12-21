// Scan wajah -> model 3D. 478 titik wajah MediaPipe (x, y, z) dijadikan jaring segitiga,
// lalu foto dari kamera ditempel sebagai tekstur. Yang terbentuk adalah "topeng" bagian depan wajah,
// bukan kepala utuh: kamera tunggal tidak melihat bagian samping dan belakang kepala.

import * as THREE from '../vendor/three/three.module.min.js';

export const MODE_3D = [
  { id: 'foto', name: 'Foto' },
  { id: 'hologram', name: 'Hologram' },
  { id: 'patung', name: 'Patung' },
];

/** Sambungan tesselasi MediaPipe ([{start,end}]) -> daftar segitiga (setiap tiga titik yang saling terhubung). */
export function segitigaDariTesselasi(sambungan) {
  const tetangga = new Map();
  const tambah = (a, b) => {
    if (!tetangga.has(a)) tetangga.set(a, new Set());
    tetangga.get(a).add(b);
  };
  for (const s of sambungan) {
    if (s.start === s.end) continue;
    tambah(s.start, s.end);
    tambah(s.end, s.start);
  }
  const hasil = [];
  for (const [a, ta] of tetangga) {
    for (const b of ta) {
      if (b <= a) continue;
      for (const c of tetangga.get(b)) {
        if (c > b && ta.has(c)) hasil.push(a, b, c);
      }
    }
  }
  // Jaring bawaan berlubang di kedua mata dan di antara bibir; tambal supaya mata dan gigi ikut tampil.
  const kipas = (pusat, cincin) => {
    for (let i = 0; i < cincin.length; i++) hasil.push(pusat, cincin[i], cincin[(i + 1) % cincin.length]);
  };
  kipas(468, [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246]);
  kipas(473, [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466]);
  const atas = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308];
  const bawah = [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308];
  for (let i = 0; i < atas.length - 1; i++) {
    if (atas[i] !== bawah[i]) hasil.push(atas[i], bawah[i], atas[i + 1]);
    if (bawah[i + 1] !== atas[i + 1]) hasil.push(bawah[i], bawah[i + 1], atas[i + 1]);
  }
  return hasil;
}

/**
 * Satu wajah -> BufferGeometry yang dipusatkan dan dinormalkan (lebar wajah = 1, menghadap +z),
 * siap ditempel ke kepala karakter. UV menunjuk ke frame sumber.
 */
export function buatGeometriWajah(lm, aspek, segitiga) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, sumZ = 0;
  const v = lm.map((p) => {
    const t = [(p.x - 0.5) * aspek, -(p.y - 0.5), -p.z * aspek];
    minX = Math.min(minX, t[0]);
    maxX = Math.max(maxX, t[0]);
    minY = Math.min(minY, t[1]);
    maxY = Math.max(maxY, t[1]);
    sumZ += t[2];
    return t;
  });
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, cz = sumZ / lm.length;
  const k = 1 / Math.max(maxX - minX, 0.001);
  const pos = new Float32Array(lm.length * 3);
  const uv = new Float32Array(lm.length * 2);
  lm.forEach((p, i) => {
    pos[i * 3] = (v[i][0] - cx) * k;
    pos[i * 3 + 1] = (v[i][1] - cy) * k;
    pos[i * 3 + 2] = (v[i][2] - cz) * k;
    uv[i * 2] = p.x;
    uv[i * 2 + 1] = 1 - p.y;
  });
  const idx = [];
  for (let i = 0; i < segitiga.length; i += 3) {
    const a = segitiga[i], b = segitiga[i + 1], c = segitiga[i + 2];
    if (a >= lm.length || b >= lm.length || c >= lm.length) continue;
    const luas =
      (pos[b * 3] - pos[a * 3]) * (pos[c * 3 + 1] - pos[a * 3 + 1]) -
      (pos[c * 3] - pos[a * 3]) * (pos[b * 3 + 1] - pos[a * 3 + 1]);
    if (luas >= 0) idx.push(a, b, c);
    else idx.push(a, c, b);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export function buat3D(wadah) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.localClippingEnabled = true;
  renderer.setClearColor(0x0b1020);
  wadah.replaceChildren(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 4 / 3, 0.1, 50);
  camera.position.set(0, 0, 3.4);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x334466, 1.1));
  const lampu = new THREE.DirectionalLight(0xffffff, 2.2);
  lampu.position.set(1.5, 1.2, 2.5);
  scene.add(lampu);

  // lantai titik-titik supaya putaran terasa
  const kisi = new THREE.GridHelper(6, 24, 0x2b6cb0, 0x1a2a4a);
  kisi.position.y = -1.05;
  scene.add(kisi);

  const grup = new THREE.Group();
  scene.add(grup);

  const garisScan = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 0.025),
    new THREE.MeshBasicMaterial({ color: 0x5ef2ff, transparent: true, opacity: 0.95 })
  );
  garisScan.visible = false;
  garisScan.position.z = 0.6;
  scene.add(garisScan);
  const bidangPotong = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  const kanvasTekstur = document.createElement('canvas');
  const tekstur = new THREE.CanvasTexture(kanvasTekstur);
  tekstur.colorSpace = THREE.SRGBColorSpace;

  const bahan = {
    foto: new THREE.MeshBasicMaterial({ map: tekstur, side: THREE.DoubleSide }),
    patung: new THREE.MeshStandardMaterial({ color: 0xd9d2c5, roughness: 0.75, metalness: 0.05, side: THREE.DoubleSide }),
    hologramIsi: new THREE.MeshBasicMaterial({ color: 0x0a2a4a, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
    hologramKawat: new THREE.MeshBasicMaterial({ color: 0x5ef2ff, wireframe: true, transparent: true, opacity: 0.9 }),
    titik: new THREE.PointsMaterial({ color: 0xffffff, size: 0.012 }),
  };
  const semuaBahan = Object.values(bahan);

  const s = {
    mode: 'foto',
    putarOtomatis: true,
    seret: null,
    rotX: 0,
    rotY: 0,
    scanMulai: 0,
    jumlahWajah: 0,
    jumlahSegitiga: 0,
    hidup: true,
    t0: performance.now(),
  };

  function kosongkan() {
    for (const anak of [...grup.children]) {
      anak.geometry?.dispose();
      grup.remove(anak);
    }
  }

  function pasangMode() {
    for (const anak of grup.children) {
      const jenis = anak.userData.jenis;
      anak.visible =
        (jenis === 'isi') ||
        (jenis === 'kawat' && s.mode === 'hologram') ||
        (jenis === 'titik' && s.mode === 'hologram');
      if (jenis === 'isi') anak.material = s.mode === 'foto' ? bahan.foto : s.mode === 'patung' ? bahan.patung : bahan.hologramIsi;
    }
    renderer.setClearColor(s.mode === 'hologram' ? 0x02060f : 0x0b1020);
  }

  /**
   * @param {Array<Array<{x:number,y:number,z:number}>>} daftarWajah  landmark ternormalisasi per wajah
   * @param {HTMLCanvasElement} sumber  frame yang dipakai saat deteksi (untuk tekstur)
   * @param {number[]} segitiga  indeks segitiga
   * @param {boolean} animasi  jalankan animasi scan
   */
  function tampilkan(daftarWajah, sumber, segitiga, animasi = true) {
    kosongkan();
    s.jumlahWajah = daftarWajah.length;
    s.jumlahSegitiga = (segitiga.length / 3) * daftarWajah.length;
    if (!daftarWajah.length) return false;

    if (kanvasTekstur.width !== sumber.width || kanvasTekstur.height !== sumber.height) {
      kanvasTekstur.width = sumber.width;
      kanvasTekstur.height = sumber.height;
      tekstur.dispose();
    }
    kanvasTekstur.getContext('2d').drawImage(sumber, 0, 0);
    tekstur.needsUpdate = true;

    const aspek = sumber.width / sumber.height;
    // kotak pembatas semua wajah, untuk memusatkan dan menyamakan ukuran
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, sumZ = 0, n = 0;
    const titik3 = daftarWajah.map((lm) =>
      lm.map((p) => {
        const v = [(p.x - 0.5) * aspek, -(p.y - 0.5), -p.z * aspek];
        if (v[0] < minX) minX = v[0];
        if (v[0] > maxX) maxX = v[0];
        if (v[1] < minY) minY = v[1];
        if (v[1] > maxY) maxY = v[1];
        sumZ += v[2];
        n++;
        return v;
      })
    );
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const cz = sumZ / n;
    const skala = 1.7 / Math.max(maxX - minX, maxY - minY, 0.001);

    daftarWajah.forEach((lm, w) => {
      const pos = new Float32Array(lm.length * 3);
      const uv = new Float32Array(lm.length * 2);
      lm.forEach((p, i) => {
        const v = titik3[w][i];
        pos[i * 3] = (v[0] - cx) * skala;
        pos[i * 3 + 1] = (v[1] - cy) * skala;
        pos[i * 3 + 2] = (v[2] - cz) * skala;
        uv[i * 2] = p.x;
        uv[i * 2 + 1] = 1 - p.y;
      });
      // samakan arah putar segitiga supaya sisi depan menghadap kamera
      const idx = [];
      for (let i = 0; i < segitiga.length; i += 3) {
        const a = segitiga[i], b = segitiga[i + 1], c = segitiga[i + 2];
        if (a >= lm.length || b >= lm.length || c >= lm.length) continue;
        const luas =
          (pos[b * 3] - pos[a * 3]) * (pos[c * 3 + 1] - pos[a * 3 + 1]) -
          (pos[c * 3] - pos[a * 3]) * (pos[b * 3 + 1] - pos[a * 3 + 1]);
        if (luas >= 0) idx.push(a, b, c);
        else idx.push(a, c, b);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();

      const isi = new THREE.Mesh(geo, bahan.foto);
      isi.userData.jenis = 'isi';
      const kawat = new THREE.Mesh(geo, bahan.hologramKawat);
      kawat.userData.jenis = 'kawat';
      const titik = new THREE.Points(geo, bahan.titik);
      titik.userData.jenis = 'titik';
      grup.add(isi, kawat, titik);
    });
    pasangMode();

    if (animasi) {
      s.scanMulai = performance.now();
      s.rotX = 0;
      s.rotY = 0;
    }
    return true;
  }

  function ukur() {
    const w = wadah.clientWidth || 640;
    const h = Math.round((w * 3) / 4);
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = 'auto';
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function gambar(now = performance.now()) {
    const lamaScan = 1600;
    const p = s.scanMulai ? (now - s.scanMulai) / lamaScan : 1;
    if (p < 1) {
      const yPotong = 1.05 - p * 2.1;
      bidangPotong.constant = -yPotong;
      semuaBahan.forEach((b) => (b.clippingPlanes = [bidangPotong]));
      garisScan.visible = true;
      garisScan.position.y = yPotong;
      grup.rotation.set(0, 0, 0);
    } else {
      if (garisScan.visible) {
        garisScan.visible = false;
        semuaBahan.forEach((b) => (b.clippingPlanes = []));
        s.t0 = now;
      }
      const ayun = s.putarOtomatis && !s.seret ? Math.sin((now - s.t0) / 1100) * 0.75 : 0;
      grup.rotation.set(s.rotX, s.rotY + ayun, 0);
    }
    renderer.render(scene, camera);
  }

  function putaran(now) {
    if (!s.hidup) return;
    gambar(now);
    requestAnimationFrame(putaran);
  }

  // seret untuk memutar, roda mouse untuk memperbesar
  const el = renderer.domElement;
  el.style.touchAction = 'none';
  el.style.cursor = 'grab';
  el.addEventListener('pointerdown', (e) => {
    s.seret = { x: e.clientX, y: e.clientY };
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', (e) => {
    if (!s.seret) return;
    s.rotY += (e.clientX - s.seret.x) * 0.01;
    s.rotX = Math.max(-1.2, Math.min(1.2, s.rotX + (e.clientY - s.seret.y) * 0.01));
    s.seret = { x: e.clientX, y: e.clientY };
  });
  const lepas = () => { s.seret = null; s.t0 = performance.now(); };
  el.addEventListener('pointerup', lepas);
  el.addEventListener('pointercancel', lepas);
  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    camera.position.z = Math.max(1.6, Math.min(7, camera.position.z + e.deltaY * 0.003));
  }, { passive: false });
  window.addEventListener('resize', ukur);

  ukur();
  requestAnimationFrame(putaran);

  return {
    tampilkan,
    ukur,
    gambar,
    info: () => ({ wajah: s.jumlahWajah, segitiga: s.jumlahSegitiga, mode: s.mode, objek: grup.children.length }),
    setMode(m) { s.mode = m; pasangMode(); },
    setPutarOtomatis(v) { s.putarOtomatis = v; if (!v) { /* biarkan posisi terakhir */ } },
    setRotasi(x, y) { s.rotX = x; s.rotY = y; },
    lewatiScan() { s.scanMulai = 1; },
    kanvas: () => { gambar(); return renderer.domElement; },
  };
}
