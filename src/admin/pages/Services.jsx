import CrudPage from '../components/CrudPage.jsx';

export default function Services() {
  return (
    <CrudPage
      table="services"
      title="Services"
      intro="“What I can do for you” on the About page. Turn a service off to hide it without deleting it."
      singular="service"
      toggle={{ name: 'is_published', label: 'Published' }}
      fields={[
        { name: 'title', label: 'Title', required: true, maxLength: 80 },
        { name: 'description', label: 'Description', type: 'textarea', maxLength: 600, rows: 3 },
        { name: 'is_published', label: 'Published', type: 'checkbox', default: true },
      ]}
      columns={[
        { key: 'title', label: 'Service' },
        { key: 'description', label: 'Description', render: (r) => <span className="adm-clip">{r.description || '—'}</span> },
      ]}
    />
  );
}
