import { useState } from 'react';
import { signOut } from '../../lib/auth';
import { LogOut, Home, Activity, Utensils, Droplet, User as UserIcon } from 'lucide-react';

interface MainLayoutProps {
  children: React.ReactNode;
  currentSection: string;
  onSectionChange: (section: string) => void;
  onLogout: () => void;
  userName?: string;
}

export function MainLayout({
  children,
  currentSection,
  onSectionChange,
  onLogout,
  userName,
}: MainLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex flex-col">
      <header className="sticky top-0 z-10 bg-white/80 backdrop-blur supports-[backdrop-filter]:bg-white/60 border-b border-gray-200/60">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-blue-600 p-2 rounded-lg shadow-sm">
              <Activity className="text-white" size={22} />
            </div>
            <h1 className="text-xl md:text-2xl font-bold text-gray-900 tracking-tight">Recov-Routines</h1>
          </div>

          <div className="flex items-center gap-2">
            {userName && (
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-gray-100 text-gray-800 rounded-full border border-gray-200">
                <UserIcon size={16} className="text-gray-600" />
                <span className="text-sm font-medium truncate max-w-[180px]" title={userName}>{userName}</span>
              </div>
            )}
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 px-3 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <LogOut size={18} />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <nav className="hidden md:flex md:w-64 md:flex-col bg-white/80 backdrop-blur border-r border-gray-200/60">
          <div className="flex-1 px-4 py-6 space-y-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => onSectionChange(item.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                    currentSection === item.id
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-gray-700 hover:bg-gray-100'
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
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                      currentSection === item.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-white/90 text-gray-700 border border-gray-200 hover:bg-gray-50'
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
