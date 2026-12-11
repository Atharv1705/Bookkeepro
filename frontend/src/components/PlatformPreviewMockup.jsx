import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  FolderCheck,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';

const BANK_FEEDS = {
  mercury: {
    accountLabel: 'Mercury Operating •••• 4821',
    period: 'Q1 FY 2026',
    netIncome: '+$148,620',
    reconciledPct: '99.8%',
    rows: [
      {
        vendor: 'Stripe Enterprise Payout',
        date: 'Mar 28',
        category: 'Gross Subscription Revenue',
        confidence: '99.9%',
        amount: '+$64,200',
        isCredit: true,
      },
      {
        vendor: 'Amazon Web Services',
        date: 'Mar 26',
        category: 'Cloud Infrastructure (COGS)',
        confidence: '99.7%',
        amount: '-$6,480',
      },
      {
        vendor: 'Gusto Payroll — Operations',
        date: 'Mar 24',
        category: 'Officer & Staff Wages',
        confidence: '100%',
        amount: '-$28,900',
      },
      {
        vendor: 'QuickBooks & Payroll Sync',
        date: 'Mar 21',
        category: 'Software Subscriptions',
        confidence: '99.5%',
        amount: '-$1,240',
      },
    ],
  },
  amex: {
    accountLabel: 'Amex Business Gold •••• 9014',
    period: 'Q1 FY 2026',
    netIncome: '-$19,430',
    reconciledPct: '99.6%',
    rows: [
      {
        vendor: 'Delta Air Lines — Partner Conf.',
        date: 'Mar 27',
        category: 'Business Travel (Deductible)',
        confidence: '99.5%',
        amount: '-$3,840',
      },
      {
        vendor: 'Figma & Linear Enterprise',
        date: 'Mar 25',
        category: 'Software Subscriptions',
        confidence: '99.9%',
        amount: '-$1,920',
      },
      {
        vendor: 'Apple Store — Workstations',
        date: 'Mar 20',
        category: 'Sec. 179 Equipment Asset',
        confidence: '99.2%',
        amount: '-$8,670',
      },
      {
        vendor: 'Google Cloud Ads',
        date: 'Mar 18',
        category: 'Customer Acquisition',
        confidence: '99.8%',
        amount: '-$5,000',
      },
    ],
  },
};

export function PlatformPreviewMockup({ activePracticeId, onOpenPortal }) {
  const [entityView, setEntityView] = useState('scorp');
  const [bankFeed, setBankFeed] = useState('mercury');
  const [parsedFlash, setParsedFlash] = useState(false);
  const [cfoScenario, setCfoScenario] = useState('base');

  const triggerParseFlash = () => {
    setParsedFlash(true);
    setBankFeed((prev) => (prev === 'mercury' ? 'amex' : 'mercury'));
    window.setTimeout(() => setParsedFlash(false), 600);
  };

  if (activePracticeId === 'ai-automation') {
    const feed = BANK_FEEDS[bankFeed];
    return (
      <div
        data-testid="platform-preview-ai-ledger"
        className="h-full bg-[#112238] text-white p-6 sm:p-7 flex flex-col justify-between gap-4"
      >
        <div>
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/10">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C59B4E]">
                Live AI Accounting Automation
              </p>
              <p className="mt-0.5 text-sm font-semibold text-white truncate">{feed.accountLabel}</p>
            </div>
            <button
              type="button"
              onClick={triggerParseFlash}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D7A63] hover:bg-[#09614E] text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${parsedFlash ? 'animate-spin' : ''}`} />
              Switch Feed
            </button>
          </div>

          <div className="mt-4 flex items-center justify-between text-xs pb-3 border-b border-white/10">
            <div>
              <span className="text-slate-400">Net Period Total ({feed.period})</span>
              <p className="font-mono tabular-nums text-xl font-bold text-white mt-0.5">{feed.netIncome}</p>
            </div>
            <div className="text-right">
              <span className="text-slate-400">OCR Extraction Fidelity</span>
              <p className="font-mono tabular-nums text-lg font-bold text-emerald-300 mt-0.5">{feed.reconciledPct}</p>
            </div>
          </div>

          <div className="mt-3 divide-y divide-white/8">
            {feed.rows.map((row) => (
              <div key={row.vendor} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-medium text-white truncate">{row.vendor}</p>
                  <p className="text-[11px] text-slate-400 truncate">
                    {row.date} · {row.category} · {row.confidence}
                  </p>
                </div>
                <span
                  className={`font-mono tabular-nums font-semibold shrink-0 ${
                    row.isCredit ? 'text-emerald-300' : 'text-slate-200'
                  }`}
                >
                  {row.amount}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <FileSpreadsheet className="w-4 h-4 text-[#C59B4E]" />
            P&amp;L &amp; General Ledger Ready
          </span>
          <button
            type="button"
            onClick={onOpenPortal}
            className="inline-flex items-center gap-1 font-semibold text-emerald-300 hover:text-white transition-colors cursor-pointer"
          >
            Open Business Vault
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  if (activePracticeId === 'client-portal') {
    const checklist = [
      { form: 'Individual Organizer & W-2s', detail: 'Personal Vault · Auto-classified by AI', status: 'Approved' },
      { form: '1099-NEC & Investment Slips', detail: 'Personal Vault · Reviewed by Staff CPA', status: 'Approved' },
      { form: 'Operating Bank Statements (PDF)', detail: 'Business Vault · SHA-256 Deduplicated', status: 'Reconciled' },
      { form: 'Prepared 1120-S & 1040 Package', detail: 'Client Portal · E-Approval Requested', status: 'Ready' },
    ];

    return (
      <div
        data-testid="platform-preview-client-portal"
        className="h-full bg-[#112238] text-white p-6 sm:p-7 flex flex-col justify-between gap-5"
      >
        <div>
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/10">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C59B4E]">
                Client Management Portal
              </p>
              <p className="mt-0.5 text-sm font-semibold text-white">
                Structured Document Collection &amp; Review Sync
              </p>
            </div>
            <FolderCheck className="w-5 h-5 text-[#1BC59E] shrink-0" />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-white/6 border border-white/10 p-3.5">
              <p className="text-slate-400">Client Intake</p>
              <p className="mt-0.5 font-semibold text-white">Organizer Checklists</p>
              <p className="mt-1 font-mono text-[11px] text-emerald-300">Drag &amp; Drop + Previews</p>
            </div>
            <div className="rounded-xl bg-white/6 border border-white/10 p-3.5">
              <p className="text-slate-400">CPA Workflow</p>
              <p className="mt-0.5 font-semibold text-white">Assigned Dossiers</p>
              <p className="mt-1 font-mono text-[11px] text-[#DFB96B]">Status &amp; Deadline Sync</p>
            </div>
          </div>

          <ul className="mt-4 divide-y divide-white/10 border-y border-white/10">
            {checklist.map((item) => (
              <li key={item.form} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{item.form}</p>
                  <p className="text-[11px] text-slate-400 truncate">{item.detail}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300 shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {item.status}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="pt-3 flex items-center justify-between text-xs text-slate-300">
          <span className="font-mono tabular-nums text-white">Complete audit trail · E-Sign Ready</span>
          <button
            type="button"
            onClick={onOpenPortal}
            className="inline-flex items-center gap-1 font-semibold text-emerald-300 hover:text-white transition-colors cursor-pointer"
          >
            Open Personal Vault
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  if (activePracticeId === 'accounting-workflows') {
    const isScorp = entityView === 'scorp';
    return (
      <div
        data-testid="platform-preview-workflows"
        className="h-full bg-[#112238] text-white p-6 sm:p-7 flex flex-col justify-between gap-5"
      >
        <div>
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/10">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C59B4E]">
                Interactive Entity &amp; Close Workflow
              </p>
              <p className="mt-0.5 text-sm font-semibold text-white">
                $650k Net Profit Tax &amp; Close Calibration
              </p>
            </div>
            <div className="inline-flex p-0.5 rounded-lg bg-white/8 border border-white/10">
              <button
                type="button"
                onClick={() => setEntityView('llc')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  !isScorp ? 'bg-white text-[#112238]' : 'text-slate-300 hover:text-white'
                }`}
              >
                Standard LLC
              </button>
              <button
                type="button"
                onClick={() => setEntityView('scorp')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  isScorp ? 'bg-[#0D7A63] text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                Optimized S-Corp
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-white/6 border border-white/10 p-4">
              <p className="text-[11px] text-slate-400">Effective Tax Burden</p>
              <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-white">
                {isScorp ? '24.8%' : '31.4%'}
              </p>
              <p className="mt-1 text-[11px] text-slate-300">
                {isScorp ? 'W-2 + K-1 distribution split' : 'Full SE tax exposure'}
              </p>
            </div>
            <div className="rounded-xl bg-[#0D7A63]/20 border border-[#0D7A63]/40 p-4">
              <p className="text-[11px] text-emerald-200">Annual Tax Retained</p>
              <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-emerald-300">
                {isScorp ? '$28,400' : '$0'}
              </p>
              <p className="mt-1 text-[11px] text-emerald-100/80">
                {isScorp ? 'PTET + Sec. 179 + QBI active' : 'Switch to S-Corp to compare'}
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            {[
              {
                label: 'Self-Employment Tax Shield',
                pct: isScorp ? 88 : 18,
                value: isScorp ? '-$14,200' : '$0',
              },
              {
                label: 'PTET State SALT Cap Bypass',
                pct: isScorp ? 76 : 22,
                value: isScorp ? '-$8,900' : '$0',
              },
              {
                label: 'Sec. 179 Accelerated Write-Off',
                pct: isScorp ? 64 : 30,
                value: isScorp ? '-$5,300' : '-$1,800',
              },
            ].map((bar) => (
              <div key={bar.label}>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-slate-300">{bar.label}</span>
                  <span className="font-mono tabular-nums font-semibold text-white">
                    {bar.value}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#C59B4E] to-[#16A080] transition-all duration-300"
                    style={{ width: `${bar.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-white/10 flex items-center justify-between text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#C59B4E]" />
            IRS Form 2553 &amp; 1120-S Workflow Ready
          </span>
          <button
            type="button"
            onClick={onOpenPortal}
            className="inline-flex items-center gap-1 font-semibold text-emerald-300 hover:text-white transition-colors cursor-pointer"
          >
            Preview Portal
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  const isGrowthPlan = cfoScenario === 'expansion';
  const bars = isGrowthPlan ? [44, 52, 58, 66, 75, 86, 94] : [48, 51, 56, 61, 67, 72, 79];

  return (
    <div
      data-testid="platform-preview-cfo"
      className="h-full bg-[#112238] text-white p-6 sm:p-7 flex flex-col justify-between gap-5"
    >
      <div>
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/10">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C59B4E]">
              CFO Services &amp; Software Subscription
            </p>
            <p className="mt-0.5 text-sm font-semibold text-white">13-Week Cash Runway Forecast</p>
          </div>
          <div className="inline-flex p-0.5 rounded-lg bg-white/8 border border-white/10">
            <button
              type="button"
              onClick={() => setCfoScenario('base')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                !isGrowthPlan ? 'bg-white text-[#112238]' : 'text-slate-300 hover:text-white'
              }`}
            >
              Core Plan
            </button>
            <button
              type="button"
              onClick={() => setCfoScenario('expansion')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                isGrowthPlan ? 'bg-[#0D7A63] text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              CFO Scale
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2.5">
          <div className="rounded-xl bg-white/6 border border-white/10 p-3">
            <p className="text-[11px] text-slate-400">Cash Runway</p>
            <p className="mt-1 font-mono tabular-nums text-lg font-bold text-white">
              {isGrowthPlan ? '24.6 mos' : '19.8 mos'}
            </p>
          </div>
          <div className="rounded-xl bg-white/6 border border-white/10 p-3">
            <p className="text-[11px] text-slate-400">Gross Margin</p>
            <p className="mt-1 font-mono tabular-nums text-lg font-bold text-emerald-300">
              {isGrowthPlan ? '78.4%' : '74.2%'}
            </p>
          </div>
          <div className="rounded-xl bg-white/6 border border-white/10 p-3">
            <p className="text-[11px] text-slate-400">Subscription</p>
            <p className="mt-1 font-mono tabular-nums text-lg font-bold text-[#DFB96B]">
              {isGrowthPlan ? 'CFO Tier' : 'Portal Tier'}
            </p>
          </div>
        </div>

        <div className="mt-5 rounded-xl bg-white/5 border border-white/10 p-4">
          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-3">
            <span>Projected Ending Cash Reserve</span>
            <span className="font-mono tabular-nums text-emerald-300 font-semibold">
              {isGrowthPlan ? '$2.42M' : '$1.86M'}
            </span>
          </div>
          <div className="grid grid-cols-7 gap-2 items-end h-24">
            {bars.map((height, idx) => (
              <div key={idx} className="flex flex-col items-center gap-1.5 h-full justify-end">
                <div
                  className={`w-full rounded-t-md transition-all duration-300 ${
                    idx === bars.length - 1 ? 'bg-[#1BC59E]' : 'bg-white/20 hover:bg-white/30'
                  }`}
                  style={{ height: `${height}%` }}
                />
                <span className="font-mono text-[10px] text-slate-400">M{idx + 1}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <TrendingUp className="w-4 h-4 text-[#1BC59E]" />
          Investor &amp; Board Reporting Included
        </span>
        <button
          type="button"
          onClick={onOpenPortal}
          className="inline-flex items-center gap-1 font-semibold text-emerald-300 hover:text-white transition-colors cursor-pointer"
        >
          Open Workspace
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

export default PlatformPreviewMockup;
