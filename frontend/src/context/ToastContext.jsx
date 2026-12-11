/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useCallback } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

const ToastContext = createContext();

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = 'info', duration = 3800) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);

    if (duration > 0) {
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
    }
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ addToast, showToast: addToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-5 right-5 z-[1000] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((toast) => {
          const isError = toast.type === 'error';
          const isSuccess = toast.type === 'success';
          return (
            <div
              key={toast.id}
              className="pointer-events-auto flex items-start justify-between gap-3 rounded-xl bg-[#112238] text-white px-4 py-3 shadow-2xl border border-white/15 animate-panel-enter"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                {isError ? (
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                ) : isSuccess ? (
                  <CheckCircle2 className="w-4 h-4 text-[#1BC59E] shrink-0 mt-0.5" />
                ) : (
                  <Info className="w-4 h-4 text-[#C59B4E] shrink-0 mt-0.5" />
                )}
                <p className="text-xs font-medium text-slate-100 leading-relaxed">
                  {toast.message}
                </p>
              </div>
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                className="p-0.5 rounded text-slate-400 hover:text-white cursor-pointer shrink-0"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
