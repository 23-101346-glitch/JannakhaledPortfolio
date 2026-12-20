import { usePortfolio } from '../../data/PortfolioContext.jsx';
import './DataState.css';

// Loading / error / empty panels for anything that reads from the database.
export function LoadingState({ label = 'Loading the work…' }) {
  return (
    <div className="datastate datastate-loading" role="status" aria-live="polite">
      <span className="datastate-spinner" aria-hidden="true" />
      <p className="datastate-text">{label}</p>
    </div>
  );
}

export function ErrorState({ title = 'This didn’t load.', message, onRetry }) {
  return (
    <div className="datastate datastate-error" role="alert">
      <p className="datastate-title">{title}</p>
      {message && <p className="datastate-text">{message}</p>}
      {onRetry && (
        <button type="button" className="datastate-button" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, message, children }) {
  return (
    <div className="datastate datastate-empty">
      <p className="datastate-title">{title}</p>
      {message && <p className="datastate-text">{message}</p>}
      {children}
    </div>
  );
}

// renders `children(data)` once the portfolio content is in
export default function DataGate({ children, loadingLabel }) {
  const { status, data, reload } = usePortfolio();
  if (status === 'loading' && !data) return <LoadingState label={loadingLabel} />;
  if (status === 'error')
    return <ErrorState message="The portfolio content couldn’t be loaded right now. Check your connection and try again." onRetry={reload} />;
  return children(data);
}
