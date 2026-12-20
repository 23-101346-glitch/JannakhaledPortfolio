export default function Spinner({ label = 'Loading…' }) {
  return (
    <div className="adm-center" role="status">
      <span className="adm-spinner" aria-hidden="true" />
      <span className="adm-muted">{label}</span>
    </div>
  );
}
