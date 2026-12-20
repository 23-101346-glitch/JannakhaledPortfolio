import CrudPage from '../components/CrudPage.jsx';

const countOf = (row) => row.projects?.[0]?.count ?? 0;

// One category → many projects (projects.category_id). Deleting a category keeps
// its projects; they become “Uncategorised” (ON DELETE SET NULL).
export default function Categories() {
  return (
    <CrudPage
      table="categories"
      title="Categories"
      intro="Each project belongs to one category. Categories are the filters on the Work page."
      singular="category"
      slugFrom="name"
      select="*, projects(count)"
      fields={[
        { name: 'name', label: 'Name', required: true, maxLength: 60 },
        { name: 'slug', label: 'Slug', type: 'slug', required: true, maxLength: 80, hint: 'Used in links — lowercase-with-dashes.' },
        { name: 'description', label: 'Description', type: 'textarea', maxLength: 400, rows: 2 },
      ]}
      columns={[
        { key: 'name', label: 'Name' },
        { key: 'slug', label: 'Slug' },
        { key: 'projects', label: 'Projects', render: (r) => countOf(r) },
      ]}
      deleteMessage={(r) => {
        const n = countOf(r);
        return n
          ? `${n} project${n > 1 ? 's use' : ' uses'} this category. ${n > 1 ? 'They' : 'It'} won’t be deleted — ${n > 1 ? 'they' : 'it'} will show as “Uncategorised” until you pick a new category.`
          : 'No projects use this category. This can’t be undone.';
      }}
    />
  );
}
