import React, { useMemo } from 'react';
import { capPct, INCENTIVE_RATE } from './chartAxis';
import { QUARTERS, MONTH_RANGES, SHOW_OPTIONS, TYPE_OPTIONS, buildPeriod, autoComparators } from './reportPeriod';
import { formatAmount, formatPct, signed, CARD, CARD_TITLE } from './reportFormat';
import { FieldSelect, InfoRow } from './ReportFields';

// ==========================================
// LAPORAN PROFITABILITAS PRINCIPAL
// Pilihan, Informasi Periode, dan tabel Segmen (Domestic / Int'l / Total + Δ)
// ==========================================

const PRODUCT_OPTIONS = ['All', 'Credit Card', 'Debit Card', 'Acquiring'];
const PRINCIPAL_OPTIONS = ['Both', 'Visa', 'Mastercard'];
// Agregasi data per region + komponen income / cost (komponen diturunkan dari data dummy)
const emptyBucket = () => ({ sv: 0, interchange: 0, mdr: 0, kurs: 0, serviceFee: 0, icFee: 0, incentive: 0 });
// Kolom tabel: Principal "Both" -> per produk (Credit / Debit / Acquiring), Visa / Mastercard -> per region (Domestic / Int'l).
// Jenis Produk memfilter data (mis. Credit Card -> hanya transaksi Credit).
const REGION_COLUMNS = [
  { key: 'Domestic', label: 'Domestic', of: (item) => (item.region === 'International' ? null : 'Domestic') },
  { key: 'International', label: "Int'l", of: (item) => (item.region === 'International' ? 'International' : null) },
];
const PRODUCT_COLUMNS = [
  { key: 'Credit Card', label: 'Credit' },
  { key: 'Debit Card', label: 'Debit' },
  { key: 'Acquiring', label: 'Acquiring' },
].map(c => ({ ...c, of: (item) => (item.group === c.key ? c.key : null) }));
const getColumns = (principal, product) => {
  if (principal !== 'Both') return REGION_COLUMNS;
  return product === 'All' ? PRODUCT_COLUMNS : PRODUCT_COLUMNS.filter(c => c.key === product);
};

const aggregate = (db, { principal, product, start, end }) => {
  const columns = getColumns(principal, product);
  const res = { days: new Set() };
  columns.forEach(c => { res[c.key] = emptyBucket(); });
  db.forEach(item => {
    if (principal === 'Both' ? !['Visa', 'Mastercard'].includes(item.principal) : item.principal !== principal) return;
    if (item.date < start || item.date > end) return;
    if (product !== 'All' && item.group !== product) return;
    const segKey = columns.map(c => c.of(item)).find(Boolean);
    if (!segKey) return;
    const b = res[segKey];
    b.sv += item.salesVolume;
    // Rincian komponen sama dengan stacked bar di chart Dashboard
    b.interchange += item.incomeInterchange;
    b.mdr += item.incomeMdr;
    b.kurs += item.incomeKurs;
    b.serviceFee += item.costService;
    b.icFee += item.costInterchange;
    b.incentive += item.principalCost * INCENTIVE_RATE; // Incentive Principal = 10% dari Cost (sama dengan chart Dashboard)
    res.days.add(item.date);
  });
  const total = emptyBucket();
  Object.keys(total).forEach(k => { total[k] = columns.reduce((sum, c) => sum + res[c.key][k], 0); });
  const withDerived = (b) => {
    const income = b.interchange + b.mdr + b.kurs;
    const cost = b.serviceFee + b.icFee;
    const net = income - cost;
    const netInc = net + b.incentive;
    // Rasio terhadap Sales Volume (%), dibatasi maks 3% (sama dengan chart dashboard)
    const ratio = (v) => (b.sv ? capPct((v / b.sv) * 100) : null);
    return { ...b, income, cost, net, netInc, incomeToVol: ratio(income), costToVol: ratio(cost), margin: ratio(net), marginInc: ratio(netInc) };
  };
  const out = { Total: withDerived(total), days: res.days.size };
  columns.forEach(c => { out[c.key] = withDerived(res[c.key]); });
  return out;
};

// Baris tabel Segmen (sesuai format laporan)
const ROWS = [
  { label: 'Sales Volume (off us)', key: 'sv', bold: true },
  { label: 'Income', key: 'income', bold: true },
  { label: 'a. Interchange Fee & ATM', key: 'interchange' },
  { label: 'b. MDR', key: 'mdr' },
  { label: 'c. Selisih Kurs', key: 'kurs' },
  // Hanya ditampilkan: tidak ikut dijumlah ke Income, karena sudah dihitung di Net Profit/Loss (with incentive)
  { label: 'd. Insentif (di luar total)', key: 'incentive' },
  { label: 'Income to Volume', key: 'incomeToVol', pct: true },
  { label: 'Cost', key: 'cost', bold: true },
  { label: 'a. Service Fee', key: 'serviceFee' },
  { label: 'b. Interchange Fee', key: 'icFee' },
  { label: 'Cost to Volume', key: 'costToVol', pct: true },
  { label: 'Net Profit/Loss', key: 'net', bold: true, signColor: true },
  { label: 'Margin', key: 'margin', bold: true, pct: true, signColor: true },
  { spacer: true },
  { label: 'Incentive Principal', key: 'incentive' },
  { label: 'Net Profit/Loss (with incentive)', key: 'netInc', bold: true, signColor: true },
  { label: 'Margin (with incentive)', key: 'marginInc', bold: true, pct: true, signColor: true },
];

// Δ: perubahan % untuk nominal, selisih bps untuk rasio
const computeDelta = (row, main, comp) => {
  const a = main.Total[row.key];
  const b = comp.Total[row.key];
  if (row.pct) {
    if (a === null || b === null) return null;
    const bps = (a - b) * 100;
    return { value: bps, text: `${signed(bps, 1)} bps` };
  }
  if (!b) return null;
  const pct = ((a - b) / Math.abs(b)) * 100;
  return { value: pct, text: `${signed(pct, 1)}%` };
};

const ProfitabilityReport = ({ db, sel, onChange }) => {
  const years = useMemo(() => [...new Set(db.map(d => d.date.slice(0, 4)))].sort(), [db]);
  const set = (key) => (v) => onChange(s => ({ ...s, [key]: v }));
  const isMonthly = sel.show === 'Monthly';

  const mainPeriod = buildPeriod(sel);
  const compPeriods = autoComparators(sel).map(c => buildPeriod({ ...sel, ...c, year: String(c.year) }));

  const mainData = aggregate(db, { ...sel, ...mainPeriod });
  const compData = compPeriods.map(p => aggregate(db, { ...sel, ...p }));
  const hasData = mainData.days > 0;
  // Kolom tabel per produk (Both) atau per region (Visa / Mastercard) + Total
  const columns = [...getColumns(sel.principal, sel.product), { key: 'Total', label: 'Total' }];

  const valueClass = (row, v) => (row.signColor && v < 0 ? 'text-rose-600' : 'text-slate-800');
  const renderVal = (row, v) => (row.pct ? formatPct(v) : formatAmount(v));
  const th = 'py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider';

  return (
    <section className="flex flex-col gap-4">
      {/* Judul */}
      <div>
        <h3 className="font-bold text-[#0f172a] tracking-tight text-[15px]">Laporan Profitabilitas Principal</h3>
        <p className="text-[12px] text-slate-500 mt-0.5">
          {sel.product} – {sel.principal} · {mainPeriod.label} ({sel.show}, {sel.type})
        </p>
      </div>

      {/* 2 kartu atas: Pilihan, Informasi Periode */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className={CARD}>
          <p className={CARD_TITLE}>Pilihan</p>
          <div className="grid grid-cols-2 gap-3">
            <FieldSelect label="Jenis Produk" value={sel.product} onChange={set('product')} options={PRODUCT_OPTIONS} />
            <FieldSelect label="Principal" value={sel.principal} onChange={set('principal')} options={PRINCIPAL_OPTIONS} />
            <FieldSelect label="Show" value={sel.show} onChange={set('show')} options={SHOW_OPTIONS} />
            <FieldSelect label="Tipe" value={sel.type} onChange={set('type')} options={TYPE_OPTIONS} />
            <FieldSelect label="Tahun" value={sel.year} onChange={set('year')} options={years} />
            {isMonthly
              ? <FieldSelect label="Bulan" value={sel.month} onChange={set('month')} options={MONTH_RANGES} />
              : <FieldSelect label="Quarter" value={sel.quarter} onChange={set('quarter')} options={QUARTERS} />}
          </div>
        </div>

        <div className={CARD}>
          <p className={CARD_TITLE}>Informasi Periode</p>
          <InfoRow label="Periode">{mainPeriod.label}</InfoRow>
          <InfoRow label="Rentang">{mainPeriod.rangeText}</InfoRow>
          <InfoRow label="Hari data">{mainData.days} hari</InfoRow>
          <InfoRow label="Status">
            {hasData
              ? <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase bg-emerald-100 text-emerald-700">OK</span>
              : <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase bg-rose-100 text-rose-700">Tidak ada data</span>}
          </InfoRow>
        </div>
      </div>

      {/* Tabel Segmen */}
      <div className="bg-white rounded-2xl border border-slate-200/60 shadow-sm overflow-hidden">
        <div className="w-full overflow-x-auto">
          <table className="w-full border-collapse min-w-[1100px] text-[12px]">
            <thead className="bg-[#f8fafc]">
              <tr className="border-b border-slate-200/80">
                <th rowSpan={2} className={`${th} text-left w-[230px]`}>Segmen</th>
                <th colSpan={columns.length} className={`${th} text-center text-[#1e3a8a] border-l border-slate-200/80`}>{mainPeriod.label}</th>
                {compPeriods.map((p, i) => <th key={i} colSpan={columns.length + 1} className={`${th} text-center border-l border-slate-200/80`}>vs {p.label}</th>)}
              </tr>
              <tr className="border-b border-slate-200/80">
                {columns.map((c, j) => <th key={`m-${c.key}`} className={`${th} text-right ${j === 0 ? 'border-l border-slate-200/80' : ''}`}>{c.label}</th>)}
                {compPeriods.map((_, i) => [...columns.map(c => c.label), 'Δ'].map((h, j) => <th key={`${i}-${h}`} className={`${th} text-right ${j === 0 ? 'border-l border-slate-200/80' : ''}`}>{h}</th>))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ROWS.map((row, idx) => {
                if (row.spacer) return <tr key={`sp-${idx}`} className="bg-slate-50/60"><td colSpan={1 + columns.length + compPeriods.length * (columns.length + 1)} className="h-3"></td></tr>;
                const weight = row.bold ? 'font-bold' : 'font-medium';
                const sub = !row.bold && !row.pct;
                const renderGroup = (data) => columns.map(({ key: r }, j) => {
                  const v = data[r][row.key];
                  return <td key={r} className={`py-2 px-3 text-right ${weight} ${valueClass(row, v)} ${j === 0 ? 'border-l border-slate-100' : ''}`}>{renderVal(row, v)}</td>;
                });
                return (
                  <tr key={row.label} className={`transition-colors hover:bg-slate-50/60 ${row.bold ? 'bg-white' : ''}`}>
                    <td className={`py-2 px-3 ${row.bold ? 'font-bold text-slate-800' : sub ? 'pl-6 text-slate-500' : 'text-slate-500 italic'}`}>{row.label}</td>
                    {renderGroup(mainData)}
                    {compData.map((cd, i) => {
                      const delta = computeDelta(row, mainData, cd);
                      return (
                        <React.Fragment key={i}>
                          {renderGroup(cd)}
                          <td className="py-2 px-3 text-right">
                            {delta
                              ? <span className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold ${delta.value < 0 ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'}`}>{delta.text}</span>
                              : <span className="text-slate-300">-</span>}
                          </td>
                        </React.Fragment>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};

export default ProfitabilityReport;
