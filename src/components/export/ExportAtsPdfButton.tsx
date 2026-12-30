import { FileDown } from 'lucide-react'
import { useState } from 'react'
import { useResume } from '../../context/ResumeContext'
import { savePdfFile } from '../../utils/portableResumePdf'
import { secondaryButton } from '../editor/buttonStyles'
import { ExportDataDialog } from './ExportDataDialog'

export function ExportAtsPdfButton() {
  const { visible: resume, exportName } = useResume()
  const [isExporting, setIsExporting] = useState(false)
  const [error, setError] = useState('')
  const [showDataDialog, setShowDataDialog] = useState(false)

  const handleExport = async (includeEditableData: boolean) => {
    setShowDataDialog(false)
    setIsExporting(true)
    setError('')
    try {
      const { renderAtsPdf } = await import('../../utils/renderAtsPdf')
      const { pdf } = await renderAtsPdf(resume)
      const fileName = exportName
      savePdfFile(pdf, `${fileName || 'resume'}-ATS.pdf`, includeEditableData ? resume : undefined)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'ATS PDF export failed. Please try again.')
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div className="grid gap-1">
      <button
        type="button"
        onClick={() => {
          if (resume.personal.fullName.trim() || confirm('This resume has no name. Export anyway?'))
            setShowDataDialog(true)
        }}
        disabled={isExporting}
        aria-busy={isExporting}
        className={secondaryButton}
      >
        <FileDown className="h-4 w-4" aria-hidden="true" />
        {isExporting ? 'Exporting...' : 'ATS PDF'}
      </button>
      <span className="sr-only" aria-live="polite">
        {isExporting ? 'ATS PDF export in progress' : error}
      </span>
      {error && (
        <button
          type="button"
          role="alert"
          onClick={() => setError('')}
          className="fixed bottom-5 right-5 z-50 max-w-xs rounded-lg bg-red-900 p-4 text-sm text-white"
        >
          {error} ×
        </button>
      )}
      {showDataDialog && (
        <ExportDataDialog
          formatName="ATS PDF"
          onCancel={() => setShowDataDialog(false)}
          onConfirm={(includeEditableData) => void handleExport(includeEditableData)}
        />
      )}
    </div>
  )
}
