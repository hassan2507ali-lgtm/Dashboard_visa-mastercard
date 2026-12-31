import { useMemo, useState } from 'react';
import { Search, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  Line, Bar, ComposedChart, XAxis, YAxis, CartesianGrid,
  Tooltip as RechartsTooltip, ResponsiveContainer, ReferenceLine, Legend
} from 'recharts';
import { MERCHANT_DB, MERCHANTS, OFFICIAL_MERCHANTS, SEGMENTS, MERCHANT_SEGMENTS, MCC_LIST } from './merchantData';
import { MONTHS, MONTHS_SHORT, buildPeriod, defaultReportSel } from './reportPeriod';
import { formatAmount, formatPct, CARD, CARD_TITLE } from './reportFormat';
import { FieldSelect, FieldSearchSelect, FieldMultiSelect, InfoRow } from './ReportFields';
import { AXIS_INTERVALS, niceStep, yAxisBase, buildPctTicks, buildAmountTicksBelowLine, formatPctTick } from './chartAxis';

// ==========================================
// PERHITUNGAN
// PnL Transaction = MDR - IRF Fee - SF Fee
// PnL             = PnL Transaction + Funding (With Funding) atau PnL Transaction saja (Without Funding)
// Income (chart)  = MDR + Funding (Without Funding: MDR saja)
// Cost (chart)    = IRF Fee + SF Fee, sehingga P/L = Income - Cost = PnL
// ==========================================
const FUNDING_OPTIONS = ['With Funding', 'Without Funding'];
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
// Merchant yang lolos filter Official Merchant, Segmen & MCC = pilihan di filter MID
const merchantsFor = (s) => MERCHANTS.filter(m => (s.merchant === 'All' || m.official === s.merchant) && matches(s.segmen, m.segmen) && matches(s.mcc, m.mcc));
const MID_TO_MERCHANT = new Map(MERCHANTS.map(m => [m.mid, m]));

const sumItems = (items, withFunding) => {
  const b = Object.fromEntries(FIELDS.map(f => [f, 0]));
  items.forEach(item => FIELDS.forEach(f => { b[f] += item[f]; }));
  const pnlTrx = b.mdr - b.irf - b.sf;
  if (!withFunding) b.funding = 0;
  const pnl = pnlTrx + b.funding;
  const cost = b.irf + b.sf;
  const income = pnl + cost;
  const ratio = (v) => (b.salesVolume ? (v / b.salesVolume) * 100 : null);
  return { ...b, pnlTrx, pnl, income, cost, incomeRatio: ratio(income), costRatio: ratio(cost), margin: ratio(pnl) };
};

// Total per segmen + Total semua segmen yang tampil
const sumBySegment = (items, segments, withFunding) => ({
  ...Object.fromEntries(segments.map(s => [s.key, sumItems(items.filter(d => d.segment === s.key), withFunding)])),
  Total: sumItems(items, withFunding),
});

// Kolom nominal per kategori di tabel Detail Merchant. Funding hanya muncul saat With Funding
const detailMetricsFor = (withFunding) => [
  { label: 'Sales Volume', key: 'salesVolume', bold: true },
  { label: 'MDR', key: 'mdr' },
  { label: 'IRF Fee', key: 'irf' },
  { label: 'SF Fee', key: 'sf' },
  ...(withFunding ? [{ label: 'Funding', key: 'funding' }] : []),
  { label: 'PnL', key: 'pnl', bold: true, signColor: true },
];
// Baris tabel ringkasan: total tebal, rinciannya menjorok di bawahnya. Funding hanya muncul saat With Funding
const summaryRowsFor = (withFunding) => [
  { label: 'Sales Volume', key: 'salesVolume', bold: true },
  { label: 'Income', key: 'income', bold: true },
  { label: 'MDR', key: 'mdr' },
  ...(withFunding ? [{ label: 'Funding', key: 'funding' }] : []),
  { label: 'Cost', key: 'cost', bold: true },
  { label: 'Interchange Fee', key: 'irf' },
  { label: 'Service Fee', key: 'sf' },
  { label: 'P/L', key: 'pnl', bold: true, signColor: true },
];
// Baris tooltip chart P/L
const PNL_TOOLTIP_ROWS = [
  { label: 'Income', key: 'income' },
  { label: 'Cost', key: 'cost' },
  { label: 'P/L', key: 'pnl', signColor: true },
  { label: 'Margin', key: 'margin', pct: true, signColor: true },
];

// Kategori di tabel Detail Merchant (tidak mengikuti filter Kategori)
const DETAIL_COLUMNS = [...SEGMENTS, { key: 'Total', label: 'Total' }];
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
// CHART GABUNGAN KATEGORI TERPILIH: SALES VOLUME, INCOME, COST, P/L
// ==========================================
const PL_COLORS = { profit: '#22c55e', loss: '#ef4444', withFunding: '#3b82f6', withoutFunding: '#94a3b8' };
const PL_LEGEND = ['Profit', 'Loss', 'With Funding', 'Without Funding'];

// Bar chart nominal (P/L punya chart sendiri: PnlChart). Gaya & warna sama dengan Main Dashboard.
// stack = komponen bar bertumpuk, urut dari bawah. ratioKey = garis % terhadap Sales Volume
const RATIO_COLOR = '#f59e0b';
const barMetricsFor = (withFunding) => [
  { key: 'salesVolume', label: 'Sales Volume', stack: [{ key: 'salesVolume', label: 'Sales Volume', color: '#1e3a8a' }] },
  {
    key: 'income', label: 'Income', ratioKey: 'incomeRatio', ratioLabel: 'Income to SV',
    stack: [
      { key: 'mdr', label: 'MDR', color: '#6366f1' },
      ...(withFunding ? [{ key: 'funding', label: 'Funding', color: '#06b6d4' }] : []),
    ],
  },
  {
    key: 'cost', label: 'Cost', ratioKey: 'costRatio', ratioLabel: 'Cost to SV', goodWhenDown: true,
    stack: [
      { key: 'sf', label: 'Service Fee', color: '#1e3a8a' },
      { key: 'irf', label: 'Interchange Fee', color: '#06b6d4' },
    ],
  },
];
// Baris tooltip: komponen, total, lalu rasio
const barTooltipRows = (metric) => (metric.ratioKey
  ? [...metric.stack, { label: `Total ${metric.label}`, key: metric.key }, { label: metric.ratioLabel, key: metric.ratioKey, pct: true }]
  : metric.stack);

// Data chart per bulan. Bar = PnL, garis = % margin dengan / tanpa Funding (0% saat loss, sama dengan Dashboard)
const buildTrend = (items, withFunding) => MONTHS_SHORT.map((name, i) => {
  const b = sumItems(items.filter(d => Number(d.date.slice(5, 7)) - 1 === i), withFunding);
  const marginLine = (v) => (b.salesVolume ? Math.max(0, (v / b.salesVolume) * 100) : 0);
  return {
    ...b,
    name,
    profit: b.pnl >= 0 ? b.pnl : null,
    loss: b.pnl < 0 ? b.pnl : null,
    withFunding: marginLine(b.pnl),
    withoutFunding: marginLine(b.pnlTrx),
  };
});
const pctChange = (value, base) => (base ? ((value - base) / Math.abs(base)) * 100 : null);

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

const TrendTooltip = ({ rows, active, payload, label }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="bg-white/95 border border-slate-200 rounded-xl shadow-lg px-3 py-2 text-[12px] min-w-[200px]">
      <p className="font-bold text-slate-800 mb-1">{label}</p>
      {rows.map(r => (
        <div key={r.key} className="flex justify-between gap-4">
          <span className="text-slate-500">{r.label}</span>
          <span className={`font-semibold ${valueClass(r, d[r.key])}`}>{renderVal(r, d[r.key])}</span>
        </div>
      ))}
    </div>
  );
};

// Kartu chart. Angka utama = bulan terakhir, dibanding bulan sebelumnya & bulan yang sama tahun lalu
const ChartCard = ({ title, data, prevYearData, metricKey, ratioKey, goodWhenDown = false, children }) => {
  const last = data[data.length - 1];
  const value = last[metricKey];
  const changes = [
    { label: 'YoY', pct: pctChange(value, prevYearData[data.length - 1][metricKey]) },
    { label: 'MoM', pct: pctChange(value, data[data.length - 2][metricKey]) },
  ].filter(c => c.pct !== null);
  // Panah = arah perubahan, warna = baik / buruk (Cost naik = merah)
  const isGood = (pct) => pct === 0 || (pct > 0) !== goodWhenDown;
  return (
    <div className={`${CARD} flex flex-col h-[320px] min-w-0`}>
      <div className="flex justify-between items-start gap-2">
        <p className="text-[13px] font-bold text-slate-700">{title}</p>
        <div className="flex gap-3 text-right shrink-0">
          {changes.map(c => (
            <div key={c.label}>
              <p className={`text-[12px] font-bold whitespace-nowrap ${isGood(c.pct) ? 'text-emerald-500' : 'text-rose-500'}`}>{c.pct >= 0 ? '▲' : '▼'} {Math.abs(c.pct).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%</p>
              <p className="text-[10px] text-slate-400">{c.label}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-baseline gap-1.5">
        <p className={`text-[20px] font-bold leading-tight whitespace-nowrap ${value < 0 ? 'text-rose-600' : 'text-[#0f172a]'}`}>{value < 0 ? '-' : ''}Rp {formatAmount(Math.abs(value))}</p>
        {ratioKey && <span className="text-[12px] font-semibold text-amber-500 whitespace-nowrap">{formatPct(last[ratioKey])}</span>}
      </div>
      <p className="text-[10px] text-slate-400">{MONTHS[data.length - 1]} {YEAR}</p>
      <div className="flex-1 min-h-0 w-full mt-3">
        <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
      </div>
    </div>
  );
};

const MetricBarChart = ({ metric, data, prevYearData }) => {
  const values = data.map(d => d[metric.key]);
  const ratios = metric.ratioKey ? data.map(d => d[metric.ratioKey] ?? 0) : null;
  // Dengan garis %: kedua sumbu 5 tick sejajar dan bar selalu di bawah garis (sama dengan Main Dashboard)
  const pctTicks = ratios && buildPctTicks(Math.min(...ratios), Math.max(...ratios));
  const ticks = ratios ? buildAmountTicksBelowLine(values, ratios, pctTicks) : buildTicks(values);
  const legend = [...metric.stack.map(c => c.label), metric.ratioLabel];
  return (
    <ChartCard title={metric.label} data={data} prevYearData={prevYearData} metricKey={metric.key} ratioKey={metric.ratioKey} goodWhenDown={metric.goodWhenDown}>
      <ComposedChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
        <CartesianGrid yAxisId="val" strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} dy={5} interval="preserveStartEnd" />
        <YAxis yAxisId="val" {...yAxisBase} tickMargin={4} width={48} tick={{ fontSize: 10, fill: '#64748b' }} domain={[ticks[0], ticks[ticks.length - 1]]} ticks={ticks} tickFormatter={formatTick} />
        {ratios && <YAxis yAxisId="pct" {...yAxisBase} orientation="right" tickMargin={4} width={40} tick={{ fontSize: 10, fill: RATIO_COLOR, fontWeight: 600 }} domain={[pctTicks[0], pctTicks[AXIS_INTERVALS]]} ticks={pctTicks} tickFormatter={formatPctTick} />}
        <RechartsTooltip content={<TrendTooltip rows={barTooltipRows(metric)} />} cursor={{ fill: '#f8fafc' }} />
        <Legend iconSize={8} wrapperStyle={{ fontSize: 10 }} itemSorter={(item) => legend.indexOf(item.value)} />
        {metric.stack.map((c, i) => (
          <Bar key={c.key} yAxisId="val" dataKey={c.key} name={c.label} stackId="stack" fill={c.color} radius={i === metric.stack.length - 1 ? [3, 3, 0, 0] : 0} maxBarSize={40} />
        ))}
        {ratios && <Line yAxisId="pct" type="linear" dataKey={metric.ratioKey} name={metric.ratioLabel} stroke={RATIO_COLOR} strokeWidth={2} dot={{ r: 3, fill: RATIO_COLOR, strokeWidth: 0 }} activeDot={{ r: 4 }} />}
      </ComposedChart>
    </ChartCard>
  );
};

const PnlChart = ({ data, prevYearData, withFunding }) => {
  const ticks = buildTicks(data.map(d => d.pnl));
  const lo = ticks[0];
  const hi = ticks[ticks.length - 1];
  // Sumbu % tersembunyi, garis nol sejajar dengan sumbu nominal
  const pctTop = Math.max(0.01, ...data.map(d => Math.max(d.withFunding, d.withoutFunding))) * 1.1;
  const pctDomain = hi > 0 ? [(pctTop * lo) / hi, pctTop] : [-pctTop, 0];
  return (
    <ChartCard title="P/L" data={data} prevYearData={prevYearData} metricKey="pnl" ratioKey="margin">
      <ComposedChart data={data} stackOffset="sign" margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
        <CartesianGrid yAxisId="val" strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} dy={5} interval="preserveStartEnd" />
        <YAxis yAxisId="val" {...yAxisBase} tickMargin={4} width={52} tick={{ fontSize: 10, fill: '#64748b' }} domain={[lo, hi]} ticks={ticks} tickFormatter={formatTick} />
        <YAxis yAxisId="pct" orientation="right" hide domain={pctDomain} allowDataOverflow />
        <RechartsTooltip content={<TrendTooltip rows={PNL_TOOLTIP_ROWS} />} cursor={{ fill: '#f8fafc' }} />
        <Legend iconSize={8} wrapperStyle={{ fontSize: 10 }} itemSorter={(item) => PL_LEGEND.indexOf(item.value)} />
        <ReferenceLine yAxisId="val" y={0} stroke="#0f172a" strokeWidth={1.5} />
        <Bar yAxisId="val" dataKey="profit" name="Profit" stackId="pl" fill={PL_COLORS.profit} radius={[3, 3, 0, 0]} maxBarSize={40} />
        <Bar yAxisId="val" dataKey="loss" name="Loss" stackId="pl" fill={PL_COLORS.loss} radius={[0, 0, 3, 3]} maxBarSize={40} />
        <Line yAxisId="pct" type="linear" dataKey="withoutFunding" name="Without Funding" stroke={PL_COLORS.withoutFunding} strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
        {withFunding && <Line yAxisId="pct" type="linear" dataKey="withFunding" name="With Funding" stroke={PL_COLORS.withFunding} strokeWidth={2} dot={false} activeDot={{ r: 4 }} />}
      </ComposedChart>
    </ChartCard>
  );
};

// ==========================================
// HALAMAN LAPORAN MERCHANT
// ==========================================
const TH = 'py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider whitespace-nowrap';
const TOTAL_COL = 'bg-blue-50/50 border-l border-slate-200/80';
const ROWS_PER_PAGE = 20; // baris per halaman di Detail Merchant
const PAGE_BTN = 'flex items-center gap-1 px-3 py-1.5 border border-slate-200 rounded-lg text-[12px] font-bold text-slate-600 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all';
const GROUP_LINE = 'border-l border-slate-200/80';

const MerchantReport = ({ showDetail, detailRef }) => {
  const [sel, setSel] = useState({ merchant: 'All', segments: [], segmen: [], mcc: [], mid: [], funding: FUNDING_OPTIONS[0] });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  // Setiap filter berubah, pilihan MID yang tidak lolos filter lain dilepas
  const changeSel = (update) => setSel(prev => {
    const next = update(prev);
    const mids = new Set(merchantsFor(next).map(m => m.mid));
    return { ...next, mid: next.mid.filter(v => mids.has(v)) };
  });
  const set = (key) => (v) => changeSel(s => ({ ...s, [key]: v }));

  const available = availableFor(sel.merchant);
  // Ganti merchant: pilihan Segmen / MCC yang tidak dimiliki merchant itu dilepas
  const setMerchant = (merchant) => changeSel(s => {
    const next = availableFor(merchant);
    return { ...s, merchant, segmen: s.segmen.filter(v => next.segmen.includes(v)), mcc: s.mcc.filter(v => next.mcc.includes(v)) };
  });

  const midOptions = merchantsFor(sel).map(m => ({ key: m.mid, label: m.mid, hint: m.merNm }));
  const withFunding = sel.funding === FUNDING_OPTIONS[0];
  const detailMetrics = detailMetricsFor(withFunding); // kolom nominal per segmen di tabel detail merchant

  const segments = pickSegments(sel.segments);
  // Satu segmen terpilih -> kolom Total sama persis dengan segmennya, jadi tidak ditampilkan
  const columns = segments.length > 1 ? [...segments, { key: 'Total', label: 'Total' }] : segments;

  const { mainData, trend, prevYearTrend, midCount } = useMemo(() => {
    const shown = pickSegments(sel.segments);
    const segKeys = new Set(shown.map(s => s.key));
    const mids = new Set(merchantsFor(sel).map(m => m.mid).filter(mid => matches(sel.mid, mid)));
    const db = MERCHANT_DB.filter(d => segKeys.has(d.segment) && mids.has(d.mid));
    const current = db.filter(d => d.date >= PERIOD.start && d.date <= PERIOD.end);
    const ofYear = (year) => buildTrend(db.filter(d => d.date.startsWith(year)), withFunding);
    return {
      mainData: sumBySegment(current, shown, withFunding),
      // Chart = gabungan semua kategori yang dipilih
      trend: ofYear(YEAR),
      prevYearTrend: ofYear(String(Number(YEAR) - 1)),
      midCount: new Set(current.map(d => d.mid)).size,
    };
  }, [sel, withFunding]);

  // Detail Merchant selalu berisi semua MID & semua kategori: hanya filter Funding yang berpengaruh
  const details = useMemo(() => {
    const byMid = new Map();
    MERCHANT_DB.filter(d => d.date >= PERIOD.start && d.date <= PERIOD.end)
      .forEach(d => { if (!byMid.has(d.mid)) byMid.set(d.mid, []); byMid.get(d.mid).push(d); });
    return [...byMid].map(([mid, items]) => ({ ...MID_TO_MERCHANT.get(mid), data: sumBySegment(items, SEGMENTS, withFunding) }))
      .sort((a, b) => b.data.Total.pnl - a.data.Total.pnl);
  }, [withFunding]);

  const q = search.trim().toLowerCase();
  const visibleDetails = q
    ? details.filter(m => [m.merNm, m.official, m.mid, m.cifNo, m.norek].some(v => v.toLowerCase().includes(q)))
    : details;
  const totalPages = Math.max(1, Math.ceil(visibleDetails.length / ROWS_PER_PAGE));
  const startIndex = (page - 1) * ROWS_PER_PAGE;
  const pageDetails = visibleDetails.slice(startIndex, startIndex + ROWS_PER_PAGE);

  return (
    <section className="flex flex-col gap-4 pb-10">
      <div>
        <h3 className="font-bold text-[#0f172a] tracking-tight text-[15px]">Merchant Profitability</h3>
        <p className="text-[12px] text-slate-500 mt-0.5">
          {sel.merchant === 'All' ? 'Semua merchant' : sel.merchant} – {sel.segments.length === 0 ? 'Semua kategori' : segments.map(s => s.label).join(', ')}
          {sel.segmen.length > 0 && ` – ${sel.segmen.join(', ')}`}{sel.mcc.length > 0 && ` – ${sel.mcc.join(', ')}`}
          {sel.mid.length > 0 && ` – ${sel.mid.length > 3 ? `${sel.mid.length} MID` : `MID ${sel.mid.join(', ')}`}`} – {sel.funding} · {PERIOD.label}
        </p>
      </div>

      {/* Pilihan & Informasi Periode */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className={CARD}>
          <p className={CARD_TITLE}>Pilihan</p>
          <div className="grid grid-cols-2 gap-3">
            <FieldSearchSelect label="Official Merchant" value={sel.merchant} onChange={setMerchant} options={['All', ...OFFICIAL_MERCHANTS]} />
            <FieldMultiSelect label="Kategori" value={sel.segments} onChange={set('segments')} options={SEGMENTS} />
            <FieldMultiSelect label="Segmen" value={sel.segmen} onChange={set('segmen')} options={toOptions(available.segmen)} />
            <FieldMultiSelect label="MCC" value={sel.mcc} onChange={set('mcc')} options={toOptions(available.mcc)} />
            <FieldMultiSelect label="MID" value={sel.mid} onChange={set('mid')} options={midOptions} searchable />
            <FieldSelect label="Funding" value={sel.funding} onChange={(v) => { set('funding')(v); setPage(1); }} options={FUNDING_OPTIONS} />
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

      {/* Visual gabungan kategori terpilih: Sales Volume, Income, Cost, P/L */}
      <div className="mt-2">
        <h3 className="font-bold text-[#0f172a] tracking-tight text-[15px] mb-3">{sel.segments.length === 0 ? 'Semua Kategori' : segments.map(s => s.label).join(' + ')}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {barMetricsFor(withFunding).map(m => <MetricBarChart key={m.key} metric={m} data={trend} prevYearData={prevYearTrend} />)}
          <PnlChart data={trend} prevYearData={prevYearTrend} withFunding={withFunding} />
        </div>
      </div>

      {/* Tabel ringkasan per segmen */}
      <div className="bg-white rounded-2xl border border-slate-200/60 shadow-sm overflow-hidden">
        <div className="w-full overflow-x-auto">
          <table className={`w-full border-collapse table-fixed text-[13px] ${columns.length > 1 ? 'min-w-[860px]' : ''}`}>
            <thead className="bg-[#f8fafc]">
              <tr className="border-b border-slate-200/80">
                <th className={`${TH} py-3.5 pl-5 text-left ${columns.length > 1 ? 'w-[22%]' : 'w-1/2'}`}>Jenis</th>
                {columns.map(c => <th key={c.key} className={`${TH} py-3.5 pr-5 text-right ${c.key === 'Total' ? TOTAL_COL : ''}`}>{c.label}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summaryRowsFor(withFunding).map((row) => {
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
              <p className="text-[12px] text-slate-500">{visibleDetails.length} MID · Semua kategori · {sel.funding} · {PERIOD.label} · urut PnL tertinggi</p>
            </div>
            <div className="relative flex items-center w-full sm:w-[260px]">
              <Search size={13} className="absolute left-2.5 text-slate-400 pointer-events-none" />
              <input
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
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
                  {DETAIL_COLUMNS.map(c => <th key={c.key} colSpan={detailMetrics.length} className={`${TH} text-center ${GROUP_LINE}`}>{c.label}</th>)}
                </tr>
                <tr className="border-b border-slate-200/80">
                  {DETAIL_COLUMNS.map(c => detailMetrics.map((m, j) => <th key={`${c.key}-${m.key}`} className={`${TH} text-right ${j === 0 ? GROUP_LINE : ''}`}>{m.label}</th>))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pageDetails.map(m => (
                  <tr key={m.mid} className="group hover:bg-slate-50">
                    <td className="py-2 px-3 font-bold text-slate-800 whitespace-nowrap sticky left-0 z-10 bg-white group-hover:bg-slate-50 border-r border-slate-200/80">{m.merNm}</td>
                    {ID_COLUMNS.map(c => <td key={c.key} className="py-2 px-3 text-slate-600 whitespace-nowrap tabular-nums">{m[c.key]}</td>)}
                    {DETAIL_COLUMNS.map(c => detailMetrics.map((metric, j) => {
                      const v = m.data[c.key][metric.key];
                      return <td key={`${c.key}-${metric.key}`} className={`py-2 px-3 text-right whitespace-nowrap ${metric.bold ? 'font-bold' : 'font-medium'} ${valueClass(metric, v)} ${j === 0 ? 'border-l border-slate-100' : ''}`}>{formatAmount(v)}</td>;
                    }))}
                  </tr>
                ))}
              </tbody>
            </table>
            {visibleDetails.length === 0 && <p className="p-8 text-center text-[13px] text-slate-400">Tidak ada merchant yang cocok.</p>}
          </div>
          <div className="flex flex-col sm:flex-row justify-between items-center px-4 py-3 border-t border-slate-100 gap-3">
            <p className="text-[12px] text-slate-500 font-medium">
              Showing <span className="font-bold text-slate-700">{visibleDetails.length > 0 ? startIndex + 1 : 0}</span> to <span className="font-bold text-slate-700">{startIndex + pageDetails.length}</span> of <span className="font-bold text-slate-700">{visibleDetails.length}</span> entries
            </p>
            <div className="flex items-center gap-2">
              <button onClick={() => setPage(page - 1)} disabled={page === 1} className={PAGE_BTN}><ChevronLeft size={14} /> Previous</button>
              <div className="px-3 py-1 text-[13px] font-bold text-slate-700 bg-slate-100 rounded-lg">{page} / {totalPages}</div>
              <button onClick={() => setPage(page + 1)} disabled={page >= totalPages} className={PAGE_BTN}>Next <ChevronRight size={14} /></button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default MerchantReport;
