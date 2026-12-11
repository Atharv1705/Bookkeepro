import {
  ArrowRight,
  Clock,
  FileCheck2,
  FolderKanban,
  Lock,
  Sparkles,
} from 'lucide-react';

export function CapabilityBentoGrid({ onNavigate }) {
  return (
    <section
      aria-label="Modern Accounting Architecture"
      className="py-20 lg:py-24 bg-[#F6F8FA] border-t border-slate-200/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#0D7A63] mb-3">
              Platform Architecture
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#0B1320] leading-[1.15]">
              Engineered for automated workflows. Backed by licensed CPA partners.
            </h2>
          </div>
          <p className="text-sm text-slate-600 max-w-md leading-relaxed">
            Every engagement runs on one Client Management Portal uniting AI accounting automation, structured document collection, software subscriptions, and CFO advisory.
          </p>
        </div>

        {/* Asymmetric 12-Column Bento Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Card 1 (Span 7): End-to-End Accounting Workflows & CFO Pipeline */}
          <div className="lg:col-span-7 executive-dark-surface text-white rounded-2xl p-7 sm:p-8 border border-[#1E3656] flex flex-col justify-between gap-8 saas-card-hover">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#C59B4E]">
                  Standardized Accounting Workflows
                </p>
                <h3 className="mt-2 font-serif text-2xl sm:text-[26px] font-semibold leading-tight text-white">
                  From automated document collection to CFO-ready close in one workflow.
                </h3>
                <p className="mt-3 text-sm text-slate-300 leading-relaxed max-w-xl">
                  Clients upload W-2s, 1099s, and bank statements once. AI extracts transaction data automatically, Staff CPAs verify deductions, and Partners sign off before client approval.
                </p>
              </div>
              <FolderKanban className="w-6 h-6 text-[#C59B4E] shrink-0 hidden sm:block" />
            </div>

            <div className="rounded-xl bg-white/6 border border-white/10 p-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                    Stage 01 · Intake
                  </p>
                  <p className="mt-1 text-sm font-semibold text-white">
                    Document Collection
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Templates · Drag &amp; Drop
                  </p>
                </div>

                <div className="flex flex-col items-center justify-center py-1">
                  <svg
                    viewBox="0 0 180 42"
                    fill="none"
                    className="w-full max-w-[180px] h-10"
                    aria-hidden="true"
                  >
                    <path
                      d="M12 30 Q90 -4 168 30"
                      stroke="url(#workflowGrad)"
                      strokeWidth="2"
                      strokeDasharray="4 4"
                    />
                    <circle cx="12" cy="30" r="4" fill="#1BC59E" />
                    <circle cx="90" cy="13" r="3" fill="#DFBA70" />
                    <circle cx="168" cy="30" r="4" fill="#DFBA70" />
                    <defs>
                      <linearGradient id="workflowGrad" x1="12" y1="30" x2="168" y2="30" gradientUnits="userSpaceOnUse">
                        <stop stopColor="#1BC59E" />
                        <stop offset="1" stopColor="#DFBA70" />
                      </linearGradient>
                    </defs>
                  </svg>
                  <span className="font-mono text-[11px] text-slate-300">
                    AI OCR · CPA QA · Sign-Off
                  </span>
                </div>

                <div className="sm:text-right">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#DFB96B]">
                    Stage 02 · Advisory
                  </p>
                  <p className="mt-1 text-sm font-semibold text-white">
                    CFO &amp; Tax Filings
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    P&amp;L · Forecasts · Returns
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Card 2 (Span 5): Access-Controlled Client Management Portal */}
          <div className="lg:col-span-5 bg-white rounded-2xl p-7 sm:p-8 border border-slate-200/90 flex flex-col justify-between gap-6 saas-card-hover">
            <div>
              <div className="w-10 h-10 rounded-xl bg-[#0D7A63]/10 text-[#0D7A63] flex items-center justify-center mb-5">
                <Lock className="w-5 h-5" />
              </div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#0D7A63]">
                Client Management Portal
              </p>
              <h3 className="mt-2 font-serif text-2xl font-semibold text-[#0B1320] leading-tight">
                Access-controlled document vault with role-based permissions.
              </h3>
              <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                Replace scattered PDFs and insecure email threads with a role-scoped workspace shared cleanly between founders, Staff CPAs, and reviewing Partners.
              </p>
            </div>

            <div className="divide-y divide-slate-100 border-t border-slate-200 pt-2 text-xs">
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Document Access</span>
                <span className="font-mono font-semibold text-[#0B1320]">
                  Role-Scoped · Signed URLs
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Audit Trail Retention</span>
                <span className="font-mono font-semibold text-[#0B1320]">
                  Full Review History
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Client Sign-Off</span>
                <span className="font-mono font-semibold text-[#0D7A63]">
                  Timestamped E-Approval
                </span>
              </div>
            </div>
          </div>

          {/* Card 3 (Span 5): AI Ingestion + CPA Sign-Off Speed */}
          <div className="lg:col-span-5 bg-white rounded-2xl p-7 sm:p-8 border border-slate-200/90 flex flex-col justify-between gap-6 saas-card-hover">
            <div>
              <div className="w-10 h-10 rounded-xl bg-[#112238] text-[#C59B4E] flex items-center justify-center mb-5">
                <Sparkles className="w-5 h-5" />
              </div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#0D7A63]">
                AI Accounting Automation
              </p>
              <h3 className="mt-2 font-serif text-2xl font-semibold text-[#0B1320] leading-tight">
                From raw bank PDF to verified P&amp;L in under a minute.
              </h3>
              <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                Automated transaction parsing categorizes checking, merchant, and corporate card feeds directly into clean charts of accounts before CPA review.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-4 border-t border-slate-100">
              <div>
                <p className="font-mono tabular-nums text-2xl font-bold text-[#0B1320]">
                  &lt; 60s
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Statement OCR parsing
                </p>
              </div>
              <div>
                <p className="font-mono tabular-nums text-2xl font-bold text-[#0D7A63]">
                  90%
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Faster month-end close
                </p>
              </div>
            </div>
          </div>

          {/* Card 4 (Span 7): Traditional Firm vs ABC CPA Comparison */}
          <div className="lg:col-span-7 bg-white rounded-2xl p-7 sm:p-8 border border-slate-200/90 flex flex-col justify-between gap-6 saas-card-hover">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#0D7A63]">
                  The Modern Standard
                </p>
                <h3 className="mt-1.5 font-serif text-2xl font-semibold text-[#0B1320]">
                  Built to replace slow, once-a-year tax shops.
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/dashboard')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0D7A63] hover:text-[#09614E] transition-colors cursor-pointer shrink-0"
              >
                Explore Client Portal
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="pb-3 font-medium">Workflow</th>
                    <th className="pb-3 font-medium">Traditional CPA</th>
                    <th className="pb-3 font-semibold text-[#0D7A63]">
                      ABC CPA &amp; Advisory
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  <tr>
                    <td className="py-3 font-medium text-[#0B1320]">
                      Document Collection
                    </td>
                    <td className="py-3 text-slate-500">Scattered email attachments</td>
                    <td className="py-3 font-semibold text-[#0B1320]">
                      Structured portal checklists &amp; previews
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 font-medium text-[#0B1320]">
                      Accounting Workflows
                    </td>
                    <td className="py-3 text-slate-500">3–4 weeks manual entry</td>
                    <td className="py-3 font-semibold text-[#0B1320]">
                      AI automation + CPA sign-off in days
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 font-medium text-[#0B1320]">
                      CFO &amp; Software Plans
                    </td>
                    <td className="py-3 text-slate-500">Unpredictable hourly bills</td>
                    <td className="py-3 font-semibold text-[#0B1320]">
                      Flat software subscriptions + CFO support
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-2 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#C59B4E]" />
                Predictable monthly software subscriptions
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FileCheck2 className="w-3.5 h-3.5 text-[#0D7A63]" />
                Direct senior CPA &amp; CFO partner access
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default CapabilityBentoGrid;
