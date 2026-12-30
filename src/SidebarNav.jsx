import { useLocation, useNavigate } from 'react-router-dom';
import { CreditCard, Book, FileText, Store } from 'lucide-react';

// Menu sidebar bersama. Tambah halaman baru cukup di sini.
const NAV_ITEMS = [
  { path: '/', title: 'Main Dashboard', icon: CreditCard },
  { path: '/detail-cost', title: 'Performance Monitoring', icon: Book },
  { path: '/detail-billing', title: 'Monitoring fee', icon: FileText },
  { path: '/merchant', title: 'Merchant Profitability', icon: Store },
];

const SidebarNav = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return (
    <nav className="flex flex-col gap-8 items-center">
      {NAV_ITEMS.map(item => {
        const active = pathname === item.path;
        return (
          <button
            key={item.path}
            onClick={() => { if (!active) navigate(item.path); }}
            className={`transition-colors ${active ? 'text-blue-600' : 'text-slate-400 hover:text-blue-600'}`}
            title={item.title}
            aria-label={item.title}
            aria-current={active ? 'page' : undefined}
          >
            <item.icon size={24} strokeWidth={1.5} />
          </button>
        );
      })}
    </nav>
  );
};

export default SidebarNav;
