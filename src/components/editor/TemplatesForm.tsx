import { useState } from 'react'
import { Copy, Plus, Trash2 } from 'lucide-react'
import { useResume } from '../../context/ResumeContext'
import { plainText } from '../../utils/documentContent'
import { visibleResume } from '../../utils/normalizeResume'
import { Field, TextArea, TextInput } from './Field'
import { FormSection } from './FormSection'
import { primaryButton, secondaryButton, dangerButton } from './buttonStyles'

export function TemplatesForm() {
  const {
    workspace,
    templates,
    activeTemplateId,
    loadTemplate,
    createTemplate,
    duplicateTemplate,
    deleteTemplate,
    updateTemplateMeta,
    visible,
  } = useResume()
  const active = templates.find((t) => t.id === activeTemplateId)
  const [name, setName] = useState('')
  const [master, setMaster] = useState(false)
  const original = plainText(visibleResume(workspace.master)).split('\n').filter(Boolean)
  const current = plainText(visible).split('\n').filter(Boolean)
  const added = current.filter((s) => !original.includes(s))
  const removed = original.filter((s) => !current.includes(s))
  return (
    <div className="space-y-4">
      <FormSection title="Resume versions" eyebrow={templates.length + ' tailored'}>
        <div className="space-y-4">
          <Field label="Editing">
            <select
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={activeTemplateId}
              onChange={(e) => loadTemplate(e.target.value)}
            >
              <option value="">Master resume</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name || 'Untitled version'}
                  {t.targetRole ? ' · ' + t.targetRole : ''}
                </option>
              ))}
            </select>
          </Field>
          <p className="text-sm text-slate-600">
            Each version saves independently on this device. New versions start as a copy. Changes
            to the master won’t overwrite them.
          </p>
          {active && (
            <>
              <Field label="Version name">
                <TextInput
                  value={active.name}
                  onChange={(e) => updateTemplateMeta(active.id, { name: e.target.value })}
                />
              </Field>
              <Field label="Target role or company">
                <TextInput
                  value={active.targetRole}
                  onChange={(e) => updateTemplateMeta(active.id, { targetRole: e.target.value })}
                />
              </Field>
              <Field label="Job posting">
                <TextArea
                  value={active.jobPosting}
                  onChange={(e) => updateTemplateMeta(active.id, { jobPosting: e.target.value })}
                />
              </Field>
              <details className="text-sm">
                <summary className="cursor-pointer font-medium text-teal-800">
                  Compare text with master · {added.length} added, {removed.length} removed
                </summary>
                <div className="mt-3 space-y-2 break-words">
                  {removed.map((s, i) => (
                    <p className="bg-rose-50 p-2" key={i}>
                      − {s}
                    </p>
                  ))}
                  {added.map((s, i) => (
                    <p className="bg-teal-50 p-2" key={i}>
                      + {s}
                    </p>
                  ))}
                </div>
              </details>
              <div className="flex flex-wrap justify-between gap-2">
                <button
                  type="button"
                  className={secondaryButton}
                  onClick={() => duplicateTemplate(active.id)}
                >
                  <Copy size={15} />
                  Duplicate
                </button>
                <button
                  type="button"
                  className={dangerButton}
                  onClick={() => {
                    if (
                      confirm(
                        'Delete ' + active.name + '? Your master and other versions will be kept.',
                      )
                    )
                      deleteTemplate(active.id)
                  }}
                >
                  <Trash2 size={15} />
                  Delete version
                </button>
              </div>
            </>
          )}
        </div>
      </FormSection>
      <FormSection title="Create a version">
        <div className="space-y-3">
          <Field label="New version name">
            <TextInput
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Product engineer · Acme"
            />
          </Field>
          {active && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={master}
                onChange={(e) => setMaster(e.target.checked)}
              />
              Start from master instead of this version
            </label>
          )}
          <button
            type="button"
            className={primaryButton}
            onClick={() => {
              createTemplate({ name, master })
              setName('')
              setMaster(false)
            }}
          >
            <Plus size={16} />
            Create version
          </button>
        </div>
      </FormSection>
    </div>
  )
}
