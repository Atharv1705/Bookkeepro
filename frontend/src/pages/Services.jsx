import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Clock, TrendingUp } from 'lucide-react';
import { DETAILED_SERVICES } from '../data/siteData';

const SERVICE_FILTERS = [
  { key: 'all', label: 'All Practices' },
  { key: 'ai', label: 'AI Automation' },
  { key: 'portal', label: 'Client Portal & Docs' },
  { key: 'workflows', label: 'Accounting Workflows' },
  { key: 'cfo', label: 'CFO & Subscriptions' },
];

export default function Services() {
  const navigate = useNavigate();
  const [selectedCategory, setSelectedCategory] = useState('all');

  const filteredServices =
    selectedCategory === 'all'
      ? DETAILED_SERVICES
      : DETAILED_SERVICES.filter((s) => s.category === selectedCategory);

  return (
    <div>
      <section className="executive-dark-surface text-white py-16 lg:py-20 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C59B4E] mb-3">
              Advisory Practices &amp; Platform
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.1]">
              Precision accounting workflows built for modern businesses.
            </h1>
            <p className="mt-4 text-base sm:text-lg text-slate-300 leading-relaxed">
              Every engagement combines licensed CPA leadership with AI accounting automation, structured client document collection, flexible software subscriptions, and Fractional CFO advisory.
            </p>
          </div>
        </div>
      </section>

      <section className="py-14 lg:py-20 bg-[#F6F8FA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-8 mb-10 border-b border-slate-200">
            <div
              role="tablist"
              aria-label="Filter Advisory Practices"
              className="flex flex-wrap gap-2"
            >
              {SERVICE_FILTERS.map((filter) => {
                const active = selectedCategory === filter.key;
                return (
                  <button
                    key={filter.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedCategory(filter.key)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#112238] border-[#112238] text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {filter.label}
                  </button>
                );
              })}
            </div>

            <span className="text-xs font-mono tabular-nums text-slate-500">
              Showing {filteredServices.length} of {DETAILED_SERVICES.length} practices
            </span>
          </div>

          <div className="space-y-8">
            {filteredServices.map((service, index) => {
              const reversed = index % 2 === 1;
              return (
                <article
                  key={service.id}
                  className="grid grid-cols-1 lg:grid-cols-12 items-stretch rounded-2xl bg-white border border-slate-200/90 overflow-hidden saas-card-hover"
                >
                  <div
                    className={`lg:col-span-5 bg-slate-100 min-h-[260px] ${
                      reversed ? 'lg:order-2' : ''
                    }`}
                  >
                    <img
                      src={service.image}
                      alt={service.title}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div
                    className={`lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between ${
                      reversed ? 'lg:order-1' : ''
                    }`}
                  >
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#0D7A63]">
                        {service.kicker}
                      </p>
                      <h2 className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-[#0B1320]">
                        {service.title}
                      </h2>
                      <p className="mt-1.5 text-sm font-medium text-slate-700">{service.tagline}</p>
                      <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                        {service.description}
                      </p>

                      <ul className="mt-6 space-y-2.5">
                        {service.capabilities.map((cap) => (
                          <li key={cap} className="flex items-start gap-2.5 text-sm text-slate-700">
                            <Check className="w-4 h-4 text-[#0D7A63] shrink-0 mt-0.5" />
                            <span>{cap}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-8 pt-6 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
                      <div className="flex flex-wrap items-center gap-6 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="w-4 h-4 text-[#C59B4E]" />
                          <strong className="text-[#0B1320]">{service.sla}</strong>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <TrendingUp className="w-4 h-4 text-[#0D7A63]" />
                          <strong className="text-[#0B1320]">{service.metric}</strong>
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        {service.category === 'ai' && (
                          <button
                            type="button"
                            onClick={() => navigate('/upload-business')}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-[#0B1320] hover:bg-slate-50 transition-colors cursor-pointer"
                          >
                            Open AI Ledger
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => navigate('/contact')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0D7A63] hover:bg-[#09614E] text-white text-xs font-semibold transition-colors cursor-pointer"
                        >
                          Request Scope
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="py-16 bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B1320]">
              Need a unified software subscription &amp; CFO retainer?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              We build fixed-fee monthly plans uniting the Client Management Portal, AI bookkeeping automation, tax preparation, and CFO reporting.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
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
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-slate-200 text-[#0B1320] hover:bg-slate-50 text-sm font-semibold transition-colors cursor-pointer"
            >
              Explore Client Portal
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
