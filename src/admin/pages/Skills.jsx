import CrudPage from '../components/CrudPage.jsx';

export default function Skills() {
  return (
    <CrudPage
      table="skills"
      title="Skills"
      intro="The words in the moving skills band on the home and About pages."
      singular="skill"
      toggle={{ name: 'is_visible', label: 'Visible' }}
      fields={[
        { name: 'name', label: 'Skill', required: true, maxLength: 60 },
        { name: 'group_name', label: 'Group', maxLength: 60, hint: 'e.g. Design, Development' },
        { name: 'level', label: 'Level', type: 'level' },
        { name: 'is_visible', label: 'Show on the site', type: 'checkbox', default: true },
      ]}
      columns={[
        { key: 'name', label: 'Skill' },
        { key: 'group_name', label: 'Group' },
      ]}
    />
  );
}
