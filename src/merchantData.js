// ==========================================
// DATA CONTOH (DUMMY) PROFITABILITAS MERCHANT — semua angka, MID, CIF & rekening di sini fiktif.
// Ganti MERCHANT_DB dengan data asli: 1 baris = 1 MID x 1 bulan x 1 segmen.
// ==========================================
// Kategori transaksi (filter Kategori & kolom tabel)
export const SEGMENTS = [
  { key: 'domCc', label: 'DOM CC' },
  { key: 'domQrisGpn', label: 'DOM QRIS GPN' },
  { key: 'international', label: 'International' },
  { key: 'onUs', label: 'On Us' },
];

// Rate biaya contoh terhadap Sales Volume
const RATES = {
  domCc: { share: 0.38, irf: 0.0142, sf: 0.0021 },
  domQrisGpn: { share: 0.3, irf: 0.0052, sf: 0.0012 },
  international: { share: 0.1, irf: 0.0195, sf: 0.0072 },
  onUs: { share: 0.22, irf: 0.005, sf: 0.0008 },
};
// Pola P/L contoh Jan..Des per kategori: positif = bulan profit, negatif = bulan loss
const PL_PATTERN = {
  domCc: [0.7, -0.5, 0.9, 0.4, -0.8, -0.4, 0.6, 1, -0.3, -0.9, 0.5, 0.8],
  domQrisGpn: [-0.4, 0.8, 0.6, -0.7, 0.5, 0.9, -0.5, 0.4, 0.7, -0.6, -0.3, 1],
  international: [-0.6, 0.4, -0.9, 0.7, -0.5, 0.8, -0.3, -0.8, 0.6, -0.4, 0.9, -0.7],
  onUs: [0.5, 0.9, -0.6, 0.7, 0.4, -0.5, 0.8, -0.3, 0.6, 1, -0.7, 0.5],
};
const PL_SWING = 0.25; // besar naik turun P/L terhadap biaya (IRF + SF)

// Atribut merchant untuk filter
export const MERCHANT_SEGMENTS = ['Anchor', 'Retail', 'Strategic', 'Top Retail'];
export const MCC_LIST = [
  'Education', 'Electronics', 'F&B', 'Fashion', 'Groceries', 'Health', 'Hobbies',
  'Home', 'Hotel', 'Marketplace', 'Others', 'Service', 'Transportation',
];

// [official_merchant, segmen, skala SV per bulan (Rp), daftar [mer_nm, mcc]]
const SOURCE = [
  ['Tokopedia', 'Strategic', 9.2e11, [['TOKOPEDIA MARKETPLACE', 'Marketplace'], ['TOKOPEDIA DIGITAL', 'Service']]],
  ['Shopee', 'Strategic', 8.4e11, [['SHOPEE INDONESIA', 'Marketplace'], ['SHOPEEFOOD', 'F&B']]],
  ['Traveloka', 'Anchor', 4.6e11, [['TRAVELOKA FLIGHT', 'Transportation'], ['TRAVELOKA HOTEL', 'Hotel']]],
  ['Blibli', 'Top Retail', 3.1e11, [['BLIBLI.COM', 'Marketplace']]],
  ['Indomaret', 'Anchor', 5.2e11, [['INDOMARET PUSAT', 'Groceries'], ['INDOMARET POINT', 'F&B']]],
  ['Alfamart', 'Anchor', 4.8e11, [['ALFAMART PUSAT', 'Groceries'], ['ALFAMIDI', 'Groceries']]],
  ['Hypermart', 'Top Retail', 1.9e11, [['HYPERMART JAKARTA', 'Groceries'], ['HYPERMART SURABAYA', 'Groceries']]],
  ['Grand Indonesia', 'Top Retail', 1.4e11, [['GRAND INDONESIA', 'Others']]],
];

// Merchant rekaan ("Contoh ..."): 2 MID untuk setiap kombinasi Segmen x MCC,
// supaya semua pilihan filter punya data. Hapus bagian ini saat data asli sudah masuk.
const FILLER = MERCHANT_SEGMENTS.map(segmen => {
  const names = MCC_LIST.flatMap(mcc => [1, 2].map(n => [`CONTOH ${mcc} ${segmen} ${n}`.toUpperCase(), mcc]));
  return [`Contoh ${segmen}`, segmen, names.length * 0.25e11, names];
});
const ALL_SOURCE = [...SOURCE, ...FILLER];
// Porsi SV per MID: merchant utama 70% / 30%, merchant rekaan bervariasi di sekitar rata-rata
const shareOf = (names, i) => (names.length > 2 ? (0.6 + (i % 5) * 0.2) / names.length : i === 0 ? 0.7 : 0.3);

export const MERCHANTS = ALL_SOURCE.flatMap(([official, segmen, scale, names], oi) => names.map(([merNm, mcc], i) => ({
  mid: `0000${7100210 + oi * 137 + i * 11}`,
  norek: `99900${11020300 + oi * 41017 + i * 523}`,
  cifNo: `9900${40120 + oi * 317}`, // satu CIF per official merchant
  merNm,
  official,
  segmen,
  mcc,
  scale: scale * shareOf(names, i),
})));
export const OFFICIAL_MERCHANTS = ALL_SOURCE.map(([official]) => official);

// Contoh merchant yang lebih sering loss (sisanya sedikit lebih sering profit)
const LOSS_BIAS = { Shopee: -0.3, Blibli: -0.3, Hypermart: -0.3, 'Contoh Retail': -0.3 };

const SEASONALITY = [0.88, 0.92, 1.08, 1.12, 0.97, 0.98, 1.02, 1.0, 0.97, 1.01, 1.05, 1.18];
const YEARS = [2025, 2026];

// Random ber-seed supaya angka contoh tidak berubah setiap refresh
let seed = 20260101;
const rand = (min, max) => {
  seed = (seed * 48271) % 2147483647;
  return min + (seed / 2147483647) * (max - min);
};

export const MERCHANT_DB = MERCHANTS.flatMap(m => YEARS.flatMap(year => SEASONALITY.flatMap((season, month) => {
  const growth = 1 + 0.008 * ((year - YEARS[0]) * 12 + month);
  return SEGMENTS.map(({ key }) => {
    const r = RATES[key];
    const salesVolume = Math.round(m.scale * r.share * season * growth * rand(0.85, 1.15));
    const irf = Math.round(salesVolume * r.irf * rand(0.95, 1.05));
    const sf = Math.round(salesVolume * r.sf * rand(0.95, 1.05));
    const funding = Math.round(salesVolume * rand(0.0004, 0.0016));
    // Pola tahun sebelumnya digeser 5 bulan supaya YoY bervariasi
    const pattern = PL_PATTERN[key][(month + (year === YEARS[0] ? 5 : 0)) % 12];
    const pnlFinal = (irf + sf) * PL_SWING * (pattern + (LOSS_BIAS[m.official] ?? 0.05) + rand(-0.4, 0.4));
    return {
      mid: m.mid,
      date: `${year}-${String(month + 1).padStart(2, '0')}-01`,
      segment: key,
      salesVolume,
      mdr: Math.round(pnlFinal + irf + sf - funding), // MDR diturunkan dari target P/L contoh
      irf,
      sf,
      funding,
    };
  });
})));
