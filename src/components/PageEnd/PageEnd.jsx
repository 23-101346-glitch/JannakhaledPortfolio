import TLink from '../TLink/TLink.jsx';
import './PageEnd.css';

// The closing line of an inner page: a small question and one big link onward.
export default function PageEnd({ question, to, label, cursor }) {
  return (
    <section className="pageend" data-reveal>
      {question && <p className="pageend-question">{question}</p>}
      <TLink className="pageend-link" to={to} data-cursor={cursor || label}>
        {label} <span aria-hidden="true">→</span>
      </TLink>
    </section>
  );
}
