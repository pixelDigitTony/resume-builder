import {
  BorderStyle,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  Packer,
  Paragraph,
  TabStopType,
  TextRun,
} from 'docx'
import type { Resume } from '../types/resume'
import { content, dimensions, type Block } from './documentContent'
import { downloadFile } from './download'

const FONT = 'Segoe UI'
const INK = '13253A'
const BODY = '23374A'
const DIM = '43586C'
const HAIR = 'BFD5D1'

function hexColor(color: string) {
  return color.replace(/^#/, '').toUpperCase() || '075F5B'
}

function editorialParagraph(row: Block, accent: string, rightTab: number, skillTab: number) {
  const baseRun = (
    text: string,
    opts: { size?: number; color?: string; bold?: boolean; break?: number; spacing?: number } = {},
  ) =>
    new TextRun({
      text,
      font: FONT,
      size: opts.size ?? 19,
      color: opts.color ?? BODY,
      bold: opts.bold ?? false,
      break: opts.break,
      characterSpacing: opts.spacing,
    })

  if (row.kind === 'name') {
    return new Paragraph({
      heading: HeadingLevel.TITLE,
      keepNext: true,
      spacing: { after: 40, line: 540 },
      children: [baseRun(row.text, { size: 46, color: INK, bold: true })],
    })
  }
  if (row.kind === 'title') {
    return new Paragraph({
      keepNext: true,
      spacing: { after: 90, line: 340 },
      children: [baseRun(row.text, { size: 26, color: accent, bold: true })],
    })
  }
  if (row.links) {
    const children: (TextRun | ExternalHyperlink)[] = []
    row.links.forEach((item, i) => {
      if (i) children.push(baseRun('\u2003\u2002', { size: 18, color: DIM }))
      if (item.href) {
        children.push(
          new ExternalHyperlink({
            link: item.href,
            children: [baseRun(item.label, { size: 18, color: accent })],
          }),
        )
      } else {
        children.push(baseRun(item.label, { size: 18, color: DIM }))
      }
    })
    return new Paragraph({
      keepNext: true,
      spacing: { after: 140, line: 270 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, space: 4, color: HAIR } },
      children,
    })
  }
  if (row.kind === 'heading') {
    return new Paragraph({
      heading: HeadingLevel.HEADING_1,
      keepNext: true,
      spacing: { before: 190, after: 75, line: 280 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 4, space: 3, color: HAIR } },
      children: [
        baseRun(row.text.toUpperCase(), { size: 19, color: accent, bold: true, spacing: 22 }),
      ],
    })
  }
  if (row.meta || row.secondary) {
    const isEdu = row.subkind === 'education'
    const children: TextRun[] = [
      baseRun(row.text, { size: isEdu ? 20 : 22, color: INK, bold: true }),
    ]
    if (row.secondary)
      children.push(baseRun('\u2003' + row.secondary, { size: isEdu ? 20 : 19, color: DIM }))
    if (row.meta)
      children.push(baseRun('\t' + row.meta, { size: isEdu ? 19 : 19, color: DIM, bold: true }))
    return new Paragraph({
      keepNext: row.keep,
      tabStops: [{ type: TabStopType.RIGHT, position: rightTab }],
      spacing: { before: isEdu ? 30 : 110, after: isEdu ? 45 : 20, line: 290 },
      children,
    })
  }
  if (row.subkind === 'company') {
    return new Paragraph({
      keepNext: row.keep,
      spacing: { after: 45, line: 270 },
      children: [baseRun(row.text, { size: 20, color: accent, bold: true })],
    })
  }
  if (row.label) {
    const inline = row.subkind === 'language'
    return new Paragraph({
      tabStops: inline ? undefined : [{ type: TabStopType.LEFT, position: skillTab }],
      spacing: { after: 35, line: 270 },
      children: [
        baseRun(row.label, { size: 19, color: INK, bold: true }),
        baseRun((inline ? '\u2003' : '\t') + row.text, { size: 19, color: BODY }),
      ],
    })
  }
  if (row.kind === 'bullet') {
    return new Paragraph({
      bullet: { level: 0 },
      spacing: { after: 55, line: 268 },
      children: row.text
        .split('\n')
        .map((line, i) => baseRun(line, { size: 19, color: BODY, break: i ? 1 : 0 })),
    })
  }
  if (row.href) {
    return new Paragraph({
      spacing: { after: 55, line: 268 },
      children: [
        new ExternalHyperlink({
          link: row.href,
          children: [baseRun(row.text, { size: 19, color: accent })],
        }),
      ],
    })
  }
  return new Paragraph({
    keepNext: row.keep,
    spacing: { after: 70, line: 276 },
    children: row.text
      .split('\n')
      .map((line, i) => baseRun(line, { size: 20, color: BODY, break: i ? 1 : 0 })),
  })
}

export function buildWordDocument(r: Resume, letter = false) {
  const { width, height } = dimensions(r)
  const twips = (mm: number) => Math.round((mm * 1440) / 25.4)
  const editorial = r.layout.style === 'editorial' && !letter
  const margin = editorial ? 780 : 980
  const rightTab = twips(width) - 2 * margin
  const skillTab = twips(38)
  const accent = hexColor(r.layout.accent)
  const paragraphs = editorial
    ? content(r, true, false)
        .main.filter((row) => row.kind !== 'photo')
        .map((row) => editorialParagraph(row, accent, rightTab, skillTab))
    : content(r, false, letter).main.map(
        (row) =>
          new Paragraph({
            heading:
              row.kind === 'name'
                ? HeadingLevel.TITLE
                : row.kind === 'heading'
                  ? HeadingLevel.HEADING_1
                  : undefined,
            keepNext: row.keep,
            spacing: { before: row.kind === 'heading' ? 200 : 0, after: 100 },
            bullet: row.kind === 'bullet' ? { level: 0 } : undefined,
            children: row.text
              .split('\n')
              .map(
                (text, i) =>
                  new TextRun({
                    text,
                    break: i ? 1 : 0,
                    bold: row.kind === 'role' || row.kind === 'name',
                    size: row.kind === 'name' ? 38 : row.kind === 'heading' ? 25 : 21,
                  }),
              ),
          }),
      )
  return new Document({
    creator: r.personal.fullName,
    sections: [
      {
        properties: {
          page: {
            size: { width: twips(width), height: twips(height) },
            margin: { top: editorial ? 620 : margin, bottom: editorial ? 600 : margin, left: margin, right: margin },
          },
        },
        children: paragraphs,
      },
    ],
  })
}

export async function exportWord(r: Resume, name: string, letter = false) {
  const doc = buildWordDocument(r, letter)
  downloadFile(await Packer.toBlob(doc), name + (letter ? '-cover-letter' : '') + '.docx')
}
