import { useEffect, useState } from 'react';
import CrudPage from '../components/CrudPage.jsx';
import Spinner from '../components/Spinner.jsx';
import { listProjects } from '../../lib/api/admin.js';

export default function Testimonials() {
  const [projects, setProjects] = useState(null);

  useEffect(() => {
    listProjects()
      .then(setProjects)
      .catch(() => setProjects([]));
  }, []);

  if (!projects) return <Spinner />;

  return (
    <CrudPage
      table="testimonials"
      title="Testimonials"
      intro="Only add real quotes from people you’ve worked with, with their permission. Published testimonials appear on the About page."
      singular="testimonial"
      toggle={{ name: 'is_published', label: 'Published' }}
      image={{ path: 'avatar_path', folder: 'testimonials', label: 'Photo (optional)', square: true }}
      emptyText="No testimonials yet — the section stays hidden on the site until you publish one."
      fields={[
        { name: 'author_name', label: 'Name', required: true, maxLength: 80 },
        { name: 'author_role', label: 'Role', maxLength: 120 },
        { name: 'company', label: 'Company', maxLength: 120 },
        { name: 'project_id', label: 'Project', type: 'select', options: projects.map((p) => ({ value: p.id, label: p.title })) },
        { name: 'quote', label: 'Quote', type: 'textarea', required: true, maxLength: 1200 },
        { name: 'is_published', label: 'Published', type: 'checkbox', default: false },
      ]}
      columns={[
        { key: 'author_name', label: 'Name' },
        { key: 'quote', label: 'Quote', render: (r) => <span className="adm-clip">{r.quote}</span> },
      ]}
    />
  );
}
