export default function PageHead({ title, intro, children }) {
  return (
    <header className="adm-pagehead">
      <div className="adm-pageheadtext">
        <h1 className="adm-title">{title}</h1>
        {intro && <p className="adm-muted adm-intro">{intro}</p>}
      </div>
      {children && <div className="adm-row">{children}</div>}
    </header>
  );
}
