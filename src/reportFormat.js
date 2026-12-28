// Format angka & gaya kartu bersama untuk halaman laporan (Principal & Merchant)
// Format angka ringkas: Rb (ribu), Jt (juta), M (miliar), T (triliun)
export const formatAmount = (v) => {
  if (!v) return '-';
  const abs = Math.abs(v);
  const units = [[1e12, 'T'], [1e9, 'M'], [1e6, 'Jt'], [1e3, 'Rb']];
  const unit = units.find(([n]) => abs >= n);
  const num = unit ? v / unit[0] : v;
  const digits = unit ? (Math.abs(num) >= 10 ? 1 : 2) : 0;
  return `${num.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits })}${unit ? ` ${unit[1]}` : ''}`;
};
export const formatPct = (v) => (v === null || v === undefined ? '-' : `${v.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`);
export const signed = (v, digits) => `${v > 0 ? '+' : ''}${v.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;

export const CARD = 'bg-white rounded-2xl border border-slate-200/60 shadow-sm p-4';
export const CARD_TITLE = 'text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-3';
