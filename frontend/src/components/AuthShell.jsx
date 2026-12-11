import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export function AuthShell({
  backTo = '/',
  backLabel = 'Back to ABC CPA & Advisory',
  sideDescription = 'Manage client document collection, run AI accounting automation on bank statements, track monthly close workflows, and collaborate on CFO & tax filings.',
  children,
}) {
  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#F8F9FA]">
      <div className="hidden lg:flex lg:col-span-5 executive-dark-surface text-white p-12 flex-col justify-between border-r border-white/10">
        <div>
          <Link to="/" className="inline-block focus:outline-none">
            <BrandLogo variant="dark" size="lg" />
          </Link>

          <div className="mt-16 max-w-md">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C59B4E] mb-3">
              Encrypted Practice &amp; Client Portal
            </p>
            <h2 className="font-serif text-4xl font-semibold leading-[1.12] text-white">
              One unified platform for Partners, Staff CPAs, and Clients.
            </h2>
            <p className="mt-4 text-sm text-slate-300 leading-relaxed">
              {sideDescription}
            </p>

            <ul className="mt-8 space-y-3.5 text-sm text-slate-200">
              <li className="flex items-center gap-3">
                <CheckCircle2 className="w-4 h-4 text-[#0D7A63] shrink-0" />
                <span>Partner &amp; Super Admin Console: Practice KPIs &amp; Dossier Oversight</span>
              </li>
              <li className="flex items-center gap-3">
                <CheckCircle2 className="w-4 h-4 text-[#0D7A63] shrink-0" />
                <span>Staff CPA Desk: Document Approvals &amp; Organizer Dispatches</span>
              </li>
              <li className="flex items-center gap-3">
                <CheckCircle2 className="w-4 h-4 text-[#0D7A63] shrink-0" />
                <span>Client Portal: Document Collection, AI Statements &amp; CFO Tracking</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#C59B4E]" />
            AICPA Member Firm
          </span>
          <span>AI Workflows · Client Management Portal</span>
        </div>
      </div>

      <div className="lg:col-span-7 flex flex-col justify-center px-6 sm:px-12 py-12">
        <div className="w-full max-w-md mx-auto">
          <Link
            to={backTo}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#0B1320] mb-8"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {backLabel}
          </Link>

          <div className="lg:hidden mb-6">
            <BrandLogo variant="light" />
          </div>

          {children}

          <div className="mt-6 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
            <Lock className="w-3.5 h-3.5 text-slate-400" />
            <span>Protected by role-based access controls &amp; signed tokens</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AuthShell;
