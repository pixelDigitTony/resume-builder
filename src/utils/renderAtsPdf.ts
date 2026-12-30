import { jsPDF } from 'jspdf'
import regularUrl from '@expo-google-fonts/noto-sans/400Regular/NotoSans_400Regular.ttf?url'
import boldUrl from '@expo-google-fonts/noto-sans/700Bold/NotoSans_700Bold.ttf?url'
import chineseUrl from '@expo-google-fonts/noto-sans-sc/400Regular/NotoSansSC_400Regular.ttf?url'
import type { Resume } from '../types/resume'
import { content, dimensions, type Block } from './documentContent'
import { measureBlocks, paginateBlocks } from './paginateBlocks'
import { getResumePdfMetadata } from './pdfMetadata'

const fonts = { regular: regularUrl, bold: boldUrl, sc: chineseUrl }
type Face = keyof typeof fonts
const cache = new Map<Face, Promise<string>>()
async function fontFile(face: Face) {
  const res = await fetch(fonts[face])
  if (!res.ok) throw new Error('Unable to load the PDF font. Please retry.')
  const bytes = new Uint8Array(await res.arrayBuffer())
  let data = ''
  for (let i = 0; i < bytes.length; i += 32768)
    data += String.fromCharCode(...bytes.subarray(i, i + 32768))
  return btoa(data)
}
async function loadFont(pdf: jsPDF, face: Face) {
  if (!cache.has(face))
    cache.set(
      face,
      fontFile(face).catch((error) => {
        cache.delete(face)
        throw error
      }),
    )
  pdf.addFileToVFS(face + '.ttf', (await cache.get(face))!)
  pdf.addFont(face + '.ttf', face, 'normal')
  const meta = pdf.setFont(face, 'normal').getFont().metadata as unknown as {
    characterToGlyph: (code: number) => number
  }
  return (char: string) => char.length === 1 && !!meta.characterToGlyph(char.charCodeAt(0))
}
export interface Run {
  x: number
  y: number
  size: number
  face: Face
  text: string
}
type Part = { text: string; face: Face; width: number }
export async function renderAtsPdf(resume: Resume, letter = false) {
  const { width, height } = dimensions(resume)
  const pdf = new jsPDF({
    unit: 'mm',
    format: [width, height],
    compress: true,
    putOnlyUsedFonts: true,
  })
  pdf.setProperties(getResumePdfMetadata(resume))
  const [latin, bold] = await Promise.all([loadFont(pdf, 'regular'), loadFont(pdf, 'bold')])
  const blocks = content(resume, false, letter).main.map((b) => ({
    ...b,
    text: b.text.normalize('NFC').replace(/\r\n?/g, '\n').replace(/\t/g, ' '),
  }))
  const chars = new Set(blocks.flatMap((b) => Array.from(b.text)).filter((c) => c !== '\n'))
  const other = [...chars].filter((c) => !latin(c) || !bold(c))
  const sc = other.length ? await loadFont(pdf, 'sc') : () => false
  const missing = other.filter((c) => !sc(c))
  if (missing.length)
    throw new Error(
      'Unsupported PDF characters (' +
        missing.slice(0, 6).join(' ') +
        '). Use Print PDF or Word to preserve the text.',
    )
  const margin = 16
  const scale = resume.layout.size / 100
  const density = resume.layout.spacing / 100
  const limit = height - 2 * margin
  const widths = new Map<string, number>()
  function split(text: string, size: number, strong: boolean, max: number) {
    const lines: Part[][] = [[]]
    let used = 0
    const token = (char: string) => {
      const face: Face = (strong ? bold : latin)(char) ? (strong ? 'bold' : 'regular') : 'sc'
      const key = face + char
      if (!widths.has(key)) {
        pdf.setFont(face, 'normal').setFontSize(1)
        widths.set(key, pdf.getTextWidth(char))
      }
      return { face, text: char, width: widths.get(key)! * size }
    }
    for (const word of text.split(/(\n| +)/)) {
      if (!word) continue
      const parts = Array.from(word, token)
      if (word === '\n' || (used && used + parts.reduce((sum, p) => sum + p.width, 0) > max)) {
        lines.push([])
        used = 0
        if (!word.trim()) continue
      }
      for (const part of parts) {
        if (used + part.width > max) {
          lines.push([])
          used = 0
        }
        const last = lines.at(-1)!.at(-1)
        if (last?.face === part.face) {
          last.text += part.text
          last.width += part.width
        } else lines.at(-1)!.push(part)
        used += part.width
      }
    }
    return lines
  }
  function layout(b: Block) {
    const heading = b.kind === 'heading'
    const strong = ['name', 'heading', 'role'].includes(b.kind)
    const size =
      (b.kind === 'name'
        ? 19
        : b.kind === 'title'
          ? 12
          : strong
            ? 11
            : b.kind === 'contact'
              ? 9
              : 10) * scale
    const indent = b.kind === 'bullet' ? 5 : 0
    const line = size * 0.485 * density
    const gap =
      (heading ? 3 : b.kind === 'role' ? 1.5 : letter && b.kind === 'body' ? 3 : 0) * density
    const lines = split(
      heading ? b.text.toUpperCase() : b.text,
      size,
      strong,
      width - 2 * margin - indent,
    )
    return {
      size,
      indent,
      line,
      gap,
      lines,
      height: gap + lines.length * line + (heading ? 2.2 : 1) * density,
    }
  }
  const measure = (b: Block) => layout(b).height
  const rows = measureBlocks(blocks, limit - 48, measure)
  const pages = paginateBlocks(rows, limit, (text) => ({
    kind: 'role',
    text,
    height: measure({ kind: 'role', text }),
  }))
  const runs: Run[][] = []
  for (const [i, rows] of pages.entries()) {
    if (i) pdf.addPage([width, height])
    const page: Run[] = []
    runs.push(page)
    let y = margin
    function draw(run: Run) {
      pdf.setFont(run.face, 'normal').setFontSize(run.size)
      pdf.text(run.text, run.x, run.y)
      page.push(run)
    }
    for (const row of rows) {
      const { gap, line, lines, size, indent } = layout(row)
      const baseline = y + gap + size * 0.36
      if (indent) draw({ text: '-', x: margin, y: baseline, face: 'regular', size })
      for (const [index, parts] of lines.entries()) {
        let x = margin + indent
        for (const part of parts) {
          draw({ text: part.text, x, y: baseline + index * line, face: part.face, size })
          if (row.href)
            pdf.link(x, baseline + index * line - size * 0.33, part.width, line, { url: row.href })
          x += part.width
        }
      }
      y += row.height
    }
  }
  return { pdf, runs }
}
