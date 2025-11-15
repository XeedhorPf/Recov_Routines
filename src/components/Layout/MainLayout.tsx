import React from 'react';
import { ThemeToggle } from './ThemeToggle';
import { signOut } from '../../lib/auth';
import { LogOut, Home, Activity, Utensils, Droplet, ClipboardList, User as UserIcon, Crown } from 'lucide-react';

interface MainLayoutProps {
  children: React.ReactNode;
  currentSection: string;
  onSectionChange: (section: string) => void;
  onLogout: () => void;
  userName?: string;
  userPlan?: 'free' | 'premium';
}

export function MainLayout({
  children,
  currentSection,
  onSectionChange,
  onLogout,
  userName,
  userPlan,
}: MainLayoutProps) {
  // Removed unused mobileMenuOpen state to keep code clean

  const handleLogout = async () => {
    await signOut();
    onLogout();
  };

  const navItems = [
    { id: 'dashboard', label: 'Inicio', icon: Home },
    { id: 'calculator', label: 'Métricas', icon: Activity },
    { id: 'routines', label: 'Rutinas', icon: Activity },
    { id: 'nutrition', label: 'Nutrición', icon: Utensils },
    { id: 'water', label: 'Agua', icon: Droplet },
    { id: 'symptoms', label: 'Síntomas', icon: ClipboardList },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-900 flex flex-col">
      <header className="sticky top-0 z-10 glass border-b border-slate-200/60 dark:border-slate-700/50 shadow-md">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-br from-brand-600 to-brand-700 p-2 rounded-lg shadow-md">
              <Activity className="text-white" size={20} />
            </div>
            <h1 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">Recov-Routines</h1>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            {userName && (
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700">
                <UserIcon size={16} className="text-slate-600 dark:text-slate-300" />
                <span className="text-sm font-medium truncate max-w-[180px]" title={userName}>{userName}</span>
                {userPlan && (
                  <span
                    className={`ml-1 inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border ${
                      userPlan === 'premium'
                        ? 'bg-amber-50 text-amber-700 border-amber-300'
                        : 'bg-slate-50 text-slate-700 border-slate-300'
                    }`}
                    title={userPlan === 'premium' ? 'Cuenta Premium' : 'Cuenta Gratis'}
                  >
                    {userPlan === 'premium' ? <Crown size={12} className="text-amber-500" /> : null}
                    {userPlan === 'premium' ? 'Premium' : 'Free'}
                  </span>
                )}
              </div>
            )}
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 px-3 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            >
              <LogOut size={18} />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <nav className="hidden md:flex md:w-64 md:flex-col glass border-r border-slate-200/60 dark:border-slate-700/50 shadow-sm">
          <div className="flex-1 px-4 py-6 space-y-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => onSectionChange(item.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
                    currentSection === item.id
                      ? 'bg-gradient-to-r from-brand-600 to-brand-700 text-white shadow-md'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 hover:translate-x-0.5'
                  }`}
                >
                  <Icon size={20} />
                  {item.label}
                </button>
              );
            })}
          </div>
        </nav>

        <main className="flex-1 overflow-auto">
          <div className="max-w-6xl mx-auto px-4 py-8">
            <div className="md:hidden mb-6 space-y-2">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => onSectionChange(item.id)}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${
                      currentSection === item.id
                        ? 'bg-gradient-to-r from-brand-600 to-brand-700 text-white shadow'
                        : 'bg-white/90 dark:bg-slate-900/60 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon size={20} />
                    {item.label}
                  </button>
                );
              })}
            </div>

            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
