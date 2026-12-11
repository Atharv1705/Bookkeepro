import { useNavigate } from 'react-router-dom';
import { ArrowRight, Layers, ShieldCheck, Sparkles } from 'lucide-react';
import {
  ABOUT_CREDENTIAL_CARDS,
  ABOUT_TIMELINE,
  HERITAGE_METRICS,
  OFFICE_INFO,
  SITE_IMAGES,
} from '../data/siteData';

export default function AboutUs() {
  const navigate = useNavigate();

  return (
    <div>
      <section className="executive-dark-surface text-white py-16 lg:py-22 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
            <div className="lg:col-span-8">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C59B4E] mb-3">
                Our Firm &middot; Established 1998
              </p>
              <h1 className="font-serif text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.1]">
                Twenty-seven years of accounting rigor, rebuilt with AI automation.
              </h1>
              <p className="mt-4 text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
                ABC CPA &amp; Advisory unites licensed CPA guidance with a structured Client Management Portal, automated statement workflows, and Fractional CFO services.
              </p>
            </div>
            <div className="lg:col-span-4 grid grid-cols-2 gap-4">
              {HERITAGE_METRICS.map((metric) => (
                <div
                  key={metric.label}
                  className="rounded-lg bg-white/6 border border-white/12 p-4"
                >
                  <p className="font-mono tabular-nums text-2xl font-bold text-white">
                    {metric.value}
                  </p>
                  <p className="mt-1 text-xs text-slate-300">{metric.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-24 bg-[#F6F8FA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6">
              <div className="rounded-2xl overflow-hidden border border-slate-200/90 bg-white shadow-xs">
                <img
                  src={SITE_IMAGES.heritageTeam}
                  alt="ABC CPA advisory and financial leadership team collaborating"
                  className="w-full aspect-[4/3] object-cover"
                />
              </div>
            </div>
            <div className="lg:col-span-6 space-y-6">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#0D7A63]">
                Our Core Belief
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0B1320] leading-[1.15]">
                Advisory should happen continuously—not once a year in April.
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Traditional CPA firms look backward through historical tax returns. By the time a founder discovers an inefficient entity election, missed deductions, or disorganized receipts, the fiscal year has already closed.
              </p>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                We re-engineered the firm around live financial visibility: AI statement ingestion, structured document collection inside our Client Management Portal, and fractional CFO cadence on a predictable subscription.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-24 bg-white border-y border-slate-200/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#0D7A63] mb-3">
              Firm Evolution
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0B1320]">
              From traditional accounting to AI-enabled workflows &amp; CFO advisory.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {ABOUT_TIMELINE.map((milestone) => (
              <div
                key={milestone.year}
                className="rounded-2xl bg-[#F6F8FA] border border-slate-200/90 p-6 flex flex-col justify-between saas-card-hover"
              >
                <div>
                  <span className="font-mono text-2xl font-bold text-[#C59B4E]">
                    {milestone.year}
                  </span>
                  <h3 className="mt-3 font-sans text-base font-semibold text-[#0B1320]">
                    {milestone.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    {milestone.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-24 bg-[#F6F8FA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
            <div className="rounded-2xl executive-dark-surface text-white p-7 sm:p-8 border border-[#1E3656] saas-card-hover">
              <div className="flex items-center gap-2.5 text-[#C59B4E] mb-4">
                <Layers className="w-5 h-5" />
                <span className="text-xs font-semibold uppercase tracking-[0.16em]">
                  Practice Operations &amp; Tax Strategy
                </span>
              </div>
              <h3 className="font-serif text-2xl font-semibold">CPA &amp; Fractional CFO Desk</h3>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                Partner-led tax planning, corporate &amp; individual filings (1040, 1120, 1120-S, 1065), standardized month-end closes, and rolling cash-flow forecasting.
              </p>
              <p className="mt-5 pt-4 border-t border-white/10 text-xs font-mono text-slate-400">
                {OFFICE_INFO.primaryLocation}
              </p>
            </div>

            <div className="rounded-2xl bg-white text-[#0B1320] p-7 sm:p-8 border border-slate-200/90 saas-card-hover">
              <div className="flex items-center gap-2.5 text-[#0D7A63] mb-4">
                <Sparkles className="w-5 h-5" />
                <span className="text-xs font-semibold uppercase tracking-[0.16em]">
                  Client Platform &amp; Automation
                </span>
              </div>
              <h3 className="font-serif text-2xl font-semibold">Portal &amp; Software Subscriptions</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Guided client document collection, AI OCR statement-to-P&amp;L extraction, real-time review tracking, and predictable monthly software plans.
              </p>
              <p className="mt-5 pt-4 border-t border-slate-200 text-xs font-mono text-slate-500">
                {OFFICE_INFO.platformHours}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {ABOUT_CREDENTIAL_CARDS.map((card) => (
              <div
                key={card.title}
                className="rounded-2xl bg-white border border-slate-200/90 p-6 saas-card-hover"
              >
                <ShieldCheck className="w-5 h-5 text-[#0D7A63] mb-3" />
                <h3 className="font-sans text-base font-semibold text-[#0B1320]">{card.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{card.description}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-6 pt-8 border-t border-slate-200">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#0B1320]">
                Ready to streamline your accounting workflows with our advisory team?
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Book a confidential 15-minute diagnostic or explore our interactive Client Portal.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate('/contact')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#0D7A63] hover:bg-[#09614E] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Talk to an Expert
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-slate-200 bg-white text-[#0B1320] hover:bg-slate-50 text-sm font-semibold transition-colors cursor-pointer"
              >
                Open Client Portal
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
