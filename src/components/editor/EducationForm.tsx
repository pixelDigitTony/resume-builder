import { Plus, Trash2 } from 'lucide-react'
import { useResume } from '../../context/ResumeContext'
import { Field, TextInput } from './Field'
import { FormSection } from './FormSection'
import { EntryControls } from './Arrange'
import { addButton, dangerButton } from './buttonStyles'
import type { Entry } from '../../types/resume'

function Credentials<T extends Entry>({
  title,
  label,
  fields,
  initial,
  items,
  update,
}: {
  title: string
  label: string
  fields: [keyof T & string, string][]
  initial: T
  items: T[]
  update: (list: T[]) => void
}) {
  return (
    <FormSection title={title} eyebrow={items.length + ' entries'}>
      <div className="space-y-4">
        {items.map((item, index) => (
          <div key={item.id} className="space-y-3 border-b border-slate-100 pb-5">
            <div className="flex items-center gap-1">
              <strong className="mr-auto text-sm">
                {label} {index + 1}
              </strong>
              <EntryControls
                items={items}
                index={index}
                group={label}
                label={label + ' ' + (index + 1)}
                update={update}
              />
              <button
                className={dangerButton}
                type="button"
                aria-label={'Remove ' + label + ' ' + (index + 1)}
                onClick={() => update(items.filter((r) => r.id !== item.id))}
              >
                <Trash2 size={16} />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {fields.map(([key, name]) => (
                <Field key={key} label={name}>
                  <TextInput
                    value={String(item[key])}
                    type={key === 'url' ? 'url' : 'text'}
                    onChange={(e) =>
                      update(
                        items.map((row) =>
                          row.id === item.id ? { ...row, [key]: e.target.value } : row,
                        ),
                      )
                    }
                  />
                </Field>
              ))}
            </div>
          </div>
        ))}
        <button
          className={addButton}
          type="button"
          onClick={() => update([...items, { ...initial, id: crypto.randomUUID() }])}
        >
          <Plus size={16} />
          Add {label}
        </button>
      </div>
    </FormSection>
  )
}
export function EducationForm() {
  const { resume, patchResume } = useResume()
  return (
    <Credentials
      title="Education"
      label="education"
      fields={[
        ['degree', 'Degree'],
        ['institution', 'Institution'],
        ['location', 'Location'],
        ['graduationYear', 'Graduation year'],
      ]}
      items={resume.educations}
      initial={{ id: '', institution: '', degree: '', location: '', graduationYear: '' }}
      update={(educations) => patchResume({ educations })}
    />
  )
}
export function CertificationsForm() {
  const { resume, patchResume } = useResume()
  return (
    <Credentials
      title="Certifications"
      label="certification"
      fields={[
        ['name', 'Credential'],
        ['issuer', 'Issuer'],
        ['year', 'Year'],
        ['url', 'Credential URL'],
      ]}
      items={resume.certifications}
      initial={{ id: '', name: '', issuer: '', year: '', url: '' }}
      update={(certifications) => patchResume({ certifications })}
    />
  )
}
