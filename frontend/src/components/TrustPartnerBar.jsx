const TRUST_PARTNER_MARKS = [
  {
    id: 'aicpa',
    title: 'AICPA',
    subtitle: 'Member Firm',
    icon: (
      <svg width="30" height="30" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M12 2.5L20 5.5V12.2C20 16.8 16.6 20.1 12 21.8C7.4 20.1 4 16.8 4 12.2V5.5L12 2.5Z"
          stroke="currentColor"
          strokeWidth="1.6"
        />
        <path
          d="M8.8 12.3L11 14.5L15.4 9.8"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: 'rbac',
    title: 'Role-Controlled',
    subtitle: 'Client Vault',
    icon: (
      <svg width="30" height="30" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect
          x="5"
          y="10"
          width="14"
          height="10.5"
          rx="2.2"
          stroke="currentColor"
          strokeWidth="1.6"
        />
        <path
          d="M8.5 10V7.5C8.5 5.57 10.07 4 12 4C13.93 4 15.5 5.57 15.5 7.5V10"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <circle cx="12" cy="15.2" r="1.4" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'irs-efile',
    title: 'IRS e-File',
    subtitle: 'Authorized Provider',
    icon: (
      <svg width="30" height="30" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M3.5 9.5L12 4.5L20.5 9.5H3.5Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M6.5 9.5V17.5M10.2 9.5V17.5M13.8 9.5V17.5M17.5 9.5V17.5M4 19.5H20"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    id: 'quickbooks',
    title: 'QuickBooks',
    subtitle: 'Certified ProAdvisor',
    icon: (
      <svg width="30" height="30" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="8.8" stroke="currentColor" strokeWidth="1.6" />
        <path
          d="M9.6 8.8H8.4C7.07 8.8 6 9.87 6 11.2V12.8C6 14.13 7.07 15.2 8.4 15.2H9.6V8.8ZM9.6 15.2V17.2M14.4 15.2H15.6C16.93 15.2 18 14.13 18 12.8V11.2C18 9.87 16.93 8.8 15.6 8.8H14.4V15.2ZM14.4 8.8V6.8"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: 'xero',
    title: 'Xero Partner',
    subtitle: 'Cloud Ledger Sync',
    icon: (
      <svg width="30" height="30" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect
          x="3.5"
          y="4.5"
          width="17"
          height="15"
          rx="2.5"
          stroke="currentColor"
          strokeWidth="1.6"
        />
        <path
          d="M7.5 14.5L10.5 11.5L13 13.8L16.5 9.5"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
];

export function TrustPartnerBar() {
  return (
    <section
      aria-label="Credentials and Ecosystem Partners"
      className="bg-white border-b border-slate-200/90"
      data-testid="trust-partner-bar"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-7">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5 lg:gap-6 items-center">
          {TRUST_PARTNER_MARKS.map((mark) => (
            <div
              key={mark.id}
              className="flex items-center justify-center lg:justify-start gap-3.5 text-slate-500 hover:text-[#112238] transition-colors"
            >
              <span className="text-slate-400 shrink-0">{mark.icon}</span>
              <div className="leading-snug">
                <p className="text-sm sm:text-[15px] font-semibold tracking-tight text-[#112238]">
                  {mark.title}
                </p>
                <p className="text-xs sm:text-[13px] text-slate-500">
                  {mark.subtitle}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default TrustPartnerBar;
