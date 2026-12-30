import { Document, Paragraph, TextRun, Packer, HeadingLevel } from 'docx'
import type { Resume } from '../types/resume'
import { content, dimensions } from './documentContent'
import { downloadFile } from './download'
export async function exportWord(r: Resume, name: string, letter = false) {
  const { width, height } = dimensions(r)
  const twips = (mm: number) => Math.round((mm * 1440) / 25.4)
  const paragraphs = content(r, false, letter).main.map(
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
  const doc = new Document({
    creator: r.personal.fullName,
    sections: [
      {
        properties: {
          page: {
            size: { width: twips(width), height: twips(height) },
            margin: { top: 980, bottom: 980, left: 980, right: 980 },
          },
        },
        children: paragraphs,
      },
    ],
  })
  downloadFile(await Packer.toBlob(doc), name + (letter ? '-cover-letter' : '') + '.docx')
}
