import { useState } from 'react';

export default function ExpandableValue({ value, isArray }) {
  const [expanded, setExpanded] = useState(false);

  if (isArray) {
    if (!value || value.length === 0) return <span className="text-slate-400">—</span>;

    const showToggle = value.length > 3;
    const itemsToShow = expanded ? value : value.slice(0, 3);

    return (
      <div className="flex flex-col w-full">
        <ul className="mt-1 ml-4 list-disc space-y-1 text-xs font-medium text-[#0B1320]">
          {itemsToShow.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {item}
            </li>
          ))}
        </ul>
        {showToggle && (
          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            className="self-start mt-1 text-xs font-semibold text-[#0D7A63] hover:text-[#09614E] cursor-pointer"
          >
            {expanded ? 'Show Less' : `+ ${value.length - 3} More`}
          </button>
        )}
      </div>
    );
  }

  const text = value !== null && value !== undefined ? String(value) : '—';
  const maxLength = 400;
  const isLong = text.length > maxLength;

  if (!isLong) {
    return (
      <span className="block mt-0.5 text-xs font-medium text-[#0B1320] leading-relaxed">
        {text}
      </span>
    );
  }

  return (
    <div className="flex flex-col mt-0.5 w-full">
      <span className="text-xs font-medium text-[#0B1320] leading-relaxed">
        {expanded ? text : `${text.slice(0, maxLength)}...`}
      </span>
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="self-start mt-1 text-xs font-semibold text-[#0D7A63] hover:text-[#09614E] cursor-pointer"
      >
        {expanded ? 'Read Less' : 'Read More'}
      </button>
    </div>
  );
}
