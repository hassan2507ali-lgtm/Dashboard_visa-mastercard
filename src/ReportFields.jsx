import { useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';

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

const ITEM = 'flex items-center gap-2 px-3 py-1.5 text-[12px] font-semibold text-slate-700 cursor-pointer hover:bg-slate-50';

// Isi dropdown: kotak cari (opsional) tetap di atas, daftar pilihan di bawahnya bisa di-scroll.
// Dipasang hanya saat dropdown terbuka, jadi kata kunci otomatis kosong lagi setiap dibuka.
const DropdownPanel = ({ label, options, searchable, onClose, children }) => {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const visible = q ? options.filter(o => `${o.label} ${o.hint ?? ''}`.toLowerCase().includes(q)) : options;
  return (
    <>
      <div className="fixed inset-0 z-20" onClick={onClose}></div>
      <div className="absolute z-30 left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden">
        {searchable && (
          <div className="relative p-2 border-b border-slate-100">
            <Search size={12} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari..."
              aria-label={`Cari ${label}`}
              className="w-full pl-7 pr-2 py-1.5 border border-slate-200 rounded-lg text-[12px] text-slate-700 outline-none focus:border-blue-400"
            />
          </div>
        )}
        <div role="group" aria-label={label} className="py-1.5 max-h-60 overflow-y-auto overscroll-contain">
          {children(visible, q !== '')}
          {visible.length === 0 && <p className="px-3 py-1.5 text-[12px] text-slate-400">Tidak ada pilihan yang cocok.</p>}
        </div>
      </div>
    </>
  );
};

// Label, tombol, dan buka/tutup dropdown. children: (options yang tampil, sedang mencari, tutup) => isi daftar
const FieldDropdown = ({ label, text, options, searchable, children }) => {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <div className="flex flex-col gap-1 min-w-0" onKeyDown={(e) => { if (e.key === 'Escape') close(); }}>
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
          <DropdownPanel label={label} options={options} searchable={searchable} onClose={close}>
            {(visible, searching) => children(visible, searching, close)}
          </DropdownPanel>
        )}
      </div>
    </div>
  );
};

// Dropdown satu pilihan dengan kotak cari. options: array string
export const FieldSearchSelect = ({ label, value, onChange, options }) => (
  <FieldDropdown label={label} text={value} options={options.map(o => ({ key: o, label: o }))} searchable>
    {(visible, _searching, close) => visible.map(o => (
      <button
        key={o.key}
        type="button"
        aria-pressed={o.key === value}
        onClick={() => { onChange(o.key); close(); }}
        className={`${ITEM} w-full text-left ${o.key === value ? 'bg-blue-50 text-blue-700' : ''}`}
      >
        {o.label}
      </button>
    ))}
  </FieldDropdown>
);

// Dropdown centang (bisa pilih lebih dari satu). options: [{ key, label, hint? }], value: array key; kosong = All
export const FieldMultiSelect = ({ label, value, onChange, options, searchable }) => {
  const text = value.length === 0 ? 'All' : options.filter(o => value.includes(o.key)).map(o => o.label).join(', ');
  const toggle = (key) => {
    const next = value.includes(key) ? value.filter(k => k !== key) : [...value, key];
    onChange(next.length === options.length ? [] : next); // semua dicentang = All
  };
  return (
    <FieldDropdown label={label} text={text} options={options} searchable={searchable}>
      {(visible, searching) => (
        <>
          {!searching && (
            <label className={`${ITEM} border-b border-slate-100`}>
              <input type="checkbox" checked={value.length === 0} onChange={() => onChange([])} className="accent-blue-600" />
              All
            </label>
          )}
          {visible.map(o => (
            <label key={o.key} className={ITEM}>
              <input type="checkbox" checked={value.includes(o.key)} onChange={() => toggle(o.key)} className="accent-blue-600 shrink-0" />
              <span className="min-w-0">
                {o.label}
                {o.hint && <span className="block truncate text-[10px] font-medium text-slate-400" title={o.hint}>{o.hint}</span>}
              </span>
            </label>
          ))}
        </>
      )}
    </FieldDropdown>
  );
};
