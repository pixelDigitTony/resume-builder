import { Check } from 'lucide-react'
import { useResume } from '../../context/ResumeContext'
import { sectionNames, type Layout } from '../../types/resume'
import { Arrange, moved } from './Arrange'
import { FormSection } from './FormSection'
import { secondaryButton } from './buttonStyles'

export function LayoutForm() {
  const { resume, patchResume } = useResume()
  const l = resume.layout
  const update = (patch: Partial<Layout>) => patchResume({ layout: { ...l, ...patch } })
  return (
    <div className="space-y-4">
      <FormSection title="Page layout" eyebrow="This version">
        <div className="space-y-5 text-sm">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(['classic', 'minimal', 'compact', 'editorial'] as const).map((style) => (
              <button
                type="button"
                key={style}
                className={
                  'rounded-lg border p-2 text-xs font-medium capitalize ' +
                  (style === l.style ? 'bg-teal-50 border-teal-600' : 'border-slate-200')
                }
                aria-pressed={style === l.style}
                onClick={() => update({ style })}
              >
                <span className="mx-auto mb-2 flex h-20 w-14 overflow-hidden rounded-sm border border-slate-200 bg-white">
                  {style === 'classic' && (
                    <span className="w-1/3" style={{ background: l.accent }} />
                  )}
                  <span className="flex-1 px-1 pt-2">
                    {style === 'editorial' ? (
                      <>
                        <span className="mb-0.5 block h-1.5 w-3/4 bg-slate-800" />
                        <span className="mb-1 block h-0.5 w-1/2" style={{ background: l.accent }} />
                        <span
                          className="mb-1.5 block h-px w-full opacity-40"
                          style={{ background: l.accent }}
                        />
                        <span className="mb-1 flex items-center gap-0.5">
                          <span className="h-0.5 w-1/3" style={{ background: l.accent }} />
                          <span
                            className="h-px flex-1 opacity-40"
                            style={{ background: l.accent }}
                          />
                        </span>
                        <span className="mb-0.5 flex justify-between gap-1">
                          <span className="h-0.5 w-1/2 bg-slate-600" />
                          <span className="h-0.5 w-1/4 bg-slate-300" />
                        </span>
                        <span className="mb-0.5 block h-0.5 w-full bg-slate-300" />
                        <span className="mb-1 block h-0.5 w-5/6 bg-slate-300" />
                        <span className="mb-1 flex items-center gap-0.5">
                          <span className="h-0.5 w-2/5" style={{ background: l.accent }} />
                          <span
                            className="h-px flex-1 opacity-40"
                            style={{ background: l.accent }}
                          />
                        </span>
                        <span className="mb-0.5 flex gap-1">
                          <span className="h-0.5 w-1/3 bg-slate-600" />
                          <span className="h-0.5 flex-1 bg-slate-300" />
                        </span>
                        <span className="block h-0.5 w-4/5 bg-slate-300" />
                      </>
                    ) : (
                      <>
                        <span className="mb-2 block h-1 w-2/3" style={{ background: l.accent }} />
                        {Array.from({ length: style === 'compact' ? 11 : 7 }, (_, i) => (
                          <span
                            key={i}
                            className={
                              'block h-0.5 bg-slate-300 ' +
                              (style === 'compact' ? 'mb-0.5' : 'mb-1')
                            }
                          />
                        ))}
                      </>
                    )}
                  </span>
                </span>
                {style}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label>
              Paper{' '}
              <select
                value={l.paper}
                className="rounded-lg border border-slate-300 p-2"
                onChange={(e) => update({ paper: e.target.value === 'letter' ? 'letter' : 'a4' })}
              >
                <option value="a4">A4</option>
                <option value="letter">US Letter</option>
              </select>
            </label>
            <div className="flex gap-2">
              {Object.entries({
                Teal: '#115e59',
                Navy: '#183454',
                Plum: '#633858',
                Charcoal: '#343a40',
                Forest: '#365339',
              }).map(([name, accent]) => (
                <button
                  key={accent}
                  aria-label={name + ' accent'}
                  aria-pressed={accent === l.accent}
                  onClick={() => update({ accent })}
                  type="button"
                  className="grid size-7 place-items-center rounded-full text-white"
                  style={{ background: accent }}
                >
                  {accent === l.accent && <Check size={16} />}
                </button>
              ))}
            </div>
          </div>
          {(['size', 'spacing'] as const).map((key) => (
            <label key={key} className="block">
              {key === 'size' ? 'Text size' : 'Spacing'} · {l[key]}%
              <input
                type="range"
                min={85}
                max={115}
                step={5}
                value={l[key]}
                onChange={(e) => update({ [key]: Number(e.target.value) })}
                className="mt-2 w-full accent-teal-700"
              />
            </label>
          ))}
          <button
            type="button"
            className={secondaryButton}
            onClick={() => update({ style: 'compact', size: 95, spacing: 85 })}
          >
            Try a tighter fit
          </button>
        </div>
      </FormSection>
      <FormSection title="Section order & visibility">
        <p className="mb-3 text-sm text-slate-600">
          Drag handles or use the arrows. Classic orders each column separately. Hidden content
          stays editable.
        </p>
        <label className="mb-3 flex gap-2 text-sm">
          <input
            type="checkbox"
            checked={!l.hidePhoto}
            onChange={(e) => update({ hidePhoto: !e.target.checked })}
          />
          Include photo in designed resume
        </label>
        {l.order.map((key, index) => (
          <div
            key={key}
            className="flex items-center justify-between gap-2 border-t border-slate-100 py-2 text-sm"
          >
            <span className={l.hidden.includes(key) ? 'text-slate-500 line-through' : ''}>
              {sectionNames[key]}
            </span>
            <Arrange
              label={sectionNames[key]}
              index={index}
              count={l.order.length}
              group="sections"
              move={(a, b) => update({ order: moved(l.order, a, b) })}
              hidden={l.hidden.includes(key)}
              toggle={() =>
                update({
                  hidden: l.hidden.includes(key)
                    ? l.hidden.filter((k) => key !== k)
                    : [...l.hidden, key],
                })
              }
            />
          </div>
        ))}
      </FormSection>
    </div>
  )
}
