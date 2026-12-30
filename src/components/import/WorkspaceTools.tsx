import { useRef, useState } from 'react'
import { Archive, Download, FileText, Import, RotateCcw, X } from 'lucide-react'
import { useResume } from '../../context/ResumeContext'
import { parseWorkspace, type Workspace } from '../../utils/storageMigrations'
import { plainText } from '../../utils/documentContent'
import { downloadFile } from '../../utils/download'
import { primaryButton, secondaryButton, subtleButton, dangerButton } from '../editor/buttonStyles'
import { ImportResumeButton } from './ImportResumeButton'

export function WorkspaceTools() {
  const { restoreBackup, backup, resetResume, visible, exportName } = useResume()
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [images, setImages] = useState(true)
  const [incoming, setIncoming] = useState<Workspace>()
  const [message, setMessage] = useState('')
  async function read(file?: File) {
    if (!file) return
    setIncoming(undefined)
    try {
      setIncoming(parseWorkspace(await file.text()))
      setMessage('')
    } catch {
      setMessage(
        'This backup is invalid or from an unsupported version. Your workspace is unchanged.',
      )
    }
  }
  function restore(merge: boolean) {
    if (!incoming) return
    if (!merge && !confirm('Replace the master and all versions with this backup?')) return
    restoreBackup(incoming, merge)
    setIncoming(undefined)
    dialog.current?.close()
  }
  async function word() {
    try {
      const { exportWord } = await import('../../utils/exportWord')
      await exportWord(visible, exportName)
      dialog.current?.close()
    } catch {
      setMessage('Unable to export Word document. Please try again.')
    }
  }
  return (
    <>
      <button
        type="button"
        className={secondaryButton}
        onClick={() => {
          setMessage('')
          dialog.current?.showModal()
        }}
      >
        <Archive size={16} />
        Files
      </button>
      <dialog
        ref={dialog}
        aria-label="Workspace files"
        className="m-auto max-h-[90dvh] w-[min(92vw,450px)] overflow-auto rounded-xl p-5 shadow-xl backdrop:bg-slate-950/50"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Files & backups</h2>
          <button
            className={subtleButton}
            type="button"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            <X size={18} />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={secondaryButton} onClick={() => void word()}>
            <FileText size={16} />
            Word (.docx)
          </button>
          <button
            type="button"
            className={secondaryButton}
            onClick={() =>
              downloadFile(
                new Blob([plainText(visible)], { type: 'text/plain' }),
                exportName + '.txt',
              )
            }
          >
            Plain text
          </button>
        </div>
        <div className="my-4 space-y-3 border-y border-slate-200 py-4 text-sm">
          <h3 className="font-semibold">Workspace backup</h3>
          <p className="text-slate-600">
            Includes your master, versions, hidden entries, job notes and letters. Keep the file
            private.
          </p>
          <label className="flex gap-2">
            <input type="checkbox" checked={images} onChange={(e) => setImages(e.target.checked)} />
            Include original and cropped photos
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={primaryButton} onClick={() => backup(images)}>
              <Download size={15} />
              Back up JSON
            </button>
            <input
              ref={input}
              hidden
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                void read(e.target.files?.[0])
                e.target.value = ''
              }}
            />
            <button
              type="button"
              className={secondaryButton}
              onClick={() => input.current?.click()}
            >
              <Import size={15} />
              Restore JSON
            </button>
          </div>
          {incoming && (
            <div className="space-y-2 rounded-lg bg-slate-100 p-3">
              <p>
                {incoming.master.personal.fullName || 'Master resume'} and{' '}
                {incoming.templates.length} versions. Merging adds copies.
              </p>
              <button className={primaryButton} onClick={() => restore(true)}>
                Merge copies
              </button>
              <button className={dangerButton} onClick={() => restore(false)}>
                Replace all
              </button>
            </div>
          )}
          {message && (
            <p role="alert" className="text-red-700">
              {message}
            </p>
          )}
        </div>
        <div className="space-y-2 text-sm">
          <p className="text-slate-600">
            Restore an ATS PDF exported with editable data as a new version.
          </p>
          <ImportResumeButton />
        </div>
        <button
          type="button"
          className={dangerButton + ' mt-3'}
          onClick={() => {
            if (confirm('Clear the current resume and letter? Other versions are kept.')) {
              resetResume()
              dialog.current?.close()
            }
          }}
        >
          <RotateCcw size={15} />
          Clear current resume
        </button>
      </dialog>
    </>
  )
}
