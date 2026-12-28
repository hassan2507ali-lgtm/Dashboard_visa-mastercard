// Helper periode untuk Laporan Profitabilitas & filter chart Dashboard
export const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export const QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4'];
// Pilihan Bulan (Show = Monthly): rentang dari Januari. All = Jan s.d. Des, '3 Bulan' = Jan s.d. Mar, dst.
export const MONTH_RANGES = ['All', '3 Bulan', '6 Bulan', '9 Bulan', '12 Bulan'];
export const monthRangeLength = (range) => (range === 'All' ? 12 : parseInt(range, 10));

// Bulan terakhir (index 0-11) dari periode terpilih
export const periodEndMonth = ({ show, month, quarter }) => (show === 'Monthly' ? monthRangeLength(month) - 1 : (QUARTERS.indexOf(quarter) + 1) * 3 - 1);

// Pilihan default saat masuk mode EX (state dipegang Dashboard karena ikut memfilter chart Visa / Mastercard)
export const defaultReportSel = (year, now = new Date()) => ({
  product: 'All',
  principal: 'Both',
  show: 'Monthly',
  type: 'Cumulative',
  year: String(year),
  month: 'All', // rentang bulan (Show = Monthly)
  quarter: QUARTERS[Math.floor(now.getMonth() / 3)], // quarter hari ini (dipakai saat Show = Quarterly)
});

export const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const SHOW_OPTIONS = ['Monthly', 'Quarterly'];
// Cumulative = YTD (Jan s.d. periode terpilih), Position = hanya periode terpilih
export const TYPE_OPTIONS = ['Cumulative', 'Position'];


const pad = (n) => String(n).padStart(2, '0');
const lastDayOf = (year, monthIdx) => new Date(year, monthIdx + 1, 0).getDate();

// Rentang tanggal dari bulan awal s.d. bulan akhir (index bulan absolut: tahun * 12 + bulan, boleh lintas tahun)
const rangePeriod = (startAbs, endAbs, label) => {
  const sy = Math.floor(startAbs / 12), sm = startAbs % 12;
  const ey = Math.floor(endAbs / 12), em = endAbs % 12;
  const endDay = lastDayOf(ey, em);
  return {
    label,
    start: `${sy}-${pad(sm + 1)}-01`,
    end: `${ey}-${pad(em + 1)}-${pad(endDay)}`,
    rangeText: `1 ${MONTHS_SHORT[sm]} ${sy} s.d. ${endDay} ${MONTHS_SHORT[em]} ${ey}`,
  };
};
// Label rentang dalam satu tahun, mis. "Jan – Mar 2026"
const rangeLabel = (startAbs, endAbs) => `${MONTHS_SHORT[startAbs % 12]} – ${MONTHS_SHORT[endAbs % 12]} ${Math.floor(endAbs / 12)}`;

// Rentang tanggal berdasarkan Show, Tipe, Tahun, Bulan (rentang dari Januari) / Quarter
export const buildPeriod = ({ show, type, year, month, quarter }) => {
  const y = Number(year);
  if (show === 'Monthly') {
    // Bulan = rentang dari Januari (All = Jan s.d. Des, 3 Bulan = Jan s.d. Mar, dst.)
    const startAbs = y * 12;
    const endAbs = startAbs + monthRangeLength(month) - 1;
    return rangePeriod(startAbs, endAbs, month === 'All' ? `${y}` : rangeLabel(startAbs, endAbs));
  }
  const endMonth = periodEndMonth({ show, month, quarter });
  const startMonth = type === 'Cumulative' ? 0 : endMonth - 2;
  const base = `${quarter} ${y}`;
  return rangePeriod(y * 12 + startMonth, y * 12 + endMonth, type === 'Cumulative' ? `YTD ${base}` : base);
};

// Pembanding (otomatis): (1) periode sebelumnya, (2) periode yang sama tahun lalu
export const autoComparators = (sel) => {
  const y = Number(sel.year);
  // Monthly (rentang dari Januari): pembanding = rentang yang sama tahun lalu
  if (sel.show === 'Monthly') return [{ year: y - 1, month: sel.month, quarter: sel.quarter }];
  const q = QUARTERS.indexOf(sel.quarter);
  const prev = q === 0 ? { year: y - 1, month: sel.month, quarter: 'Q4' } : { year: y, month: sel.month, quarter: QUARTERS[q - 1] };
  return [prev, { year: y - 1, month: sel.month, quarter: sel.quarter }];
};
