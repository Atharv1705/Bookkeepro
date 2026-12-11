import { useState } from 'react';
import { Pencil } from 'lucide-react';
import ExpandableValue from './ExpandableValue';

const CONFIDENCE_STYLES = {
  high: {
    dot: 'bg-[#0D7A63]',
    classes: 'text-[#0D7A63] bg-emerald-50 border-emerald-200/80',
  },
  medium: {
    dot: 'bg-amber-500',
    classes: 'text-amber-800 bg-amber-50 border-amber-200/80',
  },
  low: {
    dot: 'bg-orange-500',
    classes: 'text-orange-800 bg-orange-50 border-orange-200/80',
  },
  unknown: {
    dot: 'bg-slate-400',
    classes: 'text-slate-600 bg-slate-100 border-slate-200',
  },
};

export default function ExpandableSummaryBlock({ extractedData, onSave }) {
  const [expanded, setExpanded] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState('');
  const [saveError, setSaveError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const { _meta, ...dataFields } = extractedData || {};
  const entries = Object.entries(dataFields);

  if (entries.length === 0 && !isEditing) {
    return (
      <div className="text-xs text-slate-500 italic">
        Blank form / No user data found.
      </div>
    );
  }

  const handleEditClick = () => {
    setEditValue(JSON.stringify(extractedData || {}, null, 2));
    setSaveError('');
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setSaveError('');
  };

  const handleSave = async () => {
    setSaveError('');
    let parsed = null;
    try {
      parsed = JSON.parse(editValue);
    } catch (err) {
      console.error(err);
      setSaveError('Invalid JSON format');
      return;
    }

    if (onSave) {
      setIsSaving(true);
      try {
        await onSave(parsed);
        setIsEditing(false);
      } catch (err) {
        console.error(err);
        setSaveError('Failed to save changes');
      } finally {
        setIsSaving(false);
      }
    }
  };

  const showToggle = entries.length > 3;
  const entriesToShow = expanded ? entries : entries.slice(0, 3);
  const confidenceStyle = CONFIDENCE_STYLES[_meta?.tier] || CONFIDENCE_STYLES.unknown;

  if (isEditing) {
    return (
      <div className="flex flex-col gap-2.5">
        <div className="text-xs font-semibold text-[#0B1320]">
          Edit Extracted Data (JSON)
        </div>
        <textarea
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          className="w-full h-48 font-mono text-xs p-3 rounded-lg border border-slate-200 bg-white text-[#0B1320] focus:outline-none focus:ring-2 focus:ring-[#0D7A63] resize-y"
        />
        {saveError && <div className="text-xs text-red-600">{saveError}</div>}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="px-3 py-1.5 rounded-md bg-[#0D7A63] hover:bg-[#09614E] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            {isSaving ? 'Saving...' : 'Save Changes'}
          </button>
          <button
            type="button"
            onClick={handleCancelEdit}
            disabled={isSaving}
            className="px-3 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0B1320] transition-colors cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        {_meta ? (
          <div
            title={_meta.description}
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border font-mono text-[10px] font-semibold tracking-wide cursor-help ${confidenceStyle.classes}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${confidenceStyle.dot}`} />
            {_meta.label}
          </div>
        ) : (
          <div />
        )}

        <button
          type="button"
          onClick={handleEditClick}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D7A63] hover:text-[#09614E] cursor-pointer"
          title="Edit Summary"
        >
          <Pencil className="w-3 h-3" />
          Edit
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        {entriesToShow.map(([key, value]) => (
          <div key={key} className="rounded-lg bg-white border border-slate-200/80 px-3 py-2">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              {key}
            </div>
            <div className="mt-0.5">
              <ExpandableValue value={value} isArray={Array.isArray(value)} />
            </div>
          </div>
        ))}
      </div>

      {showToggle && (
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="self-start px-3 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0D7A63] transition-colors cursor-pointer"
        >
          {expanded ? '− Show Less' : `+ Show ${entries.length - 3} More Fields`}
        </button>
      )}
    </div>
  );
}
