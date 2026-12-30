import { useState } from 'react'
import { useResume } from '../../context/ResumeContext'
import { FormSection } from './FormSection'
import { Field, TextArea } from './Field'
import { secondaryButton } from './buttonStyles'
import { plainText } from '../../utils/documentContent'
export function LetterForm() {
  const { resume, visible, patchResume, exportName } = useResume()
  const [message, setMessage] = useState('')
  async function download(word: boolean) {
    try {
      if (word) {
        const { exportWord } = await import('../../utils/exportWord')
        await exportWord({ ...visible, letter: resume.letter }, exportName, true)
      } else {
        const { renderAtsPdf } = await import('../../utils/renderAtsPdf')
        const { pdf } = await renderAtsPdf({ ...visible, letter: resume.letter }, true)
        pdf.setProperties({
          title: exportName + ' - Cover letter',
          subject: 'Cover letter',
          keywords: '',
        })
        pdf.save(exportName + '-cover-letter.pdf')
      }
      setMessage('')
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Letter export failed.')
    }
  }
  return (
    <FormSection title="Cover letter" eyebrow="Separate document">
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          Your contact header is included automatically. The letter stays in this version and
          exports separately.
        </p>
        <div className="whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 text-sm">
          {plainText({ ...visible, letter: '' }, true).trim()}
        </div>
        <Field label="Letter body">
          <TextArea
            className="min-h-64"
            value={resume.letter}
            onChange={(e) => patchResume({ letter: e.target.value })}
            placeholder="Dear hiring manager,"
          />
        </Field>
        <div className="flex flex-wrap gap-2">
          {['PDF', 'Word'].map((format) => (
            <button
              key={format}
              disabled={!resume.letter.trim()}
              type="button"
              className={secondaryButton}
              onClick={() => void download(format === 'Word')}
            >
              Letter · {format}
            </button>
          ))}
        </div>
        {message && <p role="alert">{message}</p>}
      </div>
    </FormSection>
  )
}
