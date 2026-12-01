import { ReactNode, useState } from 'react';
import { LogOut, ReceiptText, LayoutDashboard, ShoppingCart, Menu, X } from 'lucide-react';
import { useAuth } from '../auth';
import { Role } from '../lib/types';

export type TabKey = 'bills' | 'expenses' | 'dashboard';

const TABS: { key: TabKey; label: string; icon: ReactNode }[] = [
  { key: 'bills', label: 'Bills', icon: <ReceiptText size={20} /> },
  { key: 'expenses', label: 'Expenses', icon: <ShoppingCart size={20} /> },
  { key: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={20} /> },
];

const ROLE_LABEL: Record<Role, string> = { admin: 'Admin', ca: 'CA', user: 'User' };

export function Layout({
  tab,
  onTab,
  children,
}: {
  tab: TabKey;
  onTab: (t: TabKey) => void;
  children: ReactNode;
}) {
  const { user, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const nav = (
    <nav className="flex flex-col gap-1">
      {TABS.map((t) => (
        <button
          key={t.key}
          onClick={() => {
            onTab(t.key);
            setMenuOpen(false);
          }}
          className={`flex items-center gap-3 rounded-xl px-4 py-2.5 text-left text-sm font-semibold transition ${
            tab === t.key
              ? 'bg-brand text-navy-900'
              : 'text-navy-100 hover:bg-navy-700'
          }`}
        >
          {t.icon}
          {t.label}
        </button>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-navy-900 p-5 md:flex">
        <div className="mb-8">
          <p className="text-xl font-extrabold tracking-tight text-white">
            kharcha<span className="text-brand">Pani</span>
          </p>
          <p className="text-xs font-medium text-navy-200">by Har setu</p>
        </div>
        {nav}
        <div className="mt-auto border-t border-navy-700 pt-4">
          <p className="text-sm font-semibold text-white">{user?.name}</p>
          <p className="mb-3 text-xs text-navy-200">{ROLE_LABEL[user!.role]}</p>
          <button className="btn-outline w-full justify-center" onClick={signOut}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>

      {/* Mobile header */}
      <header className="sticky top-0 z-30 flex items-center justify-between bg-navy-900 px-4 py-3 md:hidden">
        <div>
          <p className="text-lg font-extrabold tracking-tight text-white">
            kharcha<span className="text-brand">Pani</span>
          </p>
          <p className="text-[10px] font-medium text-navy-200">by Har setu</p>
        </div>
        <button
          className="rounded-lg p-2 text-white"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="Menu"
        >
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </header>

      {menuOpen && (
        <div className="fixed inset-x-0 top-[57px] z-20 border-b border-navy-700 bg-navy-900 p-4 md:hidden">
          {nav}
          <div className="mt-4 flex items-center justify-between border-t border-navy-700 pt-3">
            <div>
              <p className="text-sm font-semibold text-white">{user?.name}</p>
              <p className="text-xs text-navy-200">{ROLE_LABEL[user!.role]}</p>
            </div>
            <button className="btn-outline py-2" onClick={signOut}>
              <LogOut size={16} /> Sign out
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-[1700px] px-4 pb-24 pt-4 md:pb-10 md:pl-72 md:pr-10">
        {children}
      </main>

      {/* Mobile bottom tab bar */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-200 bg-white md:hidden">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => onTab(t.key)}
            className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-semibold transition ${
              tab === t.key ? 'text-navy-900' : 'text-slate-400'
            }`}
          >
            <span
              className={`rounded-lg px-4 py-1 transition ${
                tab === t.key ? 'bg-brand' : ''
              }`}
            >
              {t.icon}
            </span>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
