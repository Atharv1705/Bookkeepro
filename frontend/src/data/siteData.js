export const SITE_IMAGES = {
  heroArchitectural: '/images/abc/hero_architectural_advisory_1796881136454.jpg',
  heritageTeam: '/images/abc/advisory_team_heritage_1796879528320.jpg',
  corporateTax: '/images/abc/service_corporate_tax_1796879530447.jpg',
  clientPortal: '/images/abc/service_cross_border_1796879529855.jpg',
  aiAccounting: '/images/abc/service_ai_accounting_1796879530757.jpg',
  fractionalCfo: '/images/abc/service_fractional_cfo_1796879530978.jpg',
};

export const PRIMARY_NAV_ITEMS = [
  { label: 'Home', href: '/' },
  { label: 'Services', href: '/services' },
  { label: 'About', href: '/about-us' },
  { label: 'Contact', href: '/contact' },
];

export const HERO_SPOTLIGHT_SLIDES = [
  {
    id: 'ai-automation',
    index: '01',
    category: 'AI Accounting Automation',
    headline: 'Raw bank statements to CPA-verified ledgers in seconds.',
    subheadline:
      'Upload PDF or scanned statements directly inside the portal. Automated OCR extraction categorizes income, payroll, and operating expenses into audit-ready financials.',
    metricValue: '99.8%',
    metricLabel: 'Extraction fidelity across automated statement parsing',
    ctaLabel: 'Open AI Accounting Vault',
    ctaRoute: '/upload-business',
  },
  {
    id: 'client-portal',
    index: '02',
    category: 'Client Management Portal',
    headline: 'Structured document collection without chaotic email threads.',
    subheadline:
      'Every client receives organized tax checklists, deadline reminders, timestamped e-approvals, and live visibility into what is pending, approved, or filed.',
    metricValue: '100%',
    metricLabel: 'Unified client dossiers with traceable CPA review events',
    ctaLabel: 'Explore Client Portal',
    ctaRoute: '/dashboard',
  },
  {
    id: 'accounting-workflows',
    index: '03',
    category: 'Accounting Workflows',
    headline: 'Standardized monthly close and tax workflows built for speed.',
    subheadline:
      'From intake and automated ledger ingestion to Staff CPA review and Partner sign-off, eliminate filing bottlenecks and close your books up to 90% faster.',
    metricValue: '< 5 Days',
    metricLabel: 'Average month-end close and return preparation cycle',
    ctaLabel: 'Explore Workflows',
    ctaRoute: '/services',
  },
  {
    id: 'cfo-subscriptions',
    index: '04',
    category: 'CFO Services & Subscriptions',
    headline: 'Fractional CFO strategy paired with predictable software plans.',
    subheadline:
      'Scale with transparent software subscriptions for continuous bookkeeping and tax compliance, plus rolling 13-week cash flow models and board-ready CFO guidance.',
    metricValue: '+4.8 mos',
    metricLabel: 'Average cash runway extended for CFO advisory clients',
    ctaLabel: 'Compare Plans & Scope',
    ctaRoute: '/contact',
  },
];

export const CORE_PHILOSOPHY_PILLARS = [
  {
    number: '01',
    title: 'AI Automation + CPA Sign-Off',
    description:
      'Automated bank statement and receipt extraction paired with licensed CPA oversight and a complete line-item review trail.',
  },
  {
    number: '02',
    title: 'Unified Client Portal & Document Collection',
    description:
      'Guided tax organizers, live status tracking, and deadline alerts replace scattered attachments and endless follow-up emails.',
  },
  {
    number: '03',
    title: 'Predictable Subscriptions & CFO Advisory',
    description:
      'Transparent monthly plans unite day-to-day accounting workflows with proactive S-Corp strategy and fractional CFO forecasting.',
  },
];

export const HERITAGE_METRICS = [
  { value: '27+', label: 'Years in Practice' },
  { value: '99.8%', label: 'OCR Ledger Accuracy' },
  { value: '100%', label: 'On-Time Filing Record' },
  { value: '$21.4k', label: 'Avg. Annual Tax & Ops Saved' },
];

export const ONBOARDING_STEPS = [
  {
    step: '1',
    title: 'Select Scope & Subscription Tier',
    description:
      'Meet with a senior CPA advisor to choose the right software subscription and CFO service cadence for your entity.',
  },
  {
    step: '2',
    title: 'Launch Client Management Portal',
    description:
      'Complete your personalized document collection checklist by uploading W-2s, 1099s, prior returns, and PDF statements.',
  },
  {
    step: '3',
    title: 'Activate AI Accounting Workflows',
    description:
      'Our AI pipeline parses statements into reconciled ledgers while your Staff CPA verifies deductions and categorization.',
  },
  {
    step: '4',
    title: 'Ongoing CFO & Tax Review',
    description:
      'Track month-end closes, quarterly tax estimates, cash runway forecasts, and final return e-approvals from one workspace.',
  },
];

export const ADVISORY_PRACTICE_TABS = [
  {
    id: 'ai-automation',
    tabLabel: 'AI Automation',
    kicker: 'Intelligent Accounting',
    title: 'AI Bank Statement Ingestion & Automated Bookkeeping',
    description:
      'Eliminate manual data entry and multi-week month-end delays. Upload PDF or image bank statements into your workspace and let AI OCR extract transactions directly into reconciled charts of accounts.',
    deliverables: [
      'Sub-minute extraction of bank, credit card, and merchant statements',
      'Automated transaction categorization mapped to IRS-compliant P&L accounts',
      'Built-in duplicate hash detection and CPA-editable extracted field summaries',
      'Instant generation of Profit & Loss, Balance Sheet, and Trial Balances',
    ],
    sla: 'Processed in < 60 seconds',
    metric: '90% faster month-end close',
    image: SITE_IMAGES.aiAccounting,
  },
  {
    id: 'client-portal',
    tabLabel: 'Client Portal & Docs',
    kicker: 'Client Management Portal',
    title: 'Structured Document Collection & Return Sign-Off',
    description:
      'Keep every personal and corporate filing organized by tax year. Clients receive downloadable organizers, automated rejection feedback loops, in-browser return previews, and timestamped approval tracking.',
    deliverables: [
      'Tax-year segmented Personal (1040, W-2, 1099) & Business (1120-S, 1065) vaults',
      'Downloadable CPA organizer templates and drag-and-drop multi-file uploads',
      'Built-in review status workflow (Pending, Approved, Rejected, Filed) with audit trail',
      'Interactive return preview and client sign-off prior to filing',
    ],
    sla: 'Real-Time Portal Sync',
    metric: 'Zero lost client schedules',
    image: SITE_IMAGES.clientPortal,
  },
  {
    id: 'accounting-workflows',
    tabLabel: 'Accounting Workflows',
    kicker: 'Operational Finance',
    title: 'End-to-End Accounting Workflows & Entity Tax Compliance',
    description:
      'Connect daily bookkeeping directly to federal and state corporate tax readiness. Standardized close checklists, Staff CPA assignments, and Partner QA prevent year-end cleanup surprises.',
    deliverables: [
      'Dual-tier Staff CPA preparation and Partner final review checkpoints',
      'Forms 1120, 1120-S, 1065, and 1040 preparation with proactive safe-harbor planning',
      'Reasonable compensation calibration, Section 179, and PTET state tax elections',
      'CPA-managed filing deadlines and automated completion alerts',
    ],
    sla: '3–5 Business Days',
    metric: 'Average $21,400 saved per entity',
    image: SITE_IMAGES.corporateTax,
  },
  {
    id: 'cfo-subscriptions',
    tabLabel: 'CFO & Subscriptions',
    kicker: 'Executive Advisory & Plans',
    title: 'Fractional CFO Services & Flexible Software Subscriptions',
    description:
      'Replace unpredictable hourly billing with transparent software subscriptions tailored to your transaction volume, backed by fractional CFO modeling, margin analysis, and board reporting.',
    deliverables: [
      'All-inclusive portal + AI automation software subscriptions with clear monthly tiers',
      'Rolling 13-week cash flow models and runway sensitivity scenarios',
      'Executive KPI dashboards covering gross margin, burn multiple, and unit economics',
      'Investor reporting packages, R&D tax credit capture, and banking readiness',
    ],
    sla: 'Monthly Standing Cadence',
    metric: '+4.8 mos average cash runway',
    image: SITE_IMAGES.fractionalCfo,
  },
];

export const ENTITY_OPTIONS = [
  { key: 'llc', label: 'LLC / Sole Prop' },
  { key: 'scorp', label: 'S-Corporation' },
  { key: 'ccorp', label: 'C-Corporation' },
  { key: 'partnership', label: 'Partnership / Multi-Entity' },
];

export const REVENUE_TIER_OPTIONS = [
  { key: 'under250k', label: '< $250,000' },
  { key: '250k-750k', label: '$250k – $750k' },
  { key: '750k-2m', label: '$750k – $2.0M' },
  { key: '2m-5m+', label: '$2.0M – $5M+' },
];

export const CLIENT_TESTIMONIALS = [
  {
    id: 'vikram',
    outcomeMetric: '$42,000',
    outcomeContext: 'Annual tax & close savings',
    quote:
      'Moving into ABC CPA’s client portal unified our document collection, S-Corp salary structuring, and fractional CFO reporting before our Series A close.',
    initials: 'VR',
    name: 'Vikram Rao',
    role: 'Founder & CEO, CloudMatrix Inc.',
    companyTag: 'B2B SaaS · CFO Plan',
  },
  {
    id: 'sarah',
    outcomeMetric: '18 Months',
    outcomeContext: 'Backlog reconciled in 3 days',
    quote:
      'We used to wait four weeks every quarter for basic financials. Their AI statement ingestion cleared 18 months of backlog in days and our 1120-S filed ahead of schedule.',
    initials: 'SJ',
    name: 'Sarah Jenkins',
    role: 'Managing Partner, Northbridge Medical Group',
    companyTag: 'Multi-Location Healthcare',
  },
  {
    id: 'daniel',
    outcomeMetric: '6 hrs/wk',
    outcomeContext: 'Founder admin time saved',
    quote:
      'Having one portal for monthly bookkeeping workflows, W-2/1099 document collection, and cash flow forecasting replaced three separate spreadsheets and tools.',
    initials: 'DK',
    name: 'Daniel Kim',
    role: 'Principal, Meridian Commerce LLC',
    companyTag: 'Growth eCommerce',
  },
];

export const FAQ_ITEMS = [
  {
    id: 'ai-automation',
    question: 'How does your AI accounting automation convert statements into financials?',
    answer:
      'Upload PDF, image, or Excel financial files inside the Client Management Portal. Our automated extraction pipeline parses transactions, maps them to standard charts of accounts, flags duplicates, and routes the structured summary to your assigned CPA for final verification.',
  },
  {
    id: 'doc-collection',
    question: 'How does document collection work inside the Client Management Portal?',
    answer:
      'Each tax year features a dedicated Personal and Business checklist with downloadable CPA organizers, drag-and-drop multi-file uploads, live review statuses (Pending, Approved, Rejected, Filed), and rejection notes so you always know exactly what is needed.',
  },
  {
    id: 'subscriptions',
    question: 'What is included in your software subscriptions vs. advisory plans?',
    answer:
      'Our software subscriptions cover continuous access to the Client Management Portal, AI document extraction, structured accounting workflows, and CPA review tracking at a predictable flat monthly rate. Higher tiers add multi-entity tax preparation and dedicated Fractional CFO sessions.',
  },
  {
    id: 'accounting-workflows',
    question: 'When should a growing LLC transition to structured S-Corp accounting workflows?',
    answer:
      'Once an LLC reaches approximately $60,000–$80,000+ in net profit, electing S-Corp tax treatment paired with automated payroll and quarterly safe-harbor workflows can meaningfully reduce self-employment tax while keeping books audit-ready year-round.',
  },
  {
    id: 'cfo-services',
    question: 'What deliverables come with your Fractional CFO services?',
    answer:
      'Fractional CFO clients receive rolling 13-week cash flow projections, gross margin and SaaS/service unit-economics reporting, monthly budget-vs-actual executive reviews, and investor or lender financial packages without full-time executive overhead.',
  },
];

export const DETAILED_SERVICES = [
  {
    id: 'ai-accounting-automation',
    category: 'ai',
    kicker: 'AI Accounting Automation',
    title: 'AI Bank Statement Ingestion & Automated Reconciliation',
    tagline: 'Sub-minute statement parsing paired with licensed CPA oversight.',
    description:
      'Eliminate manual bookkeeping bottlenecks and fragmented spreadsheets. Upload raw PDF, Excel, or image statements and generate categorized ledgers verified by our accounting team.',
    image: SITE_IMAGES.aiAccounting,
    sla: '< 60 sec Extraction Pipeline',
    metric: '90% faster month-end close',
    capabilities: [
      'Automated parsing of checking, savings, merchant, and corporate card statements',
      'SHA-256 file deduplication and editable AI-extracted transaction summaries',
      'Accrual and cash-basis Profit & Loss, Balance Sheet, and Trial Balance outputs',
      'Vector-indexed search across extracted client records for rapid CPA queries',
      'Direct audit-ready source file linking for every categorized balance',
    ],
  },
  {
    id: 'client-portal-doc-collection',
    category: 'portal',
    kicker: 'Client Management Portal',
    title: 'Centralized Document Collection & Return Sign-Off',
    tagline: 'Guided tax checklists, deadline reminders, and client approvals in one portal.',
    description:
      'Replace email attachments with a single workspace organized by tax year. Clients track uploads in real time, download blank templates, preview prepared returns in-browser, and submit formal e-approvals.',
    image: SITE_IMAGES.clientPortal,
    sla: 'Real-Time Status Visibility',
    metric: '100% traceable review trail',
    capabilities: [
      'Dedicated Personal (1040, W-2, 1099) & Business (1120-S, 1065) document vaults',
      'Drag-and-drop multi-file intake with format validation (PDF, JPG, PNG, DOCX, XLSX, ZIP)',
      'Clear status progression from Pending to Approved, Rejected, or Filed',
      'In-app document previewer and bundled ZIP/Excel CPA export tools',
      'CPA-managed filing deadlines and automated reminder scheduling',
    ],
  },
  {
    id: 'accounting-workflows-tax',
    category: 'workflows',
    kicker: 'Accounting Workflows & Tax',
    title: 'Standardized Close Workflows & Corporate Tax Strategy',
    tagline: 'Disciplined monthly workflows feeding proactive tax filings.',
    description:
      'Connect day-to-day ledger hygiene directly to quarterly estimates and annual returns. Every account flows through Staff CPA preparation and Partner review before client sign-off.',
    image: SITE_IMAGES.corporateTax,
    sla: '3–5 Business Days',
    metric: '$21,400 avg. entity savings',
    capabilities: [
      'Federal & multi-state tax preparation (Forms 1120, 1120-S, 1065, 1040)',
      'S-Corp reasonable compensation studies and Pass-Through Entity Tax (PTET) elections',
      'Section 179 & bonus depreciation scheduling and quarterly estimated tax plans',
      'Assigned Staff CPA routing with full activity and review-event logging',
      'One-click filing lock once returns are finalized and delivered',
    ],
  },
  {
    id: 'cfo-services-subscriptions',
    category: 'cfo',
    kicker: 'CFO Services & Subscriptions',
    title: 'Fractional CFO Advisory & Predictable Software Subscriptions',
    tagline: 'Executive financial leadership bundled with transparent monthly software plans.',
    description:
      'Scale with confidence on a fixed monthly subscription covering the Client Portal, AI workflows, and fractional CFO advisory covering cash flow forecasting, burn management, and board decks.',
    image: SITE_IMAGES.fractionalCfo,
    sla: 'Monthly Standing Cadence',
    metric: '+4.8 mos avg. runway extension',
    capabilities: [
      'Flexible monthly software subscription tiers aligned to entity complexity',
      'Dynamic 13-week rolling cash flow models and scenario stress-testing',
      'Gross margin, unit economics (LTV/CAC), and working capital optimization',
      'Board-ready reporting packages and lender/investor financial diligence prep',
      'R&D tax credit analysis (Form 6765) and capital allocation advisory',
    ],
  },
];

export const ABOUT_TIMELINE = [
  {
    year: '1998',
    title: 'Foundations of Disciplined Accounting',
    description:
      'Established as an advisory practice anchored in accurate financial reporting, audit readiness, and long-term business partnerships.',
  },
  {
    year: '2016',
    title: 'Cloud Accounting & Workflow Standardization',
    description:
      'Transitioned client bookkeeping from manual binders to cloud-native workflows, standardized monthly closes, and digital organizers.',
  },
  {
    year: '2022',
    title: 'Client Management Portal & CFO Subscriptions',
    description:
      'Launched structured client document vaults, transparent monthly software subscriptions, and embedded Fractional CFO retainers.',
  },
  {
    year: 'Today',
    title: 'AI Accounting Automation + Licensed CPA Oversight',
    description:
      'Uniting rapid AI statement extraction with organized document collection, end-to-end accounting workflows, and executive CFO leadership.',
  },
];

export const ABOUT_CREDENTIAL_CARDS = [
  {
    title: '27+ Years of Practice',
    description:
      'Over two decades of financial leadership, corporate tax structuring, and disciplined accounting workflows.',
  },
  {
    title: 'AI-First Workflows',
    description:
      'Automated statement parsing paired with licensed CPA review to cut month-end close times dramatically.',
  },
  {
    title: 'AICPA Member Firm',
    description:
      'Operating under the highest ethical, professional, and quality-review standards in public accounting.',
  },
  {
    title: 'Role-Controlled Portal',
    description:
      'Access-controlled client management portal protecting sensitive financial statements, EINs, and filings.',
  },
];

export const CONTACT_ENTITY_TYPES = [
  'LLC / Single Member',
  'S-Corporation',
  'C-Corporation',
  'Partnership / LLP',
  'Individual / Founder',
];

export const CONTACT_PRIMARY_NEEDS = [
  'AI Accounting Automation & Monthly Close',
  'Client Portal & Document Collection Setup',
  'Corporate & Entity Tax Strategy',
  'Software Subscriptions & Bookkeeping Plan',
  'Fractional CFO & Cashflow Advisory',
];

export const OFFICE_INFO = {
  primaryLocation: 'Partner Advisory Practice · Serving Businesses Nationwide',
  platformHours: 'Portal & AI Ingestion Available 24/7',
  email: 'support@abccpaadvisory.com',
  hours: 'Mon – Fri, 9:00 AM – 6:00 PM CT',
};
