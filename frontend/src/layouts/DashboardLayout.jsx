import { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import {
  Briefcase,
  ChevronRight,
  FileText,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  ShieldCheck,
  Sparkles,
  UserCircle2,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useChatbot } from '../context/ChatbotContext';
import { BrandLogo } from '../components/BrandLogo';
import { getDefaultTaxYear } from '../utils/taxYear';

const CLIENT_NAV = [
  { label: 'Client Overview', route: '/dashboard', icon: LayoutDashboard },
  { label: 'Personal Documents', sublabel: '1040 / W-2', route: '/upload-personal', icon: FileText },
  { label: 'Business Ledgers', sublabel: '1120-S / P&L', route: '/upload-business', icon: Briefcase },
  { label: 'Profile & Security', route: '/profile', icon: UserCircle2 },
];

const ADMIN_NAV = [
  { label: 'Client Management', sublabel: 'Reviews & Dossiers', route: '/admin-dashboard', icon: Users },
  { label: 'Staff Account', route: '/profile', icon: UserCircle2 },
];

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const { openChatbot } = useChatbot();
  const { pathname } = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';
  const isSuperAdmin = user?.role === 'super_admin';

  const displayName = user?.name || user?.email?.split('@')[0] || 'User';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'AB';

  const roleLabel = isSuperAdmin ? 'Super Admin' : isAdmin ? 'Staff CPA' : 'Client';

  const navItems = isAdmin ? ADMIN_NAV : CLIENT_NAV;

  const getPageLabel = () => {
    if (pathname === '/dashboard') return 'Client Overview';
    if (pathname === '/upload-personal') return 'Personal Documents (1040 / W-2)';
    if (pathname === '/upload-business') return 'Business Ledgers (1120-S / P&L)';
    if (pathname === '/profile') return isAdmin ? 'Staff Account & Security' : 'Profile & Security';
    if (pathname.startsWith('/admin-user-detail')) return 'Client Dossier Review';
    if (pathname.startsWith('/admin')) return 'Client Management & Reviews';
    return 'Workspace';
  };

  const closeMobileNav = () => {
    setMobileNavOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#112238] text-slate-200 select-none">
      {/* Brand Header */}
      <div className="h-14 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <Link
          to={isAdmin ? '/admin-dashboard' : '/dashboard'}
          onClick={closeMobileNav}
          className="focus:outline-none text-left"
        >
          <BrandLogo variant="dark" size="sm" />
        </Link>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1.5 rounded-md text-slate-400 hover:text-white cursor-pointer"
          aria-label="Close portal menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        <div>
          <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
            {isSuperAdmin ? 'Partner Workspace' : isAdmin ? 'Staff CPA Workspace' : 'Client Workspace'}
          </p>
          <nav aria-label="Portal Navigation" className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.route === '/admin-dashboard'
                  ? pathname.startsWith('/admin')
                  : pathname === item.route;

              return (
                <Link
                  key={item.route}
                  to={item.route}
                  onClick={closeMobileNav}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-colors ${
                    isActive
                      ? 'bg-[#0D7A63] text-white'
                      : 'text-slate-300 hover:bg-white/6 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.sublabel && (
                    <span
                      className={`font-mono text-[10px] shrink-0 hidden xl:inline ${
                        isActive ? 'text-emerald-100' : 'text-slate-400'
                      }`}
                    >
                      {item.sublabel.split(' ')[0]}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Vault & Season Readiness Widget */}
        <div className="px-3">
          <div className="rounded-lg bg-white/[0.04] border border-white/10 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#C59B4E]">
                TY {getDefaultTaxYear()} Vault
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-emerald-300">
                <ShieldCheck className="w-3 h-3" />
                RBAC
              </span>
            </div>
            <p className="text-[11px] text-slate-300 leading-snug">
              {isAdmin
                ? 'Practice-wide CPA document control and AI ledger review active.'
                : 'Role-scoped client document exchange with CPA sign-off.'}
            </p>
            <div className="pt-1 flex items-center gap-1.5 text-[10px] text-slate-400">
              <Lock className="w-3 h-3 text-[#C59B4E] shrink-0" />
              <span>Access-Controlled Client Portal</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Active User Profile & Actions */}
      <div className="p-4 border-t border-white/10 space-y-3 shrink-0">
        <Link
          to="/profile"
          onClick={closeMobileNav}
          aria-current={pathname === '/profile' ? 'page' : undefined}
          className="w-full flex items-center gap-2.5 px-1 text-left group"
        >
          <div className="w-8 h-8 rounded-lg bg-[#1B3352] border border-[#C59B4E]/40 text-[#C59B4E] font-mono text-xs font-semibold flex items-center justify-center shrink-0">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-white truncate group-hover:text-[#C59B4E] transition-colors">
              {displayName}
            </p>
            <p className="text-[11px] text-slate-400 truncate">
              {roleLabel} &middot; {user?.email || ''}
            </p>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => {
            setMobileNavOpen(false);
            logout();
          }}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F6F8FA] text-[#0B1320]">
      {/* Fixed 240px Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 border-r border-slate-200/20 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#112238]/60 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative w-64 max-w-[82vw] h-full shadow-2xl">
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col overflow-x-clip">
        {/* Crisp 56px Breadcrumb & Action Top Bar */}
        <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200/90 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-md border border-slate-200 text-[#0B1320] hover:bg-slate-50 cursor-pointer shrink-0"
              aria-label="Open portal navigation"
            >
              <Menu className="w-4 h-4" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm min-w-0">
              <Link
                to={isAdmin ? '/admin-dashboard' : '/dashboard'}
                className="text-slate-500 hover:text-[#0B1320] transition-colors whitespace-nowrap hidden sm:inline"
              >
                {isAdmin ? (isSuperAdmin ? 'Partner Console' : 'Staff CPA Console') : 'Secure Client Vault'}
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0 hidden sm:inline" />
              <span className="font-semibold text-[#0B1320] truncate">{getPageLabel()}</span>
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 bg-[#F8FAFC] text-[11px] font-medium text-slate-600">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0D7A63]" />
              Role-Controlled Access
            </span>

            <button
              type="button"
              onClick={openChatbot}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-[#112238] hover:bg-[#1B3352] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#C59B4E]" />
              <span className="hidden sm:inline">Ask AI Assistant</span>
              <span className="sm:hidden">AI</span>
            </button>

            <Link
              to="/profile"
              title="View & Edit Profile"
              className="inline-flex items-center gap-2 h-8 pl-1.5 pr-2.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0B1320] transition-colors"
            >
              <span className="w-5 h-5 rounded bg-[#0D7A63] text-white font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                {initials}
              </span>
              <span className="hidden sm:inline max-w-[110px] truncate">{displayName}</span>
            </Link>
          </div>
        </header>

        {/* Active Workspace Panel */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1380px] w-full mx-auto">
          <div className="page-enter" key={pathname}>
            <Outlet />
          </div>
        </main>

        {/* Subtle Institutional Footer */}
        <footer className="px-4 sm:px-6 lg:px-8 py-4 border-t border-slate-200/80 text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2 bg-white/60">
          <span>
            ABC CPA &amp; Advisory &middot; Client Management Portal &amp; AI Accounting Workflows
          </span>
          <span>AICPA Member Firm &middot; Software Subscriptions &amp; CFO Advisory</span>
        </footer>
      </div>
    </div>
  );
}
