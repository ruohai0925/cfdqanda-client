import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { classApi, classStrings } from './classApi';

// Join a class with its code. The student must tick the consent box (the
// teacher sees every task they submit in the class) before Join is enabled;
// the server refuses the join without it as well.
export default function JoinClassDialog({ apiUrl, accessToken, language, initialCode = '', onClose, onJoined }) {
  const t = classStrings[language] || classStrings.en;
  const [code, setCode] = useState(initialCode);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !busy) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const submit = async (e) => {
    e.preventDefault();
    if (!consent || !code.trim()) return;
    setBusy(true);
    try {
      const res = await classApi(apiUrl, accessToken, '/join', { method: 'POST', body: { code: code.trim(), consent: true } });
      if (res.status === 'already_member') toast(t.alreadyMemberToast);
      else toast.success(t.joinedToast.replace('{name}', res.name || ''));
      onJoined?.();
      onClose();
    } catch (err) {
      toast.error(`${t.joinFailed}: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={() => !busy && onClose()}>
      <form className="class-join-modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}
        role="dialog" aria-modal="true" aria-labelledby="class-join-title">
        <h3 id="class-join-title">{t.joinTitle}</h3>
        <label className="class-field-label" htmlFor="class-join-code">{t.codeLabel}</label>
        <input id="class-join-code" className="inputField" value={code} maxLength={20} autoComplete="off"
          placeholder={t.codePlaceholder} onChange={(e) => setCode(e.target.value)} disabled={busy} />
        <p className="class-consent-text">{t.consentText}</p>
        <label className="class-consent-check">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} disabled={busy} />
          <span>{t.consentCheckbox}</span>
        </label>
        <div className="class-modal-actions">
          <button type="button" className="button-block button-outline" onClick={onClose} disabled={busy}>
            {t.cancel}
          </button>
          <button type="submit" className="button-block" disabled={busy || !consent || !code.trim()}>
            {busy ? t.joining : t.joinButton}
          </button>
        </div>
      </form>
    </div>
  );
}
