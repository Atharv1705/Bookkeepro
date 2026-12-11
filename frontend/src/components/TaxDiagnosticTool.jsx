import { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react';
import { ENTITY_OPTIONS, REVENUE_TIER_OPTIONS } from '../data/siteData';
import { calculateTaxMitigation } from '../utils/taxCalculator';

export function TaxDiagnosticTool({ onLockInStrategy }) {
  const [entity, setEntity] = useState('scorp');
  const [revenueTier, setRevenueTier] = useState('750k-2m');
  const [includeCfoAutomation, setIncludeCfoAutomation] = useState(true);

  const result = useMemo(
    () => calculateTaxMitigation({ entity, revenueTier, includeCfoAutomation }),
    [entity, revenueTier, includeCfoAutomation],
  );

  const entityLabel =
    ENTITY_OPTIONS.find((item) => item.key === entity)?.label ?? 'S-Corporation';
  const revenueLabel =
    REVENUE_TIER_OPTIONS.find((item) => item.key === revenueTier)?.label ?? '$750k – $2.0M';

  const handleLockIn = () => {
    const summary = `Workflow & Tax Diagnostic: ${result.formattedSavings}/yr estimated impact for ${entityLabel} (${revenueLabel}${includeCfoAutomation ? ', AI Automation + Fractional CFO Bundle' : ''}). Recommended Plan: ${result.strategyFocus}.`;
    onLockInStrategy?.(summary);
  };

  return (
    <section
      id="tax-diagnostic"
      className="py-20 lg:py-24 bg-[#162A45] text-white border-y border-white/10"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C59B4E] mb-3">
            Interactive Savings &amp; Workflow Estimator
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-white">
            Model your annual tax &amp; accounting workflow savings in 15 seconds.
          </h2>
          <p className="mt-3 text-base text-slate-200 leading-relaxed">
            Calibrate your entity structure, revenue scale, and AI automation + CFO tier to benchmark tax efficiency and back-office time savings.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 rounded-xl bg-[#1E3656] border border-white/12 p-6 sm:p-8 space-y-8">
            <div>
              <div className="flex items-center justify-between mb-3">
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  01 / Current Entity Structure
                </label>
                <span className="text-xs font-mono text-[#C59B4E]">{entityLabel}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {ENTITY_OPTIONS.map((option) => {
                  const selected = entity === option.key;
                  return (
                    <button
                      key={option.key}
                      type="button"
                      onClick={() => setEntity(option.key)}
                      aria-pressed={selected}
                      className={`px-3 py-3 rounded-lg text-sm font-medium border text-left transition-all cursor-pointer ${
                        selected
                          ? 'bg-[#0D7A63] border-[#14A083] text-white'
                          : 'bg-[#162A45]/75 border-white/15 text-slate-200 hover:border-white/30 hover:text-white'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-3">
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  02 / Annual Gross Revenue Tier
                </label>
                <span className="text-xs font-mono text-[#C59B4E]">{revenueLabel}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {REVENUE_TIER_OPTIONS.map((tier) => {
                  const selected = revenueTier === tier.key;
                  return (
                    <button
                      key={tier.key}
                      type="button"
                      onClick={() => setRevenueTier(tier.key)}
                      aria-pressed={selected}
                      className={`px-3 py-3 rounded-lg text-sm font-mono border text-left transition-all cursor-pointer ${
                        selected
                          ? 'bg-[#0D7A63] border-[#14A083] text-white'
                          : 'bg-[#162A45]/75 border-white/15 text-slate-200 hover:border-white/30 hover:text-white'
                      }`}
                    >
                      {tier.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 border-t border-white/10">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Sparkles className="w-5 h-5 text-[#C59B4E] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-white">
                      Include AI Bookkeeping &amp; Fractional CFO Subscription
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Automate bank statement categorization, client document collection, and monthly cash-runway forecasting.
                    </p>
                  </div>
                </div>
                <div className="inline-flex rounded-lg bg-[#162A45] p-1 border border-white/15 shrink-0 self-start sm:self-center">
                  <button
                    type="button"
                    onClick={() => setIncludeCfoAutomation(true)}
                    aria-pressed={includeCfoAutomation}
                    className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      includeCfoAutomation ? 'bg-[#0D7A63] text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setIncludeCfoAutomation(false)}
                    aria-pressed={!includeCfoAutomation}
                    className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      !includeCfoAutomation ? 'bg-[#0D7A63] text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    No
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-xl bg-white text-[#0B1320] p-6 sm:p-8 flex flex-col justify-between border border-slate-200">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#0D7A63]">
                Estimated Annual Impact
              </p>
              <div className="mt-3 flex items-baseline gap-2">
                <span
                  data-testid="diagnostic-savings-value"
                  className="font-mono tabular-nums text-4xl sm:text-5xl font-bold tracking-tight text-[#0B1320]"
                >
                  {result.formattedSavings}
                </span>
                <span className="text-sm font-medium text-slate-500">/ year</span>
              </div>

              <div className="mt-6 pt-6 border-t border-slate-200 space-y-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Recommended Plan &amp; Focus
                  </p>
                  <p className="mt-1 text-base font-semibold text-[#0B1320] leading-snug">
                    {result.strategyFocus}
                  </p>
                </div>

                <div className="flex items-center gap-2.5 text-sm text-slate-700">
                  <ShieldCheck className="w-4 h-4 text-[#0D7A63] shrink-0" />
                  <span>{result.complianceBadge}</span>
                </div>

                <div className="flex items-center gap-2.5 text-sm text-slate-700">
                  <CheckCircle2 className="w-4 h-4 text-[#0D7A63] shrink-0" />
                  <span>Includes Client Management Portal + Licensed CPA Review</span>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-200 space-y-3">
              <button
                type="button"
                onClick={handleLockIn}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg bg-[#0D7A63] hover:bg-[#09614E] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Lock In This Plan With a Partner
                <ArrowRight className="w-4 h-4" />
              </button>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Illustrative benchmark based on historical client engagements. Formal strategy and subscription tier confirmed after diagnostic call.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default TaxDiagnosticTool;
