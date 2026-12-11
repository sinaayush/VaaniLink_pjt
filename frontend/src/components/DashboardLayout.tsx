import React, { useState } from 'react';
import { LayoutDashboard, Kanban, Users, Settings, LogOut, Menu, X, PenTool} from 'lucide-react';
import type { AuthUser } from '../types/task';

interface DashboardLayoutProps {
  user: AuthUser;
  onLogout: () => void;
  onNavigate: (view: string) => void;
  currentView: string;
  children: React.ReactNode;
}

const navItems = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'board', label: 'Tasks', icon: Kanban },
  { id: 'sabha', label: 'Sabha-Sadan', icon: PenTool },
  { id: 'settings', label: 'Settings', icon: Settings },
];
const adminNavItems = [
  { id: 'team', label: 'Team', icon: Users },
];

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  user, onLogout, onNavigate, currentView, children
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-gradient-to-br from-lime-50 via-green-50 to-emerald-50 flex">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-white/70 backdrop-blur-xl border-r border-lime-200/50 transform transition-transform duration-300 lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex flex-col h-full">
          <div className="p-4 border-b border-lime-200/50">
            <div className="flex items-center gap-2">
              <img src="/vaanilink_logo.png" alt="VaaniLink" className="w-12 h-12 rounded-xl object-contain shadow-lg shadow-lime-400/30 bg-transparent" />
              <span className="text-base font-bold text-lime-900">VaaniLink</span>
            </div>
          </div>
          <nav className="flex-1 p-3 space-y-1">
            {(user.role === 'admin' ? [...navItems, ...adminNavItems] : navItems).map(item => {
              const Icon = item.icon;
              const active = currentView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => { onNavigate(item.id); setSidebarOpen(false); }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-left ${
                    active
                      ? 'bg-lime-500/20 text-lime-800 border border-lime-400/50 font-semibold'
                      : 'text-lime-700 hover:bg-white/60'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-sm">{item.label}</span>
                </button>
              );
            })}
          </nav>
          <div className="p-3 border-t border-lime-200/50">
            <div className="flex items-center gap-3 px-2">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-bold text-sm shadow-md" style={{ backgroundColor: user.color }}>
                {user.name.charAt(0)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-lime-900 truncate">{user.name}</p>
                <p className="text-xs text-lime-600 capitalize">{user.role}</p>
              </div>
              <button onClick={onLogout} className="p-2 rounded-xl text-lime-500 hover:text-red-600 hover:bg-red-50 transition-colors">
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 lg:ml-64">
        {/* Top bar */}
        <header className="sticky top-0 z-40 bg-white/60 backdrop-blur-xl border-b border-lime-200/50 px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button onClick={() => setSidebarOpen(!sidebarOpen)} className="lg:hidden p-2 rounded-xl hover:bg-white/60">
                {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
              <h1 className="text-lg font-bold text-lime-900 capitalize">{currentView}</h1>
            </div>
          </div>
        </header>
        <main className="p-4 lg:p-6">
          {children}
        </main>
      </div>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/30 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}
    </div>
  );
};
