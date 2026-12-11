import { useNavigate } from 'react-router-dom';
import { OFFICE_INFO } from '../data/siteData';
import { BrandLogo } from './BrandLogo';

export default function Footer() {
  const navigate = useNavigate();

  return (
    <footer className="bg-[#162A45] text-slate-200 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-white/10">
          <div className="md:col-span-5 space-y-4">
            <BrandLogo variant="dark" size="lg" />
            <p className="text-sm text-slate-400 leading-relaxed max-w-md">
              Modern CPA advisory, AI accounting automation, structured client document collection, flexible software subscriptions, and Fractional CFO services.
            </p>
            <p className="text-xs text-slate-400 tracking-wide uppercase pt-1">
              AICPA Member Firm &middot; AI Workflows &middot; Access-Controlled Vault
            </p>
          </div>

          <div className="md:col-span-2 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#C59B4E]">
              Navigation
            </p>
            <ul className="space-y-2.5 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Home
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('/services')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Advisory Services
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('/about-us')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Our Heritage
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('/contact')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Talk to an Expert
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#C59B4E]">
              Client Workspace
            </p>
            <ul className="space-y-2.5 text-sm">
              <li>
                <button
                  type="button"
                  data-testid="footer-workspace-dashboard"
                  onClick={() => navigate('/dashboard')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Executive Dashboard
                </button>
              </li>
              <li>
                <button
                  type="button"
                  data-testid="footer-workspace-ledger"
                  onClick={() => navigate('/upload-business')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  AI Bank-to-P&amp;L
                </button>
              </li>
              <li>
                <button
                  type="button"
                  data-testid="footer-workspace-filings"
                  onClick={() => navigate('/upload-personal')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Personal Tax Vault
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Client Sign In
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#C59B4E]">
              Advisory Practice
            </p>
            <div className="space-y-3 text-sm text-slate-400">
              <div>
                <p className="text-white font-medium">Partner &amp; Staff CPA Desk</p>
                <p>{OFFICE_INFO.primaryLocation}</p>
              </div>
              <div>
                <p className="text-white font-medium">Client Management Portal</p>
                <p>{OFFICE_INFO.platformHours}</p>
              </div>
              <p className="text-xs text-slate-400 pt-1">{OFFICE_INFO.hours}</p>
            </div>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <p>&copy; {new Date().getFullYear()} ABC CPA &amp; Advisory. All rights reserved.</p>
          <p>Access-Controlled Client Portal &middot; CPA Reviewed</p>
        </div>
      </div>
    </footer>
  );
}
