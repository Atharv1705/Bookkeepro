import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

function ConfirmModal({
  isOpen,
  title,
  message,
  confirmText,
  cancelText,
  onConfirm,
  onCancel,
  isDestructive,
}) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[900] flex items-center justify-center p-4 bg-[#112238]/60 backdrop-blur-xs"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 pt-5 pb-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            {isDestructive && (
              <div className="w-9 h-9 rounded-lg bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
            )}
            <div>
              {title && (
                <h3 className="font-serif text-lg font-semibold text-[#0B1320]">
                  {title}
                </h3>
              )}
              {message && (
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  {message.split('\n').map((line, i) => (
                    <React.Fragment key={i}>
                      {line}
                      {i < message.split('\n').length - 1 && <br />}
                    </React.Fragment>
                  ))}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1 rounded-md text-slate-400 hover:text-[#0B1320] hover:bg-slate-100 cursor-pointer shrink-0"
            aria-label="Close confirmation dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-4 bg-[#F8FAFC] border-t border-slate-200/80 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0B1320] transition-colors cursor-pointer"
          >
            {cancelText || 'Cancel'}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 rounded-lg text-xs font-semibold text-white transition-colors cursor-pointer ${
              isDestructive
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-[#0D7A63] hover:bg-[#09614E]'
            }`}
          >
            {confirmText || 'OK'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ConfirmModal;
