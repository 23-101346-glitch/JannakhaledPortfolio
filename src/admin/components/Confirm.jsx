import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

const ConfirmContext = createContext(null);

// In-page "are you sure?" dialog (browser confirm() boxes are easy to click through).
export function ConfirmProvider({ children }) {
  const [ask, setAsk] = useState(null);
  const confirmRef = useRef(null);

  const confirm = useCallback(
    ({ title, message = '', action = 'Delete', tone = 'danger' }) =>
      new Promise((resolve) => setAsk({ title, message, action, tone, resolve })),
    []
  );

  const close = (answer) => {
    ask?.resolve(answer);
    setAsk(null);
  };

  useEffect(() => {
    if (!ask) return undefined;
    confirmRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && close(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {ask && (
        <div className="adm-modalback" onClick={() => close(false)}>
          <div className="adm-modal" role="alertdialog" aria-modal="true" aria-labelledby="admconfirmtitle" onClick={(e) => e.stopPropagation()}>
            <h2 className="adm-modaltitle" id="admconfirmtitle">
              {ask.title}
            </h2>
            {ask.message && <p className="adm-modaltext">{ask.message}</p>}
            <div className="adm-modalactions">
              <button type="button" className="adm-btn adm-btn-ghost" onClick={() => close(false)}>
                Cancel
              </button>
              <button type="button" ref={confirmRef} className={ask.tone === 'danger' ? 'adm-btn adm-btn-danger' : 'adm-btn'} onClick={() => close(true)}>
                {ask.action}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

export const useConfirm = () => useContext(ConfirmContext);
