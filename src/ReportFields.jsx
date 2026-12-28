import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

// Field pilihan & baris informasi bersama untuk halaman laporan (Principal & Merchant)
export const FieldSelect = ({ label, value, onChange, options, disabled }) => (
  <div className="flex flex-col gap-1 min-w-0">
    <label className="text-[11px] font-semibold text-slate-500">{label}</label>
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className={`w-full text-[12px] font-semibold border border-slate-200 rounded-lg py-1.5 pl-3 pr-7 outline-none appearance-none transition-colors ${disabled ? 'bg-slate-50 text-slate-300 cursor-not-allowed' : 'bg-white text-slate-700 cursor-pointer hover:border-blue-400'}`}
      >
        {options.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
      <ChevronDown size={12} className="text-slate-400 absolute right-2.5 top-2 pointer-events-none" />
    </div>
  </div>
);

export const InfoRow = ({ label, children }) => (
  <div className="flex justify-between gap-3 py-1.5 border-b border-slate-100 last:border-0">
    <span className="text-[12px] text-slate-500">{label}</span>
    <span className="text-[12px] font-semibold text-slate-800 text-right">{children}</span>
  </div>
);

// Dropdown centang (bisa pilih lebih dari satu). options: [{ key, label }], value: array key; kosong = All
export const FieldMultiSelect = ({ label, value, onChange, options }) => {
  const [open, setOpen] = useState(false);
  const text = value.length === 0 ? 'All' : options.filter(o => value.includes(o.key)).map(o => o.label).join(', ');
  const toggle = (key) => {
    const next = value.includes(key) ? value.filter(k => k !== key) : [...value, key];
    onChange(next.length === options.length ? [] : next); // semua dicentang = All
  };
  const item = 'flex items-center gap-2 px-3 py-1.5 text-[12px] font-semibold text-slate-700 cursor-pointer hover:bg-slate-50';
  return (
    <div className="flex flex-col gap-1 min-w-0" onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}>
      <span className="text-[11px] font-semibold text-slate-500">{label}</span>
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen(o => !o)}
          aria-label={`${label}: ${text}`}
          aria-expanded={open}
          className={`w-full text-left text-[12px] font-semibold border rounded-lg py-1.5 pl-3 pr-7 bg-white text-slate-700 truncate cursor-pointer transition-colors hover:border-blue-400 ${open ? 'border-blue-400' : 'border-slate-200'}`}
        >
          {text}
        </button>
        <ChevronDown size={12} className="text-slate-400 absolute right-2.5 top-2 pointer-events-none" />
        {open && (
          <>
            <div className="fixed inset-0 z-20" onClick={() => setOpen(false)}></div>
            <div role="group" aria-label={label} className="absolute z-30 left-0 right-0 top-full mt-1 py-1.5 max-h-72 overflow-y-auto bg-white border border-slate-200 rounded-lg shadow-lg">
              <label className={`${item} border-b border-slate-100`}>
                <input type="checkbox" checked={value.length === 0} onChange={() => onChange([])} className="accent-blue-600" />
                All
              </label>
              {options.map(o => (
                <label key={o.key} className={item}>
                  <input type="checkbox" checked={value.includes(o.key)} onChange={() => toggle(o.key)} className="accent-blue-600" />
                  {o.label}
                </label>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
