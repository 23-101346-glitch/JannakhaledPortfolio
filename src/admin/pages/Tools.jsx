import CrudPage from '../components/CrudPage.jsx';

export default function Tools() {
  return (
    <CrudPage
      table="tools"
      title="Tools"
      intro="Software, languages and frameworks. They fill the toolbox on the home and About pages and the “Made with” list on each case study (linked to projects through project_tools). Upload the official logo, or leave it empty to use the built-in glyph."
      singular="tool"
      slugFrom="name"
      toggle={{ name: 'show_in_toolbox', label: 'In toolbox' }}
      image={{ path: 'logo_path', url: 'logo_url', folder: 'tools', label: 'Logo', square: true }}
      fields={[
        { name: 'name', label: 'Name', required: true, maxLength: 60 },
        { name: 'slug', label: 'Slug', type: 'slug', required: true, maxLength: 80 },
        {
          name: 'kind',
          label: 'Kind',
          type: 'select',
          required: true,
          default: 'software',
          options: ['software', 'language', 'framework', 'tool', 'other'].map((v) => ({ value: v, label: v })),
        },
        { name: 'category_label', label: 'Label', maxLength: 60, hint: 'Shown under the name, e.g. “Interface design”.' },
        {
          name: 'icon',
          label: 'Fallback glyph',
          type: 'select',
          required: true,
          default: 'design',
          options: ['design', 'code', '3d', 'vector', 'markup', 'style', 'script', 'components'].map((v) => ({ value: v, label: v })),
        },
        { name: 'accent', label: 'Container colour', type: 'color', required: true, default: '#dff36b' },
        { name: 'level', label: 'Your level', type: 'level' },
        { name: 'show_in_toolbox', label: 'Show in the toolbox', type: 'checkbox', default: true },
      ]}
      columns={[
        { key: 'name', label: 'Name' },
        { key: 'category_label', label: 'Label' },
        { key: 'accent', label: 'Colour', render: (r) => <span className="adm-swatch" style={{ background: r.accent }} title={r.accent} /> },
      ]}
    />
  );
}
