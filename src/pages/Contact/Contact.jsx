import { useRef, useState } from 'react';
import gsap from 'gsap';
import { useSiteInfo } from '../../data/PortfolioContext.jsx';
import { submitContactMessage } from '../../lib/api/content.js';
import { isSupabaseConfigured, errorMessage } from '../../lib/supabase.js';
import useEntrance from '../../lib/useEntrance.js';
import { prefersReducedMotion } from '../../lib/reveal.js';
import usePageContent from '../../data/usePageContent.js';
import './Contact.css';

const TOPICS = ['A website', 'UX/UI', 'Branding', 'A game', 'Something strange'];

// Contact: the form saves your message straight to the inbox in the admin dashboard.
// (If the site isn't connected to Supabase yet it falls back to opening your mail app.)
export default function Contact({ creative }) {
  const { page } = usePageContent('contact');
  const rootRef = useRef(null);
  const sendRef = useRef(null);
  const [topics, setTopics] = useState([]);
  const [status, setStatus] = useState('idle'); // idle | sending | sent | mailto | error
  const [error, setError] = useState('');
  const site = useSiteInfo();
  const [copied, setCopied] = useState(false);
  const motion = creative && !prefersReducedMotion();

  useEntrance(rootRef, creative, (q) => {
    const tl = gsap.timeline();
    tl.fromTo(q('.ct-word'), { yPercent: 115, rotate: 7 }, { yPercent: 0, rotate: 0, duration: 1.2, ease: 'expo.out', stagger: 0.07 }, 0);
    tl.fromTo(q('[data-enter]'), { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 1, ease: 'expo.out', stagger: 0.06 }, 0.35);
  });

  const toggleTopic = (t) => setTopics((list) => (list.includes(t) ? list.filter((x) => x !== t) : [...list, t]));

  const flyPlane = () => {
    if (!motion || !sendRef.current) return;
    const plane = sendRef.current.querySelector('.ct-plane');
    gsap
      .timeline()
      .to(plane, { x: 18, y: -8, rotate: -12, duration: 0.2, ease: 'power2.out' })
      .to(plane, { x: 360, y: -220, rotate: -28, autoAlpha: 0, duration: 0.6, ease: 'power3.in' })
      .set(plane, { x: 0, y: 0, rotate: 0, autoAlpha: 1, delay: 0.4 });
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (status === 'sending') return;
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const name = String(form.get('name') || '').trim().slice(0, 100);
    const email = String(form.get('email') || '').trim().slice(0, 200);
    const message = String(form.get('message') || '').trim().slice(0, 5000);
    const subject = `Hello from ${name || 'your portfolio'}${topics.length ? ` — ${topics.join(', ')}` : ''}`.slice(0, 160);

    if (!name || !message || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      setError('Please add your name, a valid email and a message.');
      setStatus('error');
      return;
    }

    if (!isSupabaseConfigured) {
      const body = `${message}\n\n— ${name} (${email})`;
      window.location.href = `mailto:${site.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      flyPlane();
      setStatus('mailto');
      return;
    }

    setStatus('sending');
    setError('');
    try {
      await submitContactMessage({ name, email, message, subject, topics });
      flyPlane();
      setStatus('sent');
      formEl.reset();
      setTopics([]);
    } catch (err) {
      setError(errorMessage(err));
      setStatus('error');
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(site.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  // the send button leans toward the cursor
  const onMagnet = (e) => {
    if (!motion || e.pointerType === 'touch') return;
    const r = e.currentTarget.getBoundingClientRect();
    gsap.to(e.currentTarget, { x: (e.clientX - r.left - r.width / 2) * 0.25, y: (e.clientY - r.top - r.height / 2) * 0.35, duration: 0.5, ease: 'power3.out' });
  };
  const onMagnetLeave = (e) => gsap.to(e.currentTarget, { x: 0, y: 0, duration: 0.8, ease: 'elastic.out(1, 0.5)' });

  return (
    <div className={motion ? 'ct' : 'ct ct-still'} ref={rootRef}>
      <header className="ct-head">
        <p className="ct-kicker" data-enter>
          ( {page.kicker || 'Contact'} )
        </p>
        <h1 className="ct-title">
          {['Let’s', 'make', 'it', 'real'].map((w, i) => (
            <span className="ct-wordmask" key={w}>
              <span className={i === 3 ? 'ct-word ct-word-red' : 'ct-word'}>{w}</span>
            </span>
          ))}
        </h1>
        {page.intro && (
          <p className="ct-lede" data-enter>
            {page.intro}
          </p>
        )}
      </header>

      <div className="ct-grid">
        <form className="ct-form" onSubmit={onSubmit} data-enter>
          <label className="ct-field">
            <span className="ct-label">Your name</span>
            <input className="ct-input" name="name" autoComplete="name" required placeholder="Who’s writing?" />
          </label>
          <label className="ct-field">
            <span className="ct-label">Your email</span>
            <input className="ct-input" name="email" type="email" autoComplete="email" required placeholder="So I can write back" />
          </label>

          <fieldset className="ct-topics">
            <legend className="ct-label">What’s it about?</legend>
            <div className="ct-chips">
              {TOPICS.map((t) => (
                <button
                  type="button"
                  key={t}
                  className={topics.includes(t) ? 'ct-chip ct-chip-on' : 'ct-chip'}
                  aria-pressed={topics.includes(t)}
                  onClick={() => toggleTopic(t)}
                >
                  <span className="ct-chipdot" aria-hidden="true" />
                  {t}
                </button>
              ))}
            </div>
          </fieldset>

          <label className="ct-field">
            <span className="ct-label">Tell me more</span>
            <textarea className="ct-input ct-textarea" name="message" rows="4" required placeholder="The idea, the timing, the strange bits…" />
          </label>

          <div className="ct-actions">
            <button type="submit" className="ct-send" ref={sendRef} disabled={status === 'sending'} onPointerMove={onMagnet} onPointerLeave={onMagnetLeave}>
              <span>{status === 'sending' ? 'Sending…' : 'Send it'}</span>
              <svg className="ct-plane" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3 11.5 21 3l-6.5 18-3.2-7.3L3 11.5Z M11.3 13.7 21 3" />
              </svg>
            </button>
            <p className={status === 'error' ? 'ct-status ct-status-error' : 'ct-status'} aria-live="polite">
              {status === 'sent' && 'Got it — thank you! I’ll write back soon.'}
              {status === 'mailto' && `Your email app should open with the message ready. If it didn’t, write to ${site.email}.`}
              {status === 'error' && error}
              {status === 'sending' && 'Sending your message…'}
              {status === 'idle' && (isSupabaseConfigured ? 'Your message goes straight to my inbox.' : 'This opens your email app with everything filled in.')}
            </p>
          </div>
        </form>

        <aside className="ct-side" data-enter>
          <div className="ct-block">
            <span className="ct-label">Or just email</span>
            <span className="ct-email">{site.email}</span>
            <button type="button" className="ct-copy" onClick={copy}>
              {copied ? 'Copied ✓' : 'Copy address'}
            </button>
          </div>
          <div className="ct-block">
            <span className="ct-label">Find me</span>
            <ul className="ct-socials">
              {site.socials.map((s) => (
                <li key={s.label}>
                  <a className="ct-social" href={s.href} target="_blank" rel="noreferrer">
                    <span>{s.label}</span>
                    <span aria-hidden="true">↗</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <p className="ct-hand" aria-hidden="true">
            strange ideas
            <br />
            very welcome ✶
          </p>
        </aside>
      </div>
    </div>
  );
}
