import { useCallback, useEffect, useState } from 'react';
import PageHead from '../components/PageHead.jsx';
import Spinner from '../components/Spinner.jsx';
import { useToast } from '../components/Toasts.jsx';
import { useConfirm } from '../components/Confirm.jsx';
import { deleteRow, listMessages, setMessageStatus, watchMessages } from '../../lib/api/admin.js';
import { errorMessage } from '../../lib/supabase.js';

const FILTERS = ['all', 'new', 'read', 'replied', 'archived'];
const label = (s) => (s === 'new' ? 'unread' : s);
const changed = () => window.dispatchEvent(new Event('adm:messages-changed'));

export default function Messages() {
  const toast = useToast();
  const confirm = useConfirm();
  const [messages, setMessages] = useState(null);
  const [filter, setFilter] = useState('all');
  const [open, setOpen] = useState(null);

  const load = useCallback(() => {
    listMessages()
      .then(setMessages)
      .catch((err) => {
        toast.error(errorMessage(err));
        setMessages([]);
      });
  }, [toast]);

  useEffect(() => {
    load();
    return watchMessages(load);
  }, [load]);

  const setStatus = async (m, status) => {
    try {
      await setMessageStatus(m.id, status);
      setMessages((list) => list.map((x) => (x.id === m.id ? { ...x, status } : x)));
      changed();
      load(); // picks up who handled it (set by the database)
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const toggle = (m) => {
    const next = open === m.id ? null : m.id;
    setOpen(next);
    if (next && m.status === 'new') setStatus(m, 'read');
  };

  const remove = async (m) => {
    if (!(await confirm({ title: `Delete the message from ${m.name}?`, message: 'This can’t be undone.' }))) return;
    try {
      await deleteRow('contact_messages', m.id);
      setMessages((list) => list.filter((x) => x.id !== m.id));
      toast.success('Message deleted.');
      changed();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  if (!messages) return <Spinner />;
  const shown = messages.filter((m) => filter === 'all' || m.status === filter);

  return (
    <div className="adm-stack-lg">
      <PageHead title="Messages" intro="Everything sent through the contact form. New messages also pop up as a notification while the dashboard is open." />

      <div className="adm-tabs" role="group" aria-label="Filter messages">
        {FILTERS.map((f) => (
          <button type="button" key={f} className={f === filter ? 'adm-tab adm-tab-on' : 'adm-tab'} aria-pressed={f === filter} onClick={() => setFilter(f)}>
            {label(f)} <span className="adm-muted">{f === 'all' ? messages.length : messages.filter((m) => m.status === f).length}</span>
          </button>
        ))}
      </div>

      {shown.length === 0 && <div className="adm-card adm-empty">No messages here.</div>}

      <ul className="adm-messages">
        {shown.map((m) => (
          <li key={m.id} className={m.status === 'new' ? 'adm-message adm-message-new' : 'adm-message'}>
            <button type="button" className="adm-messagehead" aria-expanded={open === m.id} onClick={() => toggle(m)}>
              <span className={`adm-pill adm-pill-${m.status}`}>{label(m.status)}</span>
              <strong>{m.name}</strong>
              <span className="adm-muted adm-clip">{m.subject || m.message}</span>
              <time className="adm-muted adm-small" dateTime={m.created_at}>
                {new Date(m.created_at).toLocaleString()}
              </time>
            </button>
            {open === m.id && (
              <div className="adm-messagebody">
                <p className="adm-small">
                  <a className="adm-link" href={`mailto:${m.email}`}>
                    {m.email}
                  </a>
                  {m.topics?.length > 0 && <span className="adm-muted"> · {m.topics.join(', ')}</span>}
                </p>
                <p className="adm-pre">{m.message}</p>
                {m.handler && m.handled_at && (
                  <p className="adm-muted adm-small">
                    Status last changed by {m.handler.display_name || m.handler.email} · {new Date(m.handled_at).toLocaleString()}
                  </p>
                )}
                <div className="adm-row">
                  <a className="adm-btn adm-btn-small" href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject || 'your message'}`)}`} onClick={() => setStatus(m, 'replied')}>
                    Reply by email
                  </a>
                  <label className="adm-inline">
                    <span className="adm-small adm-muted">Status</span>
                    <select className="adm-input adm-input-small" value={m.status} onChange={(e) => setStatus(m, e.target.value)}>
                      {FILTERS.slice(1).map((s) => (
                        <option key={s} value={s}>
                          {label(s)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button type="button" className="adm-btn adm-btn-small adm-btn-dangerghost" onClick={() => remove(m)}>
                    Delete
                  </button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
