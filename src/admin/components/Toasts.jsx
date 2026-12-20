import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

const ToastContext = createContext(null);

// Small notifications in the corner: saved, deleted, errors, new messages.
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const push = useCallback(
    (message, { tone = 'ok', timeout = 4200 } = {}) => {
      idRef.current += 1;
      const id = idRef.current;
      setToasts((list) => [...list.slice(-3), { id, message, tone }]);
      if (timeout) setTimeout(() => dismiss(id), timeout);
    },
    [dismiss]
  );

  const api = useMemo(
    () => ({
      success: (m) => push(m, { tone: 'ok' }),
      error: (m) => push(m, { tone: 'error', timeout: 7000 }),
      info: (m) => push(m, { tone: 'info', timeout: 6000 }),
    }),
    [push]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="adm-toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div className={`adm-toast adm-toast-${t.tone}`} key={t.id}>
            <span>{t.message}</span>
            <button type="button" className="adm-toastclose" onClick={() => dismiss(t.id)} aria-label="Dismiss">
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
