import { useEffect, useRef, useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { useResume } from '../../context/ResumeContext'
import { dimensions } from '../../utils/documentContent'
import type { Run } from '../../utils/renderAtsPdf'
import { usePreviewScale } from '../../hooks/usePreviewScale'
import { DesignedPages } from './DesignedPages'
import './resume-preview.css'

export function ResumePreview() {
  const { visible: resume } = useResume()
  const [ats, setAts] = useState(false)
  const [count, setCount] = useState(1)
  const [zoom, setZoom] = useState(1)
  const [runs, setRuns] = useState<Run[][]>([])
  const [error, setError] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  const paper = dimensions(resume)
  const width = (paper.width * 96) / 25.4
  const height = (paper.height * 96) / 25.4
  const scale = usePreviewScale(ref, width) * zoom
  const pageCount = ats ? runs.length : count
  useEffect(() => {
    if (!ats) return
    let cancelled = false
    setError('')
    setRuns([])
    const timer = setTimeout(async () => {
      try {
        const { renderAtsPdf } = await import('../../utils/renderAtsPdf')
        const { runs } = await renderAtsPdf(resume)
        if (!cancelled) setRuns(runs)
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Unable to load preview')
      }
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [ats, resume])
  const pagesHeight = pageCount * (height + 24) - 24
  return (
    <div className="resume-preview-wrapper">
      <style>{'@page { size: ' + paper.width + 'mm ' + paper.height + 'mm; margin:0 }'}</style>
      <div className="resume-preview-header flex flex-wrap items-center gap-2">
        <div className="flex rounded-lg bg-slate-100 p-1" role="group" aria-label="Preview format">
          {['Designed', 'ATS'].map((label, i) => (
            <button
              type="button"
              key={label}
              onClick={() => setAts(!!i)}
              aria-pressed={ats === !!i}
              className={
                'rounded-md px-3 py-1.5 text-xs font-semibold ' +
                (ats === !!i ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600')
              }
            >
              {label}
            </button>
          ))}
        </div>
        <span className="ml-auto text-xs text-slate-600" aria-live="polite">
          {pageCount ? pageCount + (pageCount === 1 ? ' page' : ' pages') : ''}
        </span>
        <div className="flex items-center text-xs text-slate-700">
          <button
            type="button"
            aria-label="Zoom out"
            className="p-1.5 disabled:opacity-30"
            disabled={zoom <= 0.75}
            onClick={() => setZoom(zoom - 0.25)}
          >
            <Minus size={14} />
          </button>
          <button type="button" title="Fit to width" onClick={() => setZoom(1)}>
            {zoom === 1 ? 'Fit' : Math.round(zoom * 100) + '%'}
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            className="p-1.5 disabled:opacity-30"
            disabled={zoom >= 2.5}
            onClick={() => setZoom(zoom + 0.25)}
          >
            <Plus size={14} />
          </button>
        </div>
      </div>
      <div className="resume-preview-scroll" aria-label="Resume pages">
        <div ref={ref} className="resume-preview-viewport">
          {ats && !pageCount && (
            <p className="rounded-lg bg-white p-4 text-sm" role="status">
              {error || 'Preparing ATS preview…'}
            </p>
          )}
          <div
            className="resume-preview-scaler"
            style={{ width: width * scale, height: Math.max(0, pagesHeight * scale) }}
          >
            <div
              className="resume-pages-scaled"
              style={{ transform: 'scale(' + scale + ')', transformOrigin: 'top left', width }}
            >
              <div
                className={ats ? 'print-designed is-hidden' : 'print-designed'}
                aria-hidden={ats}
              >
                <DesignedPages resume={resume} onCount={setCount} />
              </div>
              {ats && (
                <div className="ats-pages">
                  {runs.map((page, i) => (
                    <div key={i} className="ats-sheet" style={{ width, height }}>
                      {page.map((r, j) => (
                        <span
                          key={j}
                          style={{
                            position: 'absolute',
                            left: r.x + 'mm',
                            top: r.y + 'mm',
                            fontFamily: r.face === 'sc' ? 'Resume SC' : 'Resume Sans',
                            fontWeight: r.face === 'bold' ? 700 : 400,
                            fontSize: r.size + 'pt',
                            transform: 'translateY(-.89em)',
                            lineHeight: 1,
                            whiteSpace: 'pre',
                          }}
                        >
                          {r.text}
                        </span>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
