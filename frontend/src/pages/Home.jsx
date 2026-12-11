import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Clock,
  Quote,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  ADVISORY_PRACTICE_TABS,
  CLIENT_TESTIMONIALS,
  CORE_PHILOSOPHY_PILLARS,
  FAQ_ITEMS,
  HERITAGE_METRICS,
  HERO_SPOTLIGHT_SLIDES,
  ONBOARDING_STEPS,
  SITE_IMAGES,
} from '../data/siteData';
import { ConsultationFormCard } from '../components/ConsultationFormCard';
import { TaxDiagnosticTool } from '../components/TaxDiagnosticTool';
import { TrustPartnerBar } from '../components/TrustPartnerBar';
import { CapabilityBentoGrid } from '../components/CapabilityBentoGrid';
import { PlatformPreviewMockup } from '../components/PlatformPreviewMockup';

const HERO_AUTO_ADVANCE_MS = 6500;

export default function Home() {
  const navigate = useNavigate();
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [activePracticeId, setActivePracticeId] = useState(ADVISORY_PRACTICE_TABS[0].id);
  const [openFaqId, setOpenFaqId] = useState(FAQ_ITEMS[0].id);
  const [prefilledConsultMsg, setPrefilledConsultMsg] = useState('');

  useEffect(() => {
    if (heroPaused) return undefined;
    const timer = window.setInterval(() => {
      setActiveSlideIdx((prev) => (prev + 1) % HERO_SPOTLIGHT_SLIDES.length);
    }, HERO_AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [heroPaused, activeSlideIdx]);

  const activeSlide = HERO_SPOTLIGHT_SLIDES[activeSlideIdx];
  const activePractice =
    ADVISORY_PRACTICE_TABS.find((t) => t.id === activePracticeId) ?? ADVISORY_PRACTICE_TABS[0];

  const handleLockInStrategy = (summary) => {
    setPrefilledConsultMsg(summary);
    const el = document.getElementById('talk-to-an-expert');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div>
      {/* 1. Full-Bleed Architectural Editorial Hero with Auto-Advancing 4-Tab Spotlight Rail */}
      <section
        className="relative bg-[#112238] text-white overflow-hidden"
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
      >
        <div className="absolute inset-0">
          <img
            src={SITE_IMAGES.heroArchitectural}
            alt="Modern financial district architecture at twilight"
            className="w-full h-full object-cover object-center opacity-85"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#112238]/84 via-[#112238]/58 to-[#112238]/24"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#112238]/80 via-[#112238]/15 to-transparent"
          />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 sm:pt-20 lg:pt-24 pb-10">
          <div
            key={activeSlide.id}
            className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-end pb-14 lg:pb-16 animate-panel-enter"
          >
            <div className="lg:col-span-8">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C59B4E] mb-4">
                {activeSlide.index} &middot; {activeSlide.category}
              </p>
              <h1
                data-testid="hero-headline"
                className="font-serif text-4xl sm:text-5xl lg:text-[56px] font-semibold tracking-tight leading-[1.08] text-white max-w-3xl"
              >
                {activeSlide.headline}
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
                {activeSlide.subheadline}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => navigate(activeSlide.ctaRoute)}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#0D7A63] hover:bg-[#09614E] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {activeSlide.ctaLabel}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-white/10 hover:bg-white/16 border border-white/20 text-white text-sm font-semibold transition-colors cursor-pointer backdrop-blur-sm"
                >
                  Open Client Portal
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-4 lg:border-l lg:border-white/15 lg:pl-8 pt-6 lg:pt-0 border-t lg:border-t-0 border-white/15">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                Verified Client Benchmark
              </p>
              <p
                data-testid="hero-metric-value"
                className="mt-2 font-mono tabular-nums text-4xl sm:text-5xl font-bold text-white"
              >
                {activeSlide.metricValue}
              </p>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                {activeSlide.metricLabel}
              </p>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Practice Highlights"
            className="grid grid-cols-2 lg:grid-cols-4 border-t border-white/15"
          >
            {HERO_SPOTLIGHT_SLIDES.map((slide, idx) => {
              const isActive = idx === activeSlideIdx;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveSlideIdx(idx)}
                  className={`group relative text-left py-4 pr-4 transition-colors cursor-pointer ${
                    idx > 0 ? 'lg:pl-5' : ''
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="absolute top-0 left-0 right-4 h-[2px] bg-white/10 overflow-hidden"
                  >
                    {isActive && (
                      <span
                        key={`${slide.id}-${heroPaused ? 'paused' : 'run'}`}
                        className={`block h-full bg-[#C59B4E] ${
                          heroPaused ? 'w-full' : 'animate-hero-progress'
                        }`}
                      />
                    )}
                  </span>
                  <span className="block font-mono text-xs text-[#C59B4E] mb-1">
                    {slide.index}
                  </span>
                  <span
                    className={`block text-sm font-semibold transition-colors ${
                      isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-200'
                    }`}
                  >
                    {slide.category}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. Visual Monochrome Trust & Ecosystem Partner Emblem Bar */}
      <TrustPartnerBar />

      {/* 3. Asymmetric SaaS Capability Bento Grid */}
      <CapabilityBentoGrid onNavigate={navigate} />

      {/* 4. Interactive Advisory Practice Matrix with Live Product Showcase */}
      <section className="py-20 lg:py-24 bg-white border-t border-slate-200/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#0D7A63] mb-3">
                Integrated Practice Areas
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#0B1320]">
                AI automation, structured document collection, and CFO leadership.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/services')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#0B1320] hover:text-[#0D7A63] transition-colors cursor-pointer shrink-0"
            >
              View all 4 practice areas
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div
            role="tablist"
            aria-label="Advisory Practices"
            className="w-full grid grid-cols-2 lg:grid-cols-4 gap-1.5 p-1.5 rounded-xl bg-[#F1F5F9] border border-slate-200 mb-8"
          >
            {ADVISORY_PRACTICE_TABS.map((tab) => {
              const isSelected = tab.id === activePractice.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActivePracticeId(tab.id)}
                  className={`w-full px-4 py-2.5 rounded-lg text-sm font-semibold text-center transition-all cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-white text-[#0B1320] shadow-xs border border-slate-200/80'
                      : 'text-slate-600 hover:text-[#0B1320] hover:bg-white/50 border border-transparent'
                  }`}
                >
                  {tab.tabLabel}
                </button>
              );
            })}
          </div>

          <div
            key={activePractice.id}
            className="grid grid-cols-1 lg:grid-cols-12 items-stretch rounded-2xl border border-slate-200/90 bg-[#F6F8FA] overflow-hidden shadow-xs animate-panel-enter"
          >
            <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#0D7A63]">
                  {activePractice.kicker}
                </p>
                <h3 className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-[#0B1320]">
                  {activePractice.title}
                </h3>
                <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
                  {activePractice.description}
                </p>

                <ul className="mt-6 space-y-3">
                  {activePractice.deliverables.map((item) => (
                    <li key={item} className="flex items-start gap-3 text-sm text-slate-700">
                      <Check className="w-4 h-4 text-[#0D7A63] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 pt-6 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-[#C59B4E]" />
                    SLA: <strong className="text-[#0B1320]">{activePractice.sla}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4 text-[#0D7A63]" />
                    <strong className="text-[#0B1320]">{activePractice.metric}</strong>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      activePractice.id === 'ai-automation'
                        ? '/upload-business'
                        : activePractice.id === 'client-portal'
                          ? '/upload-personal'
                          : '/contact',
                    )
                  }
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0D7A63] hover:text-[#09614E] cursor-pointer"
                >
                  {activePractice.id === 'ai-automation'
                    ? 'Open AI Accounting Vault'
                    : activePractice.id === 'client-portal'
                      ? 'Open Client Document Portal'
                      : 'Discuss this practice'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 border-t lg:border-t-0 lg:border-l border-slate-200/90">
              <PlatformPreviewMockup
                activePracticeId={activePractice.id}
                onOpenPortal={() =>
                  navigate(
                    activePractice.id === 'ai-automation'
                      ? '/upload-business'
                      : activePractice.id === 'client-portal'
                        ? '/upload-personal'
                        : '/dashboard',
                  )
                }
              />
            </div>
          </div>
        </div>
      </section>

      {/* 5. Editorial Philosophy & Dual-Shore Heritage */}
      <section className="py-20 lg:py-24 bg-[#F6F8FA] border-t border-slate-200/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
            <div className="lg:col-span-6 space-y-8">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#0D7A63] mb-3">
                  Advisory Philosophy &middot; Since 1998
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#0B1320] leading-[1.15]">
                  “Your accountant should know about your deal before your attorney does.”
                </h2>
                <p className="mt-4 text-base text-slate-600 leading-relaxed">
                  We combine 27+ years of accounting and tax rigor with automated AI statement parsing, guided client document collection, and flexible software subscriptions.
                </p>
              </div>

              <div className="divide-y divide-slate-200 border-y border-slate-200">
                {CORE_PHILOSOPHY_PILLARS.map((pillar) => (
                  <div key={pillar.number} className="py-5 grid grid-cols-12 gap-4 items-start">
                    <span className="col-span-2 font-mono text-sm font-semibold text-[#C59B4E] pt-0.5">
                      {pillar.number}.
                    </span>
                    <div className="col-span-10">
                      <h3 className="font-sans text-base font-semibold text-[#0B1320]">
                        {pillar.title}
                      </h3>
                      <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                        {pillar.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => navigate('/about-us')}
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#0D7A63] hover:text-[#09614E] cursor-pointer"
              >
                Explore our firm &amp; methodology
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="lg:col-span-6 space-y-6">
              <div className="rounded-2xl overflow-hidden border border-slate-200/90 bg-white shadow-xs">
                <img
                  src={SITE_IMAGES.heritageTeam}
                  alt="ABC CPA & Advisory partner team reviewing financial strategy"
                  className="w-full aspect-[4/3] object-cover"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {HERITAGE_METRICS.map((metric) => (
                  <div
                    key={metric.label}
                    className="rounded-2xl bg-white border border-slate-200/90 p-4 saas-card-hover"
                  >
                    <p className="font-mono tabular-nums text-2xl font-bold text-[#0B1320]">
                      {metric.value}
                    </p>
                    <p className="mt-1 text-xs text-slate-600 leading-snug">{metric.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Interactive Tax Mitigation Diagnostic */}
      <TaxDiagnosticTool onLockInStrategy={handleLockInStrategy} />

      {/* 7. Quantified Client Outcomes */}
      <section className="py-20 lg:py-24 bg-[#F6F8FA] border-t border-slate-200/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#0D7A63] mb-3">
              Client Outcomes
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#0B1320]">
              Trusted by founders, medical practices, and scaling finance teams.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {CLIENT_TESTIMONIALS.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl bg-white border border-slate-200/90 p-6 sm:p-7 flex flex-col justify-between saas-card-hover"
              >
                <div>
                  <div className="pb-5 mb-5 border-b border-slate-200">
                    <p className="font-mono tabular-nums text-3xl font-bold text-[#0D7A63]">
                      {item.outcomeMetric}
                    </p>
                    <p className="mt-1 text-xs font-medium uppercase tracking-wider text-slate-500">
                      {item.outcomeContext}
                    </p>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">“{item.quote}”</p>
                </div>

                <div className="mt-6 pt-5 border-t border-slate-100 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#112238] text-white font-mono text-xs font-semibold flex items-center justify-center shrink-0">
                    {item.initials}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0B1320] truncate">{item.name}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {item.role} &middot; {item.companyTag}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Clean Hairline FAQ Accordion */}
      <section className="py-20 lg:py-24 bg-white border-t border-slate-200/90">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-10">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#0D7A63] mb-3">
              Advisory FAQ
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#0B1320]">
              Common questions on AI automation, document collection, subscriptions &amp; CFO support.
            </h2>
          </div>

          <div className="divide-y divide-slate-200 border-y border-slate-200">
            {FAQ_ITEMS.map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <div key={faq.id} className="py-5">
                  <button
                    type="button"
                    onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                    aria-expanded={isOpen}
                    className="w-full flex items-center justify-between gap-4 text-left cursor-pointer group"
                  >
                    <span className="text-base font-semibold text-[#0B1320] group-hover:text-[#0D7A63] transition-colors">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-slate-500 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#0D7A63]' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-3 text-sm text-slate-600 leading-relaxed pr-8 animate-panel-enter">
                      {faq.answer}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 9. Equal-Height 2-Column Conversion Band */}
      <section
        id="talk-to-an-expert"
        className="scroll-mt-16 py-20 lg:py-24 bg-[#F6F8FA] border-t border-slate-200/90"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div
              data-testid="home-contact-left-panel"
              className="lg:col-span-5 executive-dark-surface text-white rounded-2xl p-7 sm:p-8 flex flex-col justify-between gap-6 border border-[#1E3656]"
            >
              <div className="space-y-6">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C59B4E] mb-2.5">
                    Talk to an Expert
                  </p>
                  <h2 className="font-serif text-3xl sm:text-[34px] font-semibold tracking-tight leading-[1.12] text-white">
                    Four steps to institutional tax clarity.
                  </h2>
                  <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                    No sales script or junior handoffs. Meet directly with a licensed CPA partner to diagnose savings and build your calendar.
                  </p>
                </div>

                <ol className="space-y-3.5 pt-4 border-t border-white/10">
                  {ONBOARDING_STEPS.map((item) => (
                    <li key={item.step} className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-white/10 border border-[#C59B4E]/40 text-[#C59B4E] font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                        {item.step}
                      </span>
                      <div>
                        <h3 className="font-sans text-[13px] font-semibold text-white">
                          {item.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-300 leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="space-y-4">
                <div className="rounded-xl bg-white/6 border border-white/10 p-4">
                  <Quote className="w-4 h-4 text-[#C59B4E] mb-2" />
                  <p className="text-xs text-slate-200 leading-relaxed">
                    “Switching to ABC CPA saved us $42,000 in Year 1 and streamlined our entire monthly close, document collection, and CFO reporting.”
                  </p>
                  <p className="mt-2 text-[11px] text-slate-400">
                    Vikram Rao &middot; CEO, CloudMatrix Inc.
                  </p>
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center gap-2 text-xs text-emerald-300">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>AICPA Member Firm &middot; Confidential Client Intake</span>
                </div>
              </div>
            </div>

            <div data-testid="home-contact-right-panel" className="lg:col-span-7 flex">
              <ConsultationFormCard
                prefilledMessage={prefilledConsultMsg}
                submitLabel="Schedule Partner Consultation"
                stretchHeight
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
