import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { Resume } from '../../types/resume'
import { content, dimensions, type Block } from '../../utils/documentContent'
import { measureBlocks, paginateBlocks, type Measured } from '../../utils/paginateBlocks'
import { SocialIcon } from '../../data/socialIcons'
import { MailIcon, PhoneIcon, MapPinIcon } from './SidebarIcons'
import { ProfilePhoto } from './ProfilePhoto'

function rowClassName(row: Block) {
  let cls = 'doc-row doc-' + row.kind
  if (row.subkind) cls += ' doc-' + row.subkind
  if (row.links) cls += ' doc-contact-bar'
  if (row.meta || row.secondary) cls += ' doc-split-row'
  if (row.label) cls += ' doc-labeled-row'
  return cls
}

function renderRow(row: Block, side: boolean, index: number) {
  const icons = { email: MailIcon, phone: PhoneIcon, location: MapPinIcon }
  const Icon = icons[row.icon as keyof typeof icons]
  if (row.links) {
    return (
      <div key={index} className={rowClassName(row)}>
        {row.links.map((item, i) =>
          item.href ? (
            <a key={i} href={item.href} target="_blank" rel="noopener noreferrer">
              {item.label}
            </a>
          ) : (
            <span key={i}>{item.label}</span>
          ),
        )}
      </div>
    )
  }
  if (row.meta || row.secondary) {
    return (
      <div key={index} className={rowClassName(row)}>
        <span className="doc-split-main">
          <span className="doc-primary">{row.text}</span>
          {row.secondary && <span className="doc-secondary">{row.secondary}</span>}
        </span>
        {row.meta && <span className="doc-meta">{row.meta}</span>}
      </div>
    )
  }
  if (row.label) {
    return (
      <div key={index} className={rowClassName(row)}>
        <span className="doc-row-label">{row.label}</span>
        <span className="doc-row-value">{row.text}</span>
      </div>
    )
  }
  const text =
    side && row.items ? row.items.map((value, i) => <span key={i}>{value}</span>) : row.text
  return (
    <div key={index} className={rowClassName(row)}>
      {side &&
        row.icon &&
        (typeof Icon === 'function' && Object.hasOwn(icons, row.icon) ? (
          <Icon />
        ) : (
          <SocialIcon name={row.icon} />
        ))}
      {row.kind === 'photo' ? (
        <ProfilePhoto photoUrl={row.text} fullName="" />
      ) : row.href ? (
        <a href={row.href} target="_blank" rel="noopener noreferrer">
          {text}
        </a>
      ) : (
        text
      )}
    </div>
  )
}

function layoutColumn(container: HTMLDivElement, blocks: Block[], limit: number, side: boolean) {
  const node = document.createElement('div')
  container.appendChild(node)
  const measure = (row: Block) => {
    node.className = rowClassName(row)
    if (row.kind === 'photo') {
      node.replaceChildren()
    } else if (row.links) {
      node.replaceChildren(
        ...row.links.map((item) => {
          const el = document.createElement(item.href ? 'a' : 'span')
          el.textContent = item.label
          return el
        }),
      )
    } else if (row.meta || row.secondary) {
      const main = document.createElement('span')
      main.className = 'doc-split-main'
      const primary = document.createElement('span')
      primary.className = 'doc-primary'
      primary.textContent = row.text
      main.appendChild(primary)
      if (row.secondary) {
        const sec = document.createElement('span')
        sec.className = 'doc-secondary'
        sec.textContent = row.secondary
        main.appendChild(sec)
      }
      const children: HTMLElement[] = [main]
      if (row.meta) {
        const meta = document.createElement('span')
        meta.className = 'doc-meta'
        meta.textContent = row.meta
        children.push(meta)
      }
      node.replaceChildren(...children)
    } else if (row.label) {
      const label = document.createElement('span')
      label.className = 'doc-row-label'
      label.textContent = row.label
      const value = document.createElement('span')
      value.className = 'doc-row-value'
      value.textContent = row.text
      node.replaceChildren(label, value)
    } else if (row.items && side) {
      node.replaceChildren(
        ...row.items.map((value) => {
          const span = document.createElement('span')
          span.textContent = value
          return span
        }),
      )
    } else {
      node.textContent = row.text
    }
    // The preview is scaled to its viewport. Measure the untransformed paper
    // height so typing or changing zoom never changes which rows fit on a page.
    return Math.ceil(Number.parseFloat(getComputedStyle(node).height))
  }
  try {
    // Leave room for a heading and a continuation caption on split paragraphs.
    const measured = measureBlocks(blocks, limit - 140, measure)
    return paginateBlocks(measured, limit, (text) => ({
      kind: 'role',
      text,
      height: measure({ kind: 'role', text }),
    }))
  } finally {
    node.remove()
  }
}

export function DesignedPages({
  resume,
  onCount,
}: {
  resume: Resume
  onCount: (n: number) => void
}) {
  const mainRef = useRef<HTMLDivElement>(null)
  const sideRef = useRef<HTMLDivElement>(null)
  const [pages, setPages] = useState<{ main: Measured[]; side: Measured[] }[]>([])
  const blocks = useMemo(() => content(resume, true), [resume])
  const { width, height } = dimensions(resume)
  const { style, accent, size, spacing } = resume.layout
  const columns = style === 'classic'
  const editorial = style === 'editorial'
  const css = {
    '--page-width': width + 'mm',
    '--page-height': height + 'mm',
    '--accent': accent,
    '--density': (spacing / 100) * (style === 'compact' ? 0.85 : editorial ? 0.9 : 1),
    '--doc-size': (size / 100) * (style === 'compact' ? 13 : editorial ? 13.4 : 14) + 'px',
  } as CSSProperties
  useLayoutEffect(() => {
    if (!mainRef.current || !sideRef.current) return
    const limit = (height * 96) / 25.4 - (editorial ? 72 : 80)
    const mains = layoutColumn(mainRef.current, blocks.main, limit, false)
    const sides = layoutColumn(sideRef.current, blocks.sidebar, limit, true)
    const count = Math.max(mains.length, sides.length)
    setPages(
      Array.from({ length: count }, (_, i) => ({ main: mains[i] ?? [], side: sides[i] ?? [] })),
    )
    onCount(count)
  }, [blocks, width, height, editorial, onCount])
  return (
    <div
      id="resume-preview"
      className={
        'resume-pages-stack ' +
        (columns ? 'two-columns' : 'single-column') +
        (editorial ? ' editorial' : '')
      }
      style={css}
    >
      <div className="resume-measure" aria-hidden="true">
        <div ref={mainRef} className="doc-column doc-main" />
        <div ref={sideRef} className="doc-column doc-sidebar" />
      </div>
      {pages.map((page, index) => (
        <div key={index} className="resume-page" data-page={index + 1}>
          <div className="doc-column doc-main">
            {page.main.map((row, i) => renderRow(row, false, i))}
          </div>
          {columns && (
            <aside className="doc-column doc-sidebar">
              {page.side.map((row, i) => renderRow(row, true, i))}
            </aside>
          )}
          {(!editorial || pages.length > 1) && (
            <div className="doc-footer">
              Page {index + 1} of {pages.length}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
