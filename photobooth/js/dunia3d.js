// "Dunia 3D": taman kecil yang bisa dijelajahi dengan karakter berwajah hasil scan.
// Wajah pertama menjadi pemain; wajah lain (atau wajah yang sama) dipakai warga yang berkeliaran,
// patung raksasa di tengah taman, dan "bulan" di langit.

import * as THREE from '../vendor/three/three.module.min.js';
import { buatGeometriWajah } from './wajah3d.js';

const BATAS = 38;
const JUMLAH_BINTANG = 12;
const WARNA_BAJU = [0xe8452c, 0x1c7ed6, 0x2f9e44, 0xf08c00, 0x7048e8, 0xd6336c, 0x0ca678, 0x495057];

function warnaKulit(sumber, lm) {
  const ctx = sumber.getContext('2d', { willReadFrequently: true });
  let r = 0, g = 0, b = 0, n = 0;
  for (const i of [50, 280, 205, 425, 10]) {
    const x = Math.round(lm[i].x * sumber.width);
    const y = Math.round(lm[i].y * sumber.height);
    if (x < 1 || y < 1 || x >= sumber.width - 1 || y >= sumber.height - 1) continue;
    const d = ctx.getImageData(x - 1, y - 1, 3, 3).data;
    for (let k = 0; k < d.length; k += 4) {
      r += d[k]; g += d[k + 1]; b += d[k + 2]; n++;
    }
  }
  return n ? new THREE.Color(`rgb(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)})`) : new THREE.Color(0xe0ac69);
}

export function buatDunia(wadah, { daftarWajah, sumber, segitiga, saatBintang }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  wadah.replaceChildren(renderer.domElement);
  const el = renderer.domElement;
  el.style.touchAction = 'none';
  el.style.cursor = 'grab';

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8fd3ff);
  scene.fog = new THREE.Fog(0x8fd3ff, 30, 85);
  const camera = new THREE.PerspectiveCamera(55, 4 / 3, 0.1, 300);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x6b8f4e, 1.5));
  const matahari = new THREE.DirectionalLight(0xfff2d6, 2.0);
  matahari.position.set(12, 20, 8);
  scene.add(matahari);

  // ---------- tekstur dan bahan wajah ----------
  const kanvasTekstur = document.createElement('canvas');
  kanvasTekstur.width = sumber.width;
  kanvasTekstur.height = sumber.height;
  kanvasTekstur.getContext('2d').drawImage(sumber, 0, 0);
  const tekstur = new THREE.CanvasTexture(kanvasTekstur);
  tekstur.colorSpace = THREE.SRGBColorSpace;
  const bahanWajah = new THREE.MeshBasicMaterial({ map: tekstur, side: THREE.DoubleSide });
  const bahanWajahLangit = new THREE.MeshBasicMaterial({ map: tekstur, side: THREE.DoubleSide, fog: false });
  const aspek = sumber.width / sumber.height;
  const wajah = daftarWajah.map((lm) => ({
    geo: buatGeometriWajah(lm, aspek, segitiga),
    kulit: warnaKulit(kanvasTekstur, lm),
  }));

  // ---------- geometri bersama ----------
  const G = {
    badan: new THREE.CapsuleGeometry(0.26, 0.42, 4, 12),
    kaki: new THREE.CylinderGeometry(0.09, 0.08, 0.5, 10),
    tangan: new THREE.CylinderGeometry(0.07, 0.06, 0.45, 10),
    kepala: new THREE.SphereGeometry(0.33, 24, 18),
    rambut: new THREE.SphereGeometry(0.355, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    bayangan: new THREE.CircleGeometry(0.42, 20),
    batang: new THREE.CylinderGeometry(0.18, 0.25, 1.6, 8),
    daun: new THREE.ConeGeometry(1.2, 2.6, 9),
    daunBulat: new THREE.SphereGeometry(1.25, 12, 10),
    bintang: new THREE.OctahedronGeometry(0.35),
  };
  const B = {
    celana: new THREE.MeshStandardMaterial({ color: 0x2b3a67, roughness: 0.9 }),
    rambut: new THREE.MeshStandardMaterial({ color: 0x2b1d14, roughness: 0.95 }),
    bayangan: new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false }),
    batang: new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 1 }),
    daun: [0x2f9e44, 0x37b24d, 0x2b8a3e, 0x74b816].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 })),
    bintang: new THREE.MeshStandardMaterial({ color: 0xffd43b, emissive: 0xf59f00, emissiveIntensity: 0.7, roughness: 0.3 }),
  };

  function buatKepala(w, bahan = bahanWajah) {
    const kepala = new THREE.Group();
    const bahanKulit = new THREE.MeshStandardMaterial({ color: w.kulit, roughness: 0.85, fog: bahan.fog });
    const bola = new THREE.Mesh(G.kepala, bahanKulit);
    bola.scale.set(0.92, 1.1, 0.88);
    const rambut = new THREE.Mesh(G.rambut, B.rambut);
    rambut.rotation.x = -0.95; // dimiringkan ke belakang supaya dahi tidak tertutup
    rambut.scale.set(0.95, 1, 0.95);
    rambut.position.set(0, 0.04, -0.03);
    // wajah hasil scan dipasang seperti topeng di depan bola kepala
    const muka = new THREE.Mesh(w.geo, bahan);
    muka.scale.set(0.6, 0.6, 0.75);
    muka.position.set(0, -0.03, 0.27);
    kepala.add(bola, rambut, muka);
    return kepala;
  }

  function buatKarakter(w, warnaBaju) {
    const g = new THREE.Group();
    const bahanBaju = new THREE.MeshStandardMaterial({ color: warnaBaju, roughness: 0.8 });
    const bahanKulit = new THREE.MeshStandardMaterial({ color: w.kulit, roughness: 0.85 });
    const badan = new THREE.Mesh(G.badan, bahanBaju);
    badan.position.y = 0.92;
    g.add(badan);
    const anggota = (geo, bahan, x, yPivot, panjang) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, yPivot, 0);
      const m = new THREE.Mesh(geo, bahan);
      m.position.y = -panjang / 2;
      pivot.add(m);
      g.add(pivot);
      return pivot;
    };
    const kakiL = anggota(G.kaki, B.celana, -0.12, 0.52, 0.5);
    const kakiR = anggota(G.kaki, B.celana, 0.12, 0.52, 0.5);
    const tanganL = anggota(G.tangan, bahanKulit, -0.36, 1.18, 0.45);
    const tanganR = anggota(G.tangan, bahanKulit, 0.36, 1.18, 0.45);
    tanganL.rotation.z = -0.12;
    tanganR.rotation.z = 0.12;
    const kepala = buatKepala(w);
    kepala.position.y = 1.6;
    g.add(kepala);
    const bayangan = new THREE.Mesh(G.bayangan, B.bayangan);
    bayangan.rotation.x = -Math.PI / 2;
    bayangan.position.y = 0.02;
    scene.add(bayangan);
    scene.add(g);
    return { g, kakiL, kakiR, tanganL, tanganR, kepala, bayangan, fase: Math.random() * 6, tinggi: 0 };
  }

  function gerakkan(k, bergerak, dt, kecepatan) {
    if (bergerak) k.fase += dt * kecepatan * 2.4;
    const a = bergerak ? Math.sin(k.fase) * 0.75 : 0;
    k.kakiL.rotation.x = a;
    k.kakiR.rotation.x = -a;
    k.tanganL.rotation.x = -a * 0.8;
    k.tanganR.rotation.x = a * 0.8;
    k.kepala.rotation.z = bergerak ? Math.sin(k.fase * 0.5) * 0.05 : 0;
    k.bayangan.position.set(k.g.position.x, 0.02, k.g.position.z);
    const s = 1 / (1 + k.tinggi * 0.5);
    k.bayangan.scale.set(s, s, s);
  }

  // ---------- dunia ----------
  const tanah = new THREE.Mesh(
    new THREE.CircleGeometry(90, 48),
    new THREE.MeshStandardMaterial({ color: 0x7cc46a, roughness: 1 })
  );
  tanah.rotation.x = -Math.PI / 2;
  scene.add(tanah);
  // jalan setapak melingkar dan alun-alun
  const jalan = new THREE.Mesh(new THREE.RingGeometry(9, 11, 48), new THREE.MeshStandardMaterial({ color: 0xe9d8a6, roughness: 1 }));
  jalan.rotation.x = -Math.PI / 2;
  jalan.position.y = 0.01;
  scene.add(jalan);
  const alun = new THREE.Mesh(new THREE.CircleGeometry(4.5, 32), new THREE.MeshStandardMaterial({ color: 0xd9c48f, roughness: 1 }));
  alun.rotation.x = -Math.PI / 2;
  alun.position.set(0, 0.012, -14);
  scene.add(alun);

  const acak = (a, b) => a + Math.random() * (b - a);
  const penghalang = [{ x: 0, z: -14, r: 3 }];
  for (let i = 0; i < 70; i++) {
    const x = acak(-BATAS - 8, BATAS + 8);
    const z = acak(-BATAS - 8, BATAS + 8);
    if (Math.hypot(x, z) < 6 || Math.hypot(x, z + 14) < 6 || Math.abs(Math.hypot(x, z) - 10) < 1.8) continue;
    const s = acak(0.8, 1.5);
    const pohon = new THREE.Group();
    const batang = new THREE.Mesh(G.batang, B.batang);
    batang.position.y = 0.8;
    const bulat = Math.random() < 0.4;
    const daun = new THREE.Mesh(bulat ? G.daunBulat : G.daun, B.daun[i % B.daun.length]);
    daun.position.y = bulat ? 2.4 : 2.7;
    pohon.add(batang, daun);
    pohon.position.set(x, 0, z);
    pohon.scale.setScalar(s);
    scene.add(pohon);
    penghalang.push({ x, z, r: 0.45 * s });
  }
  // rumah-rumah kecil
  for (const [x, z, warna, putar] of [[-16, -6, 0xffe066, 0.4], [17, -9, 0xffa8a8, -0.5], [-20, 12, 0xa5d8ff, 1.2], [21, 14, 0xd0bfff, -1.0]]) {
    const rumah = new THREE.Group();
    const dinding = new THREE.Mesh(new THREE.BoxGeometry(4, 2.6, 3.4), new THREE.MeshStandardMaterial({ color: warna, roughness: 0.9 }));
    dinding.position.y = 1.3;
    const atap = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.8, 4), new THREE.MeshStandardMaterial({ color: 0xc2452d, roughness: 0.9 }));
    atap.position.y = 3.5;
    atap.rotation.y = Math.PI / 4;
    const pintu = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.5, 0.1), new THREE.MeshStandardMaterial({ color: 0x6b4226 }));
    pintu.position.set(0, 0.75, 1.72);
    rumah.add(dinding, atap, pintu);
    rumah.position.set(x, 0, z);
    rumah.rotation.y = putar;
    scene.add(rumah);
    penghalang.push({ x, z, r: 2.9 });
  }
  // awan
  const bahanAwan = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, fog: false });
  const awan = [];
  for (let i = 0; i < 9; i++) {
    const a = new THREE.Group();
    for (let j = 0; j < 4; j++) {
      const b = new THREE.Mesh(G.daunBulat, bahanAwan);
      b.position.set(j * 1.5 - 2.2, Math.sin(j * 2.1) * 0.4, 0);
      b.scale.set(1.3, 0.8, 1);
      a.add(b);
    }
    a.position.set(acak(-70, 70), acak(18, 30), acak(-70, 30));
    a.scale.setScalar(acak(1.2, 2.4));
    scene.add(a);
    awan.push(a);
  }

  // patung kepala raksasa di alun-alun
  const alas = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 1.4, 24), new THREE.MeshStandardMaterial({ color: 0xadb5bd, roughness: 0.7 }));
  alas.position.set(0, 0.7, -14);
  scene.add(alas);
  const patung = buatKepala(wajah[0]);
  patung.scale.setScalar(6);
  patung.position.set(0, 3.9, -14);
  scene.add(patung);

  // "bulan" berwajah di langit
  const bulan = buatKepala(wajah[wajah.length > 1 ? 1 : 0], bahanWajahLangit);
  bulan.children[1].visible = false; // tanpa rambut
  bulan.children[0].material = new THREE.MeshBasicMaterial({ color: 0xfff3bf, fog: false });
  bulan.scale.setScalar(16);
  bulan.position.set(-30, 30, -75);
  scene.add(bulan);

  // bintang untuk dikumpulkan
  const bintang = [];
  while (bintang.length < JUMLAH_BINTANG) {
    const x = acak(-BATAS + 4, BATAS - 4);
    const z = acak(-BATAS + 4, BATAS - 4);
    if (Math.hypot(x, z) < 3 || penghalang.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + 1)) continue;
    const m = new THREE.Mesh(G.bintang, B.bintang);
    m.position.set(x, 1.1, z);
    scene.add(m);
    bintang.push(m);
  }

  // ---------- pemain dan warga ----------
  const pemain = buatKarakter(wajah[0], WARNA_BAJU[0]);
  const warga = [];
  for (let i = 0; i < 7; i++) {
    const k = buatKarakter(wajah[(i + 1) % wajah.length], WARNA_BAJU[(i + 1) % WARNA_BAJU.length]);
    k.g.position.set(acak(-18, 18), 0, acak(-18, 18));
    k.tuju = null;
    k.tunggu = acak(0, 2);
    k.laju = acak(1.2, 2.2);
    warga.push(k);
  }

  const s = {
    hidup: true,
    kunci: new Set(),
    yaw: 0,
    pitch: 0.22,
    jarak: 5.5,
    seret: null,
    vy: 0,
    terkumpul: 0,
    waktu: 0,
    terakhir: performance.now(),
  };

  function tabrak(x, z, r) {
    for (const p of penghalang) {
      const d = Math.hypot(x - p.x, z - p.z);
      const min = p.r + r;
      if (d < min && d > 0.0001) {
        x = p.x + ((x - p.x) / d) * min;
        z = p.z + ((z - p.z) / d) * min;
      }
    }
    const jr = Math.hypot(x, z);
    if (jr > BATAS) {
      x = (x / jr) * BATAS;
      z = (z / jr) * BATAS;
    }
    return [x, z];
  }

  function langkah(dt) {
    s.waktu += dt;
    const K = s.kunci;
    const iz = (K.has('maju') ? 1 : 0) - (K.has('mundur') ? 1 : 0);
    const ix = (K.has('kanan') ? 1 : 0) - (K.has('kiri') ? 1 : 0);
    const p = pemain.g.position;
    const bergerak = iz !== 0 || ix !== 0;
    const laju = K.has('lari') ? 7.5 : 4.2;
    if (bergerak) {
      const n = Math.hypot(ix, iz);
      const dx = (-Math.sin(s.yaw) * iz + Math.cos(s.yaw) * ix) / n;
      const dz = (-Math.cos(s.yaw) * iz - Math.sin(s.yaw) * ix) / n;
      [p.x, p.z] = tabrak(p.x + dx * laju * dt, p.z + dz * laju * dt, 0.35);
      const tuju = Math.atan2(dx, dz);
      let beda = tuju - pemain.g.rotation.y;
      beda = Math.atan2(Math.sin(beda), Math.cos(beda));
      pemain.g.rotation.y += beda * Math.min(1, dt * 12);
    }
    if (K.has('lompat') && p.y <= 0.001) s.vy = 6.5;
    s.vy -= 18 * dt;
    p.y = Math.max(0, p.y + s.vy * dt);
    if (p.y === 0) s.vy = 0;
    pemain.tinggi = p.y;
    gerakkan(pemain, bergerak, dt, laju);

    for (const k of warga) {
      const q = k.g.position;
      if (!k.tuju) {
        k.tunggu -= dt;
        if (k.tunggu <= 0) k.tuju = { x: acak(-24, 24), z: acak(-24, 24) };
        // saat diam, warga menoleh ke pemain
        const tujuRot = Math.atan2(p.x - q.x, p.z - q.z);
        let beda = Math.atan2(Math.sin(tujuRot - k.g.rotation.y), Math.cos(tujuRot - k.g.rotation.y));
        k.g.rotation.y += beda * Math.min(1, dt * 3);
        gerakkan(k, false, dt, k.laju);
        continue;
      }
      const dx = k.tuju.x - q.x;
      const dz = k.tuju.z - q.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.4) {
        k.tuju = null;
        k.tunggu = acak(1.5, 4);
        continue;
      }
      [q.x, q.z] = tabrak(q.x + (dx / d) * k.laju * dt, q.z + (dz / d) * k.laju * dt, 0.35);
      k.g.rotation.y = Math.atan2(dx, dz);
      gerakkan(k, true, dt, k.laju);
    }

    for (const b of bintang) {
      if (!b.visible) continue;
      b.rotation.y += dt * 2.5;
      b.position.y = 1.1 + Math.sin(s.waktu * 2 + b.position.x) * 0.18;
      if (Math.hypot(b.position.x - p.x, b.position.z - p.z) < 1.1) {
        b.visible = false;
        s.terkumpul++;
        saatBintang?.(s.terkumpul, JUMLAH_BINTANG);
      }
    }
    patung.rotation.y = Math.sin(s.waktu * 0.5) * 0.9;
    bulan.rotation.y = Math.sin(s.waktu * 0.3) * 0.35;
    bulan.lookAt(camera.position.x, bulan.position.y, camera.position.z);
    for (const a of awan) {
      a.position.x += dt * 0.6;
      if (a.position.x > 80) a.position.x = -80;
    }

    const cp = Math.cos(s.pitch);
    camera.position.set(
      p.x + Math.sin(s.yaw) * cp * s.jarak,
      p.y + 1.4 + Math.sin(s.pitch) * s.jarak,
      p.z + Math.cos(s.yaw) * cp * s.jarak
    );
    camera.lookAt(p.x, p.y + 1.25, p.z);
  }

  function ukur() {
    const w = wadah.clientWidth || 640;
    const h = Math.round((w * 3) / 4);
    renderer.setSize(w, h, false);
    el.style.width = '100%';
    el.style.height = 'auto';
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function putaran(now) {
    if (!s.hidup) return;
    const dt = Math.min(0.05, (now - s.terakhir) / 1000);
    s.terakhir = now;
    langkah(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(putaran);
  }

  // ---------- kendali ----------
  const PETA = {
    KeyW: 'maju', ArrowUp: 'maju', KeyS: 'mundur', ArrowDown: 'mundur',
    KeyA: 'kiri', ArrowLeft: 'kiri', KeyD: 'kanan', ArrowRight: 'kanan',
    Space: 'lompat', ShiftLeft: 'lari', ShiftRight: 'lari',
  };
  const mengetik = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
  const tekan = (e) => {
    const a = PETA[e.code];
    if (!a || mengetik(e)) return;
    e.preventDefault();
    s.kunci.add(a);
  };
  const lepas = (e) => {
    const a = PETA[e.code];
    if (a) s.kunci.delete(a);
  };
  const lepasSemua = () => s.kunci.clear();
  window.addEventListener('keydown', tekan);
  window.addEventListener('keyup', lepas);
  window.addEventListener('blur', lepasSemua);
  window.addEventListener('resize', ukur);
  el.addEventListener('pointerdown', (e) => {
    s.seret = { x: e.clientX, y: e.clientY };
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', (e) => {
    if (!s.seret) return;
    s.yaw -= (e.clientX - s.seret.x) * 0.008;
    s.pitch = Math.max(-0.1, Math.min(1.2, s.pitch + (e.clientY - s.seret.y) * 0.006));
    s.seret = { x: e.clientX, y: e.clientY };
  });
  const lepasSeret = () => { s.seret = null; };
  el.addEventListener('pointerup', lepasSeret);
  el.addEventListener('pointercancel', lepasSeret);
  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    s.jarak = Math.max(2.2, Math.min(14, s.jarak + e.deltaY * 0.005));
  }, { passive: false });

  ukur();
  langkah(0);
  requestAnimationFrame(putaran);

  return {
    ukur,
    langkah,
    gambar() { renderer.render(scene, camera); return el; },
    setKunci(aksi, nyala) { if (nyala) s.kunci.add(aksi); else s.kunci.delete(aksi); },
    lihatDepan() { s.yaw = pemain.g.rotation.y; s.pitch = 0.12; s.jarak = 3.2; },
    lihatBelakang() { s.yaw = pemain.g.rotation.y + Math.PI; s.pitch = 0.25; s.jarak = 5.5; },
    setKamera(yaw, pitch, jarak) { s.yaw = yaw; s.pitch = pitch; s.jarak = jarak; },
    info: () => ({
      pemain: { x: +pemain.g.position.x.toFixed(2), y: +pemain.g.position.y.toFixed(2), z: +pemain.g.position.z.toFixed(2) },
      warga: warga.length,
      wajah: wajah.length,
      bintang: s.terkumpul,
      totalBintang: JUMLAH_BINTANG,
      posisiBintang: bintang.filter((b) => b.visible).map((b) => [b.position.x, b.position.z]),
    }),
    pindahPemain(x, z) { pemain.g.position.x = x; pemain.g.position.z = z; },
    hentikan() {
      s.hidup = false;
      window.removeEventListener('keydown', tekan);
      window.removeEventListener('keyup', lepas);
      window.removeEventListener('blur', lepasSemua);
      window.removeEventListener('resize', ukur);
      scene.traverse((o) => {
        o.geometry?.dispose?.();
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose?.());
      });
      tekstur.dispose();
      renderer.dispose();
      wadah.replaceChildren();
    },
  };
}
