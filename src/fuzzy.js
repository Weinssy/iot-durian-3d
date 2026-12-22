// Implementasi persis Fuzzy Sugeno 3x3 dan logika kontrol dari sketch.ino Kelompok 3.

export const DURASI_MINIMUM = 3.5;       // detik (ambang siram terbaru 20 Des 2026)
export const JEDA_EVALUASI_MS = 5000;    // 5 detik
export const JEDA_SETELAH_SIRAM_MS = 10000; // 10 detik jeda resap
export const PH_MIN_IDEAL = 5.5;
export const PH_MAKS_IDEAL = 6.5;

export const LABEL_TANAH = ['Kering', 'Sedang', 'Basah'];
export const LABEL_SUHU = ['Sejuk', 'Hangat', 'Panas'];

// Singleton keluaran dalam detik skala demo (baris: tanah, kolom: suhu)
export const ATURAN_SUGENO = [
  [8, 12, 16], // Kering: Sejuk 8, Hangat 12, Panas 16
  [2,  4,  6], // Sedang: Sejuk 2, Hangat 4, Panas 6
  [0,  0,  0], // Basah: selalu 0 (akar durian peka busuk)
];

export function trapesiumTurun(x, a, b) {
  if (x <= a) return 1.0;
  if (x >= b) return 0.0;
  return (b - x) / (b - a);
}

export function trapesiumNaik(x, a, b) {
  if (x <= a) return 0.0;
  if (x >= b) return 1.0;
  return (x - a) / (b - a);
}

export function segitiga(x, a, puncak, b) {
  if (x <= a || x >= b) return 0.0;
  if (x < puncak) return (x - a) / (puncak - a);
  return (b - x) / (b - puncak);
}

export function hitungFuzzySugeno(tanah, suhu) {
  const muTanah = [
    trapesiumTurun(tanah, 40, 60), // Kering
    segitiga(tanah, 45, 65, 82),   // Sedang
    trapesiumNaik(tanah, 65, 80),  // Basah
  ];

  const muSuhu = [
    trapesiumTurun(suhu, 24, 29),  // Sejuk
    segitiga(suhu, 24, 29, 34),    // Hangat
    trapesiumNaik(suhu, 29, 34),   // Panas
  ];

  let pembilang = 0;
  let penyebut = 0;
  const matriksAlfa = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];

  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      const alfa = Math.min(muTanah[i], muSuhu[j]);
      matriksAlfa[i][j] = alfa;
      if (alfa <= 0) continue;
      pembilang += alfa * ATURAN_SUGENO[i][j];
      penyebut += alfa;
    }
  }

  const durasi = penyebut === 0 ? 0 : pembilang / penyebut;

  return {
    durasi,
    muTanah,
    muSuhu,
    matriksAlfa,
    pembilang,
    penyebut,
  };
}

export function isPhBermasalah(ph) {
  return ph < PH_MIN_IDEAL || ph > PH_MAKS_IDEAL;
}

export function pesanPeringatanPh(ph) {
  if (ph < PH_MIN_IDEAL) {
    return `pH ${ph.toFixed(2)} terlalu asam untuk durian. Pertimbangkan pengapuran sebelum memupuk.`;
  }
  if (ph > PH_MAKS_IDEAL) {
    return `pH ${ph.toFixed(2)} di atas rentang ideal durian 5,5-6,5. Periksa lagi sebelum memupuk.`;
  }
  return '';
}

/**
 * Meniru urutan prioritas baris 0 dan baris 1 pada LCD 16x2 di sketch.ino.
 */
export function formatLcdLines(state, nowMs) {
  const line0 = `T${Math.round(state.tanah)}% ${state.suhu.toFixed(1)}C pH${state.ph.toFixed(1)}`
    .slice(0, 16)
    .padEnd(16, ' ');

  let line1 = '';

  // 1. Offline bergantian tiap 2 detik
  if (state.offline && Math.floor(nowMs / 2000) % 2 === 0) {
    line1 = 'OFFLINE-lokal OK';
  }
  // 2. Pompa jalan di mode otomatis
  else if (state.pompa && state.mode === 'otomatis') {
    const sisa = Math.max(0, Math.ceil(state.sisaSiramDetik));
    line1 = `Siram ${sisa}s fuzzy`;
  }
  // 3. pH bermasalah
  else if (state.ph_bermasalah) {
    line1 = 'pH di luar ideal';
  }
  // 4. Otomatis dan fuzzy < 3.5
  else if (state.mode === 'otomatis' && state.fuzzy_detik < DURASI_MINIMUM) {
    line1 = state.tanah >= 60 ? 'Cukup lembap' : 'Belum perlu air';
  }
  // 5. Fallback status mode + rekomendasi fuzzy
  else if (state.mode === 'manual') {
    line1 = `Manual fuzzy ${state.fuzzy_detik.toFixed(1)}s`;
  } else {
    line1 = `Auto fuzzy ${state.fuzzy_detik.toFixed(1)}s`;
  }

  return [line0, line1.slice(0, 16).padEnd(16, ' ')];
}
