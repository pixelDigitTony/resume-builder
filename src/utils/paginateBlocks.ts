import type { Block } from './documentContent'

export interface Measured extends Block {
  height: number
}
export function paginateBlocks(
  blocks: Measured[],
  limit: number,
  continued: (title: string) => Measured,
) {
  const pages: Measured[][] = [[]]
  let used = 0
  for (let i = 0; i < blocks.length; i++) {
    const row = blocks[i]
    let required = row.height
    for (let j = i; blocks[j]?.keep && blocks[j + 1]; j++) required += blocks[j + 1].height
    if (used > 0 && (used + row.height > limit || (required <= limit && used + required > limit))) {
      pages.push([])
      used = 0
      if (row.continuation && blocks[i - 1]?.continuation === row.continuation) {
        const caption = continued(row.continuation + ' (continued)')
        if (caption.height + row.height <= limit) {
          pages.at(-1)!.push(caption)
          used += caption.height
        }
      }
    }
    pages.at(-1)!.push(row)
    used += row.height
  }
  return pages
}

// Exceptionally long paragraphs are split into measurable chunks. The normal
// path measures one block, preserving a complete bullet wherever possible.
export function measureBlocks(blocks: Block[], limit: number, measure: (block: Block) => number) {
  const result: Measured[] = []
  for (const original of blocks) {
    let row = original
    let height = measure(row)
    if (height > limit && row.items) {
      row = { ...row, items: undefined }
      height = measure(row)
    }
    while (height > limit && row.text.length > 1 && row.kind !== 'photo') {
      let low = 1,
        high = row.text.length
      while (low < high) {
        const mid = Math.ceil((low + high) / 2)
        if (measure({ ...row, text: row.text.slice(0, mid) }) <= limit) low = mid
        else high = mid - 1
      }
      const space = row.text.lastIndexOf(' ', low)
      if (space > low * 0.75) low = space
      if (low > 1 && /[\uD800-\uDBFF]/.test(row.text[low - 1])) low--
      const first = { ...row, text: row.text.slice(0, low).trimEnd(), keep: false }
      result.push({ ...first, height: measure(first) })
      row = {
        ...row,
        text: row.text.slice(low).trimStart(),
        kind: row.kind === 'bullet' ? 'body' : row.kind,
      }
      height = measure(row)
    }
    if (height > 0) result.push({ ...row, height })
  }
  return result
}
