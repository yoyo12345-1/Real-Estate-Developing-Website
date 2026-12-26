import React, { createContext, useCallback, useContext, useState } from 'react';
import { Check, Info, X } from 'lucide-react';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'info' | 'error';
}

interface ToastContextValue {
  showToast: (text: string, tone?: 'success' | 'info' | 'error') => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (text: string, tone: 'success' | 'info' | 'error' = 'info') => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
      window.setTimeout(() => {
        dismiss(id);
      }, 3600);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-5 right-5 z-[70] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto animate-toast-in flex items-center gap-3 px-4 py-3 rounded-sm border text-sm shadow-lg ${
              t.tone === 'error'
                ? 'bg-[#7A2E2E] text-[#F5EEDC] border-[#F5EEDC]/20'
                : t.tone === 'success'
                  ? 'bg-[#314E52] text-[#F5EEDC] border-[#F2A154]/60'
                  : 'bg-[#243B3E] text-[#F5EEDC] border-[#F5EEDC]/20'
            }`}
          >
            {t.tone === 'success' ? (
              <Check className="w-4 h-4 text-[#F2A154] shrink-0" />
            ) : (
              <Info className="w-4 h-4 text-[#F2A154] shrink-0" />
            )}
            <span className="flex-1 leading-snug">{t.text}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => dismiss(t.id)}
              className="text-[#F5EEDC]/70 hover:text-[#F5EEDC] transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
