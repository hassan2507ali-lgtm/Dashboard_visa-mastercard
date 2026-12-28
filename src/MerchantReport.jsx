import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import {
  Line, Bar, ComposedChart, XAxis, YAxis, CartesianGrid,
  Tooltip as RechartsTooltip, ResponsiveContainer, ReferenceLine
} from 'recharts';
import { MERCHANT_DB, MERCHANTS, OFFICIAL_MERCHANTS, SEGMENTS, MERCHANT_SEGMENTS, MCC_LIST } from './merchantData';
import { MONTHS_SHORT, buildPeriod, defaultReportSel } from './reportPeriod';
import { formatAmount, formatPct, CARD, CARD_TITLE } from './reportFormat';
import { FieldSelect, FieldMultiSelect, InfoRow } from './ReportFields';
import { niceStep, yAxisBase } from './chartAxis';

// ==========================================
// PERHITUNGAN
// PnL Transaction = MDR - IRF Fee - SF Fee
// PnL Final       = PnL Transaction + Funding
// ==========================================
const FIELDS = ['salesVolume', 'mdr', 'irf', 'sf', 'funding'];
const YEARS = [...new Set(MERCHANT_DB.map(d => d.date.slice(0, 4)))].sort();
// Periode tetap: Jan s.d. Des tahun berjalan (atau tahun terakhir yang ada datanya)
const YEAR = String(Math.min(new Date().getFullYear(), Number(YEARS[YEARS.length - 1])));
const PERIOD = buildPeriod(defaultReportSel(YEAR));
const toOptions = (list) => list.map(v => ({ key: v, label: v }));
// Segmen & MCC yang tersedia untuk official merchant terpilih, supaya hasil filter tidak pernah kosong
const availableFor = (merchant) => {
  const list = MERCHANTS.filter(m => merchant === 'All' || m.official === merchant);
  return {
    segmen: MERCHANT_SEGMENTS.filter(v => list.some(m => m.segmen === v)),
    mcc: MCC_LIST.filter(v => list.some(m => m.mcc === v)),
  };
};
// Pilihan kosong = semua
const matches = (selected, value) => selected.length === 0 || selected.includes(value);
const pickSegments = (keys) => (keys.length ? SEGMENTS.filter(s => keys.includes(s.key)) : SEGMENTS);
const MID_TO_MERCHANT = new Map(MERCHANTS.map(m => [m.mid, m]));

const sumItems = (items) => {
  const b = Object.fromEntries(FIELDS.map(f => [f, 0]));
  items.forEach(item => FIELDS.forEach(f => { b[f] += item[f]; }));
  const pnlTrx = b.mdr - b.irf - b.sf;
  const pnlFinal = pnlTrx + b.funding;
  return { ...b, pnlTrx, pnlFinal, marginFinal: b.salesVolume ? (pnlFinal / b.salesVolume) * 100 : null };
};

// Total per segmen + Total semua segmen yang tampil
const sumBySegment = (items, segments) => ({
  ...Object.fromEntries(segments.map(s => [s.key, sumItems(items.filter(d => d.segment === s.key))])),
  Total: sumItems(items),
});

const ROWS = [
  { label: 'Sales Volume', key: 'salesVolume', bold: true },
  { label: 'MDR', key: 'mdr' },
  { label: 'IRF Fee', key: 'irf' },
  { label: 'SF Fee', key: 'sf' },
  { label: 'PnL Transaction', key: 'pnlTrx', bold: true, signColor: true },
  { spacer: true },
  { label: 'Funding', key: 'funding' },
  { label: 'PnL Final', key: 'pnlFinal', bold: true, signColor: true },
];
// Kolom nominal per segmen di tabel detail merchant
const DETAIL_METRICS = ROWS.filter(r => !r.spacer);
// Baris tooltip chart: P/L + margin
const TOOLTIP_ROWS = [
  ...ROWS.filter(r => ['pnlTrx', 'funding', 'pnlFinal'].includes(r.key)),
  { label: 'Margin Final', key: 'marginFinal', pct: true, signColor: true },
];

const ID_COLUMNS = [
  { key: 'official', label: 'Official Merchant' },
  { key: 'segmen', label: 'Segmen' },
  { key: 'mcc', label: 'MCC' },
  { key: 'mid', label: 'MID' },
  { key: 'cifNo', label: 'CIF No' },
  { key: 'norek', label: 'No. Rekening' },
];

const valueClass = (row, v) => (row.signColor && v < 0 ? 'text-rose-600' : 'text-slate-800');
const renderVal = (row, v) => (row.pct ? formatPct(v) : formatAmount(v));

// ==========================================
// CHART P/L PER SEGMEN
// ==========================================
const PL_COLORS = { profit: '#22c55e', loss: '#ef4444', trx: '#1e3a8a' };

// Data chart: akumulasi berjalan per bulan (Jan s.d. bulan tersebut)
const buildTrend = (items) => MONTHS_SHORT.map((name, i) => {
  const b = sumItems(items.filter(d => Number(d.date.slice(5, 7)) - 1 <= i));
  return {
    ...b,
    name,
    profit: b.pnlFinal >= 0 ? b.pnlFinal : null,
    loss: b.pnlFinal < 0 ? b.pnlFinal : null,
  };
});

const buildTicks = (values) => {
  const lo = Math.min(0, ...values);
  const hi = Math.max(0, ...values);
  const step = niceStep((hi - lo) / 4);
  const first = Math.floor(lo / step);
  const last = Math.max(first + 1, Math.ceil(hi / step));
  return Array.from({ length: last - first + 1 }, (_, i) => +((first + i) * step).toPrecision(12));
};

// Label sumbu: tanpa nol di belakang koma & spasi non-breaking supaya tidak turun baris (60,0 M -> 60 M)
const formatTick = (v) => (v === 0 ? '0' : formatAmount(v).replace(/,(\d*?)0+(?=\s|$)/, (_, d) => (d ? `,${d}` : '')).replace(' ', '\u00a0'));

const PnlTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="bg-white/95 border border-slate-200 rounded-xl shadow-lg px-3 py-2 text-[12px] min-w-[200px]">
      <p className="font-bold text-slate-800 mb-1">{label}</p>
      {TOOLTIP_ROWS.map(r => (
        <div key={r.key} className="flex justify-between gap-4">
          <span className="text-slate-500">{r.label}</span>
          <span className={`font-semibold ${valueClass(r, d[r.key])}`}>{renderVal(r, d[r.key])}</span>
        </div>
      ))}
    </div>
  );
};

const PnlChart = ({ title, data, summary, periodLabel }) => {
  const ticks = buildTicks(data.flatMap(d => [d.pnlFinal, d.pnlTrx]));
  return (
    <div className={`${CARD} flex flex-col h-[280px] min-w-0`}>
      <p className="text-[13px] font-bold text-slate-700">{title}</p>
      <div className="flex items-baseline gap-1.5 mt-1">
        <p className={`text-[20px] font-bold leading-tight whitespace-nowrap ${summary.pnlFinal < 0 ? 'text-rose-600' : 'text-[#0f172a]'}`}>{formatAmount(summary.pnlFinal)}</p>
        <span className="text-[12px] font-semibold text-slate-500 whitespace-nowrap">{formatPct(summary.marginFinal)}</span>
      </div>
      <p className="text-[10px] text-slate-400">PnL Final · {periodLabel}</p>
      <div className="flex-1 min-h-0 w-full mt-3">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} stackOffset="sign" margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} dy={5} interval="preserveStartEnd" />
            <YAxis {...yAxisBase} tickMargin={4} width={52} tick={{ fontSize: 10, fill: '#64748b' }} domain={[ticks[0], ticks[ticks.length - 1]]} ticks={ticks} tickFormatter={formatTick} />
            <RechartsTooltip content={<PnlTooltip />} cursor={{ fill: '#f8fafc' }} />
            <ReferenceLine y={0} stroke="#0f172a" strokeWidth={1.5} />
            <Bar dataKey="profit" stackId="pl" fill={PL_COLORS.profit} radius={[3, 3, 0, 0]} maxBarSize={40} />
            <Bar dataKey="loss" stackId="pl" fill={PL_COLORS.loss} radius={[0, 0, 3, 3]} maxBarSize={40} />
            <Line type="linear" dataKey="pnlTrx" stroke={PL_COLORS.trx} strokeWidth={2} dot={{ r: 2, fill: PL_COLORS.trx, strokeWidth: 0 }} activeDot={{ r: 4 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

// ==========================================
// HALAMAN LAPORAN MERCHANT
// ==========================================
const TH = 'py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider whitespace-nowrap';
// Jumlah kolom chart mengikuti jumlah segmen yang dipilih
const CHART_GRID = { 1: '', 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-2 xl:grid-cols-3', 4: 'sm:grid-cols-2 xl:grid-cols-4' };
const TOTAL_COL = 'bg-blue-50/50 border-l border-slate-200/80';
const GROUP_LINE = 'border-l border-slate-200/80';

const MerchantReport = ({ showDetail, detailRef }) => {
  const [sel, setSel] = useState({ merchant: 'All', segments: [], segmen: [], mcc: [] });
  const [search, setSearch] = useState('');
  const set = (key) => (v) => setSel(s => ({ ...s, [key]: v }));

  const available = availableFor(sel.merchant);
  // Ganti merchant: pilihan Segmen / MCC yang tidak dimiliki merchant itu dilepas
  const setMerchant = (merchant) => setSel(s => {
    const next = availableFor(merchant);
    return { ...s, merchant, segmen: s.segmen.filter(v => next.segmen.includes(v)), mcc: s.mcc.filter(v => next.mcc.includes(v)) };
  });

  const segments = pickSegments(sel.segments);
  // Satu segmen terpilih -> kolom Total sama persis dengan segmennya, jadi tidak ditampilkan
  const columns = segments.length > 1 ? [...segments, { key: 'Total', label: 'Total' }] : segments;

  const { mainData, charts, details, midCount } = useMemo(() => {
    const shown = pickSegments(sel.segments);
    const segKeys = new Set(shown.map(s => s.key));
    const mids = new Set(MERCHANTS
      .filter(m => (sel.merchant === 'All' || m.official === sel.merchant) && matches(sel.segmen, m.segmen) && matches(sel.mcc, m.mcc))
      .map(m => m.mid));
    const db = MERCHANT_DB.filter(d => segKeys.has(d.segment) && mids.has(d.mid));
    const current = db.filter(d => d.date >= PERIOD.start && d.date <= PERIOD.end);
    const byMid = new Map();
    current.forEach(d => { if (!byMid.has(d.mid)) byMid.set(d.mid, []); byMid.get(d.mid).push(d); });
    return {
      mainData: sumBySegment(current, shown),
      charts: shown.map(s => ({ ...s, data: buildTrend(current.filter(d => d.segment === s.key)) })),
      details: [...byMid].map(([mid, items]) => ({ ...MID_TO_MERCHANT.get(mid), data: sumBySegment(items, shown) }))
        .sort((a, b) => b.data.Total.pnlFinal - a.data.Total.pnlFinal),
      midCount: byMid.size,
    };
  }, [sel]);

  const q = search.trim().toLowerCase();
  const visibleDetails = q
    ? details.filter(m => [m.merNm, m.official, m.mid, m.cifNo, m.norek].some(v => v.toLowerCase().includes(q)))
    : details;

  return (
    <section className="flex flex-col gap-4 pb-10">
      <div>
        <h3 className="font-bold text-[#0f172a] tracking-tight text-[15px]">Laporan Profitabilitas Merchant</h3>
        <p className="text-[12px] text-slate-500 mt-0.5">
          {sel.merchant === 'All' ? 'Semua merchant' : sel.merchant} – {sel.segments.length === 0 ? 'Semua kategori' : segments.map(s => s.label).join(', ')}
          {sel.segmen.length > 0 && ` – ${sel.segmen.join(', ')}`}{sel.mcc.length > 0 && ` – ${sel.mcc.join(', ')}`} · {PERIOD.label}
        </p>
      </div>

      {/* Pilihan & Informasi Periode */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className={CARD}>
          <p className={CARD_TITLE}>Pilihan</p>
          <div className="grid grid-cols-2 gap-3">
            <FieldSelect label="Official Merchant" value={sel.merchant} onChange={setMerchant} options={['All', ...OFFICIAL_MERCHANTS]} />
            <FieldMultiSelect label="Kategori" value={sel.segments} onChange={set('segments')} options={SEGMENTS} />
            <FieldMultiSelect label="Segmen" value={sel.segmen} onChange={set('segmen')} options={toOptions(available.segmen)} />
            <FieldMultiSelect label="MCC" value={sel.mcc} onChange={set('mcc')} options={toOptions(available.mcc)} />
          </div>
        </div>
        <div className={CARD}>
          <p className={CARD_TITLE}>Informasi Periode</p>
          <InfoRow label="Periode">{PERIOD.label}</InfoRow>
          <InfoRow label="Rentang">{PERIOD.rangeText}</InfoRow>
          <InfoRow label="Jumlah MID">{midCount} MID</InfoRow>
          <InfoRow label="Status">
            {midCount > 0
              ? <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase bg-emerald-100 text-emerald-700">OK</span>
              : <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase bg-rose-100 text-rose-700">Tidak ada data</span>}
          </InfoRow>
        </div>
      </div>

      {/* Visual P/L per segmen */}
      <div className="mt-2">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 mb-3">
          <h3 className="font-bold text-[#0f172a] tracking-tight text-[15px]">P/L per Kategori</h3>
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: PL_COLORS.profit }}></span>PnL Final (profit)</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: PL_COLORS.loss }}></span>PnL Final (loss)</span>
            <span className="flex items-center gap-1.5"><span className="w-4 h-0.5" style={{ backgroundColor: PL_COLORS.trx }}></span>PnL Transaction</span>
          </div>
        </div>
        <div className={`grid grid-cols-1 gap-4 ${CHART_GRID[charts.length]}`}>
          {charts.map(c => <PnlChart key={c.key} title={c.label} data={c.data} summary={mainData[c.key]} periodLabel={PERIOD.label} />)}
        </div>
      </div>

      {/* Tabel ringkasan per segmen */}
      <div className="bg-white rounded-2xl border border-slate-200/60 shadow-sm overflow-hidden">
        <div className="w-full overflow-x-auto">
          <table className={`w-full border-collapse table-fixed text-[13px] ${columns.length > 1 ? 'min-w-[860px]' : ''}`}>
            <thead className="bg-[#f8fafc]">
              <tr className="border-b border-slate-200/80">
                <th className={`${TH} py-3.5 pl-5 text-left ${columns.length > 1 ? 'w-[22%]' : 'w-1/2'}`}>Total</th>
                {columns.map(c => <th key={c.key} className={`${TH} py-3.5 pr-5 text-right ${c.key === 'Total' ? TOTAL_COL : ''}`}>{c.label}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ROWS.map((row) => {
                if (row.spacer) return <tr key="spacer" className="bg-slate-50/60"><td colSpan={1 + columns.length} className="h-3"></td></tr>;
                return (
                  <tr key={row.key} className="transition-colors hover:bg-slate-50/60">
                    <td className={`py-2.5 px-3 whitespace-nowrap ${row.bold ? 'pl-5 font-bold text-slate-800' : 'pl-8 text-slate-500'}`}>{row.label}</td>
                    {columns.map(c => {
                      const v = mainData[c.key][row.key];
                      return <td key={c.key} className={`py-2.5 pl-3 pr-5 text-right whitespace-nowrap tabular-nums ${row.bold ? 'font-bold' : 'font-medium'} ${valueClass(row, v)} ${c.key === 'Total' ? TOTAL_COL : ''}`}>{formatAmount(v)}</td>;
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tabel detail per MID (muncul saat tombol EX di sidebar nyala) */}
      {showDetail && (
        <div ref={detailRef} className="bg-white rounded-2xl border border-slate-200/60 shadow-sm overflow-hidden mt-2 scroll-mt-20 md:scroll-mt-6">
          <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-[#0f172a] tracking-tight text-[15px]">Detail Merchant</h3>
              <p className="text-[12px] text-slate-500">{visibleDetails.length} MID · {PERIOD.label} · urut PnL Final tertinggi</p>
            </div>
            <div className="relative flex items-center w-full sm:w-[260px]">
              <Search size={13} className="absolute left-2.5 text-slate-400 pointer-events-none" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, MID, CIF, rekening"
                aria-label="Cari merchant"
                className="w-full pl-8 pr-2 py-1.5 border border-slate-200 rounded-lg text-[12px] text-slate-700 outline-none focus:border-blue-400"
              />
            </div>
          </div>
          <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse text-[12px]">
              <thead className="bg-[#f8fafc]">
                <tr className="border-b border-slate-200/80">
                  <th rowSpan={2} className={`${TH} text-left sticky left-0 z-10 bg-[#f8fafc] border-r border-slate-200/80`}>Merchant Name</th>
                  {ID_COLUMNS.map(c => <th key={c.key} rowSpan={2} className={`${TH} text-left`}>{c.label}</th>)}
                  {columns.map(c => <th key={c.key} colSpan={DETAIL_METRICS.length} className={`${TH} text-center ${GROUP_LINE}`}>{c.label}</th>)}
                </tr>
                <tr className="border-b border-slate-200/80">
                  {columns.map(c => DETAIL_METRICS.map((m, j) => <th key={`${c.key}-${m.key}`} className={`${TH} text-right ${j === 0 ? GROUP_LINE : ''}`}>{m.label}</th>))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleDetails.map(m => (
                  <tr key={m.mid} className="group hover:bg-slate-50">
                    <td className="py-2 px-3 font-bold text-slate-800 whitespace-nowrap sticky left-0 z-10 bg-white group-hover:bg-slate-50 border-r border-slate-200/80">{m.merNm}</td>
                    {ID_COLUMNS.map(c => <td key={c.key} className="py-2 px-3 text-slate-600 whitespace-nowrap tabular-nums">{m[c.key]}</td>)}
                    {columns.map(c => DETAIL_METRICS.map((metric, j) => {
                      const v = m.data[c.key][metric.key];
                      return <td key={`${c.key}-${metric.key}`} className={`py-2 px-3 text-right whitespace-nowrap ${metric.bold ? 'font-bold' : 'font-medium'} ${valueClass(metric, v)} ${j === 0 ? 'border-l border-slate-100' : ''}`}>{formatAmount(v)}</td>;
                    }))}
                  </tr>
                ))}
              </tbody>
            </table>
            {visibleDetails.length === 0 && <p className="p-8 text-center text-[13px] text-slate-400">Tidak ada merchant yang cocok.</p>}
          </div>
        </div>
      )}
    </section>
  );
};

export default MerchantReport;
