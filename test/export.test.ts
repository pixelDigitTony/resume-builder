import { afterEach, expect, it, vi } from 'vitest'
import { readFile } from 'node:fs/promises'
import { normalizeResume } from '../src/utils/normalizeResume'
import { renderAtsPdf } from '../src/utils/renderAtsPdf'
import { dimensions } from '../src/utils/documentContent'

afterEach(() => vi.unstubAllGlobals())
function localFonts() {
  vi.stubGlobal('fetch', async (url: string) => {
    const name = url.split('/').at(-1)!
    const family = name.includes('SansSC') ? 'noto-sans-sc' : 'noto-sans'
    const folder = name.includes('700Bold') ? '700Bold' : '400Regular'
    const bytes = await readFile(
      'node_modules/@expo-google-fonts/' + family + '/' + folder + '/' + name,
    )
    return new Response(bytes)
  })
}
it('renders mixed-language names, uses the selected paper size and keeps long content in bounds', async () => {
  localFonts()
  const r = normalizeResume({
    personal: { fullName: 'Zoë Łukasz 李明' },
    layout: { paper: 'letter' },
    summary: 'Example '.repeat(1400) + 'LastWord',
  })
  const { pdf, runs } = await renderAtsPdf(r)
  const { width, height } = dimensions(r)
  expect(pdf.internal.pageSize.getWidth()).toBeCloseTo(width)
  expect(pdf.getNumberOfPages()).toBe(runs.length)
  expect(runs.length).toBeGreaterThan(1)
  const text = runs
    .flat()
    .map((run) => run.text)
    .join('')
  expect(text).toContain('Zoë Łukasz 李明')
  expect(text.match(/Example/g)).toHaveLength(1400)
  expect(text.endsWith('LastWord')).toBe(true)
  expect(runs.flat().every((run) => run.y < height && run.x < width)).toBe(true)
  expect(pdf.output('arraybuffer').byteLength).toBeGreaterThan(1000)
}, 15000)
it('rejects unsupported glyphs instead of silently garbling them', async () => {
  localFonts()
  await expect(
    renderAtsPdf(normalizeResume({ personal: { fullName: 'Hello 🌍' } })),
  ).rejects.toThrow('Unsupported PDF characters')
})
