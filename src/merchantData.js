// ==========================================
// DATA CONTOH (DUMMY) PROFITABILITAS MERCHANT — semua angka, MID, CIF & rekening di sini fiktif.
// Ganti MERCHANT_DB dengan data asli: 1 baris = 1 MID x 1 bulan x 1 segmen.
// ==========================================
export const SEGMENTS = [
  { key: 'domCc', label: 'DOM CC' },
  { key: 'domQrisGpn', label: 'DOM QRIS GPN' },
  { key: 'international', label: 'International' },
  { key: 'onUs', label: 'On Us' },
];

// Rate contoh terhadap Sales Volume. On Us tidak lewat principal, jadi IRF & SF = 0
const RATES = {
  domCc: { share: 0.38, mdr: 0.0175, irf: 0.0142, sf: 0.0021 },
  domQrisGpn: { share: 0.3, mdr: 0.0075, irf: 0.0052, sf: 0.0012 },
  international: { share: 0.1, mdr: 0.0245, irf: 0.0195, sf: 0.0072 },
  onUs: { share: 0.22, mdr: 0.004, irf: 0, sf: 0 },
};

// [official_merchant, skala SV per bulan (Rp), daftar mer_nm]
const SOURCE = [
  ['Tokopedia', 9.2e11, ['TOKOPEDIA MARKETPLACE', 'TOKOPEDIA DIGITAL']],
  ['Shopee', 8.4e11, ['SHOPEE INDONESIA', 'SHOPEEFOOD']],
  ['Traveloka', 4.6e11, ['TRAVELOKA FLIGHT', 'TRAVELOKA HOTEL']],
  ['Blibli', 3.1e11, ['BLIBLI.COM']],
  ['Indomaret', 5.2e11, ['INDOMARET PUSAT', 'INDOMARET POINT']],
  ['Alfamart', 4.8e11, ['ALFAMART PUSAT', 'ALFAMIDI']],
  ['Hypermart', 1.9e11, ['HYPERMART JAKARTA', 'HYPERMART SURABAYA']],
  ['Grand Indonesia', 1.4e11, ['GRAND INDONESIA']],
];

export const MERCHANTS = SOURCE.flatMap(([official, scale, names], oi) => names.map((merNm, i) => ({
  mid: `0000${7100210 + oi * 137 + i * 11}`,
  norek: `99900${11020300 + oi * 41017 + i * 523}`,
  cifNo: `9900${40120 + oi * 317}`, // satu CIF per official merchant
  merNm,
  official,
  scale: scale * (i === 0 ? 0.7 : 0.3),
})));
export const OFFICIAL_MERCHANTS = SOURCE.map(([official]) => official);

// Contoh merchant dengan MDR khusus (lebih murah dari biaya IRF + SF) -> P/L merchant jadi loss
const SPECIAL_MDR = { Shopee: 0.75, Blibli: 0.78, Hypermart: 0.72 };
// MDR naik turun antar bulan supaya ada bulan profit & bulan loss
const mdrWave = (month) => 1 + 0.08 * Math.sin(month * 1.1 + 0.6);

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
    return {
      mid: m.mid,
      date: `${year}-${String(month + 1).padStart(2, '0')}-01`,
      segment: key,
      salesVolume,
      mdr: Math.round(salesVolume * r.mdr * (SPECIAL_MDR[m.official] ?? 1) * mdrWave(month) * rand(0.97, 1.03)),
      irf: Math.round(salesVolume * r.irf * rand(0.92, 1.1)),
      sf: Math.round(salesVolume * r.sf * rand(0.9, 1.1)),
      funding: Math.round(salesVolume * rand(0.0004, 0.0016)),
    };
  });
})));
