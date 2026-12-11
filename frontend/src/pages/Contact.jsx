import { Clock, Mail, MapPin, Quote, ShieldCheck } from 'lucide-react';
import { OFFICE_INFO, ONBOARDING_STEPS } from '../data/siteData';
import { ConsultationFormCard } from '../components/ConsultationFormCard';

export default function Contact() {
  return (
    <section className="py-10 lg:py-16 bg-[#F6F8FA]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div
            data-testid="contact-left-panel"
            className="lg:col-span-5 h-full rounded-2xl executive-dark-surface text-white p-7 sm:p-8 flex flex-col justify-between gap-6 border border-white/10"
          >
            <div className="space-y-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C59B4E] mb-2.5">
                  Talk to an Expert
                </p>
                <h1 className="font-serif text-3xl sm:text-[34px] font-semibold tracking-tight leading-[1.12]">
                  Partner-level CPA advisory, starting on Day One.
                </h1>
                <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
                  Whether you need AI accounting automation, structured document collection, software subscription plans, or Fractional CFO guidance, we pair you directly with a senior CPA.
                </p>
              </div>

              <ol className="space-y-3.5 pt-4 border-t border-white/10">
                {ONBOARDING_STEPS.map((item) => (
                  <li key={item.step} className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-white/10 border border-[#C59B4E]/50 text-[#C59B4E] font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {item.step}
                    </span>
                    <div>
                      <h2 className="font-sans text-[13px] font-semibold text-white">
                        {item.title}
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-300 leading-snug">
                        {item.description}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>

              <div className="rounded-xl bg-white/[0.06] border border-white/10 p-4">
                <div className="flex items-start gap-2.5">
                  <Quote className="w-4 h-4 text-[#C59B4E] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs text-slate-200 leading-relaxed">
                      “Their AI ingestion cleared 18 months of accounting backlog in three days and our 1120-S filed weeks ahead of schedule.”
                    </p>
                    <p className="mt-2 text-[11px] text-slate-400">
                      Sarah Jenkins &middot; Managing Partner, Northbridge Medical Group
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-white/10 text-xs text-slate-300">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex items-start gap-2">
                  <MapPin className="w-3.5 h-3.5 text-[#C59B4E] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="font-semibold text-white">Advisory Desk</p>
                    <p className="text-[11px] text-slate-300 leading-snug">
                      {OFFICE_INFO.primaryLocation}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#C59B4E] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="font-semibold text-white">Client Portal Access</p>
                    <p className="text-[11px] text-slate-300 leading-snug">
                      {OFFICE_INFO.platformHours}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-[11px]">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#C59B4E] shrink-0" />
                  {OFFICE_INFO.email}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#C59B4E] shrink-0" />
                  {OFFICE_INFO.hours}
                </span>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-emerald-300">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>AICPA Member Firm &middot; Confidential Client Intake</span>
              </div>
            </div>
          </div>

          <div data-testid="contact-right-panel" className="lg:col-span-7 flex">
            <ConsultationFormCard
              title="Tell us about your organization"
              subtitle="Complete this 60-second intake to receive a customized tax diagnostic and fee proposal."
              requireMessage
              stretchHeight
              submitLabel="Request Partner Consultation"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
