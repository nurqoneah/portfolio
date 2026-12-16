// Efek suara sederhana dengan Web Audio (tanpa file audio).
let ctx = null;
let bisu = false;

function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function nada(f, dur = 0.12, { tipe = 'sine', vol = 0.18, ke = null, tunda = 0 } = {}) {
  if (bisu) return;
  const c = ac();
  if (!c) return;
  const t = c.currentTime + tunda;
  const o = c.createOscillator();
  const gn = c.createGain();
  o.type = tipe;
  o.frequency.setValueAtTime(f, t);
  if (ke) o.frequency.exponentialRampToValueAtTime(ke, t + dur);
  gn.gain.setValueAtTime(0.0001, t);
  gn.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(gn).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.03);
}

export const suara = {
  buka() { ac(); },
  setBisu(v) { bisu = v; },
  get bisu() { return bisu; },
  klik() { nada(520, 0.05, { tipe: 'square', vol: 0.06 }); },
  kena() { nada(660, 0.09, { tipe: 'triangle', ke: 990 }); },
  emas() { nada(784, 0.1, { tipe: 'triangle' }); nada(1175, 0.16, { tipe: 'triangle', tunda: 0.08 }); },
  buruk() { nada(220, 0.25, { tipe: 'sawtooth', ke: 90, vol: 0.13 }); },
  lompat() { nada(300, 0.15, { ke: 700, vol: 0.1 }); },
  hitung() { nada(440, 0.12, { tipe: 'square', vol: 0.1 }); },
  mulai() { nada(880, 0.35, { tipe: 'square', vol: 0.12 }); },
  selesai() { [523, 659, 784].forEach((f, i) => nada(f, 0.18, { tipe: 'triangle', tunda: i * 0.12 })); },
  menang() { [523, 659, 784, 1047].forEach((f, i) => nada(f, 0.25, { tipe: 'triangle', tunda: i * 0.14, vol: 0.2 })); },
};
