import React from 'react';

export default function StatusChip({ status, note }) {
  const s = (status || 'pending').toLowerCase();

  let badgeClasses = 'text-amber-700 bg-amber-50 border-amber-200/80';
  let dotClass = 'bg-amber-600';

  if (s === 'approved' || s === 'filed' || s === 'verified') {
    badgeClasses = 'text-[#0D7A63] bg-emerald-50 border-emerald-200/80';
    dotClass = 'bg-[#0D7A63]';
  } else if (s === 'rejected' || s === 'error') {
    badgeClasses = 'text-red-700 bg-red-50 border-red-200/80';
    dotClass = 'bg-red-600';
  } else if (s === 'sent_for_approval') {
    badgeClasses = 'text-sky-700 bg-sky-50 border-sky-200/80';
    dotClass = 'bg-sky-600';
  }

  const statusText = s.replace(/_/g, ' ').toUpperCase();

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold tracking-wide whitespace-nowrap ${badgeClasses}`}
      >
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} />
        {statusText}
      </span>
      {note && (
        <div
          className={`text-[11px] italic leading-snug ${
            s === 'rejected' ? 'text-red-600' : 'text-slate-500'
          }`}
        >
          {s === 'rejected' ? 'Reason: ' : 'Note: '}
          {note}
        </div>
      )}
    </div>
  );
}
