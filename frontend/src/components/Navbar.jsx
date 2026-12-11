import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, LogIn, Menu, X } from 'lucide-react';
import { PRIMARY_NAV_ITEMS } from '../data/siteData';
import { BrandLogo } from './BrandLogo';

export default function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const handleLinkClick = (route) => {
    setMobileMenuOpen(false);
    navigate(route);
  };

  const isNavActive = (href) => {
    if (href === '/') return pathname === '/' || pathname === '/home';
    if (href === '/about-us') return pathname === '/about-us' || pathname === '/about';
    return pathname === href;
  };

  return (
    <header className="sticky top-0 z-40 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/90">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
        <button
          type="button"
          onClick={() => handleLinkClick('/')}
          className="inline-flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A63] rounded-md cursor-pointer"
          aria-label="ABC CPA & Advisory Home"
        >
          <BrandLogo variant="light" />
        </button>

        <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-7">
          {PRIMARY_NAV_ITEMS.map((item) => {
            const isActive = isNavActive(item.href);
            return (
              <button
                key={item.href}
                type="button"
                onClick={() => handleLinkClick(item.href)}
                className={`relative py-2 text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  isActive ? 'text-[#0B1320]' : 'text-slate-600 hover:text-[#0B1320]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[13px] h-[2px] bg-[#0D7A63]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleLinkClick('/login')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 text-[#162A45] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogIn className="w-4 h-4 text-[#0D7A63]" />
            Login to Portal
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('/contact')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#0D7A63] hover:bg-[#09614E] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            Talk to an Expert
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-md border border-slate-200 text-[#0B1320] hover:bg-slate-50 transition-colors cursor-pointer"
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileMenuOpen}
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-slate-200 shadow-lg">
          <div className="px-4 py-4 space-y-1">
            {PRIMARY_NAV_ITEMS.map((item) => {
              const isActive = isNavActive(item.href);
              return (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => handleLinkClick(item.href)}
                  className={`w-full text-left px-3 py-2.5 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-slate-100 text-[#0B1320] font-semibold'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-[#0B1320]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <div className="pt-3 mt-2 border-t border-slate-100 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => handleLinkClick('/contact')}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#0D7A63] hover:bg-[#09614E] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Talk to an Expert
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleLinkClick('/login')}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md border border-slate-200 text-[#162A45] text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4 text-[#0D7A63]" />
                Login to Portal
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
