import { useEffect, useState } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { ChevronRight, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { navigationConfig } from '@/configs/navigationConfig';
import { BrandLogo, LapShieldLoaderSVG, useMinimumLoaderTime } from '@/components/ui';
import { ProfileDrawer } from '@/components/ProfileDrawer';

export default function ControlPanelLayout() {
  const { user, isLoading, isAuthenticated, hasRight, logout } = useAuth();
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  useEffect(() => {
    const handler = () => setProfileOpen(true);
    window.addEventListener('lapshield:open-profile', handler);
    return () => window.removeEventListener('lapshield:open-profile', handler);
  }, []);

  const showLoader = useMinimumLoaderTime(isLoading);

  if (showLoader) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-6">
        <LapShieldLoaderSVG theme="light" label="ADMIN PANEL" className="h-64 sm:h-72 w-auto" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const isNavMatch = (item: (typeof navigationConfig)[number]) => {
    const paths = item.matchPaths || [item.path];
    return paths.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  };

  const visibleNav = navigationConfig.filter((item) => hasRight(item.right));
  const currentNav = navigationConfig.find(isNavMatch);

  if (currentNav?.right && !hasRight(currentNav.right)) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background p-6 text-center">
        <h1 className="font-display text-2xl font-bold text-foreground">Access Restricted</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          You don&apos;t have permission to view this section.
        </p>
        <Link
          to="/dashboard"
          className="mt-6 rounded-xl bg-primary px-5 py-2.5 text-sm font-medium text-white"
        >
          Go to Dashboard
        </Link>
      </div>
    );
  }

  const SidebarContent = () => (
    <div className="flex h-full flex-col bg-[#0B172A] text-slate-200">
      <div className="flex items-center justify-between gap-2 border-b border-slate-800/90 px-5 py-4">
        <BrandLogo inverted size="md" />
        <span className="rounded-md border border-blue-400/30 bg-blue-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-blue-300">
          Admin
        </span>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active = isNavMatch(item);
          return (
            <Link
              key={item.id}
              to={item.path}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                active
                  ? 'bg-blue-600 text-white shadow-sm shadow-blue-950/50'
                  : 'text-slate-300/85 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon size={17} className={active ? 'text-white' : 'text-slate-400'} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-800/90 p-3 space-y-2.5 bg-[#081222]">
        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            setProfileOpen(true);
          }}
          className="w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left hover:bg-white/10 transition-colors group"
        >
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white truncate">{user?.name}</p>
            <p className="text-xs text-slate-400 truncate">{user?.email}</p>
          </div>
          <ChevronRight
            size={15}
            className="shrink-0 text-slate-500 group-hover:text-slate-200 transition-colors"
          />
        </button>
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/60 px-3.5 py-2 text-xs font-medium text-slate-300 hover:border-red-500/50 hover:bg-red-950/40 hover:text-red-200 transition-colors"
        >
          <LogOut size={14} /> Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-800 bg-[#0B172A]">
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-64 bg-[#0B172A] shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-300 hover:bg-white/10"
              aria-label="Close navigation"
            >
              <X size={18} />
            </button>
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 min-w-0 flex flex-col lg:h-screen lg:overflow-hidden">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-white/95 backdrop-blur px-4 py-3 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg border border-border p-2 text-foreground hover:bg-muted"
            aria-label="Open navigation"
          >
            <Menu size={18} />
          </button>
          <span className="font-display text-sm font-semibold text-foreground">
            {currentNav?.label || 'Lapshield Admin'}
          </span>
          <div className="w-9" />
        </header>

        <main className="flex-1 min-h-0 flex flex-col overflow-y-auto p-4 sm:p-5 lg:p-6 w-full">
          <Outlet />
        </main>
      </div>

      <ProfileDrawer open={profileOpen} onClose={() => setProfileOpen(false)} />
    </div>
  );
}
