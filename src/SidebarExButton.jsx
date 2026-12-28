import { Table2 } from 'lucide-react';

// Tombol EX di sidebar: klik = nyala & tabel muncul, klik lagi = mati & tabel hilang
const SidebarExButton = ({ active, onClick, label }) => (
  <button
    onClick={onClick}
    title={`${active ? 'Sembunyikan' : 'Tampilkan'} ${label}`}
    aria-pressed={active}
    className={`group mt-4 mb-auto flex flex-col items-center gap-1 transition-colors ${active ? 'text-blue-600' : 'text-slate-400 hover:text-blue-600'}`}
  >
    <span className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-colors ${active ? 'bg-blue-50' : 'group-hover:bg-white'}`}>
      <Table2 size={24} strokeWidth={1.5} />
    </span>
    <span className="text-[10px] font-semibold">EX</span>
  </button>
);

export default SidebarExButton;
