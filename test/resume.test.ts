import { describe, it, expect } from 'vitest'
import { analyzeResume } from '../src/utils/analyzeResume'
import { normalizeResume, visibleResume } from '../src/utils/normalizeResume'
import {
  addVersion,
  currentResume,
  editCurrent,
  emptyWorkspace,
  mergeBackup,
  parseWorkspace,
  readWorkspace,
  serializeWorkspace,
} from '../src/utils/storageMigrations'
import { content, plainText } from '../src/utils/documentContent'
import { measureBlocks, paginateBlocks } from '../src/utils/paginateBlocks'
import { preparePdfBytes, readResumeFromPdfBytes } from '../src/utils/portableResumePdf'

const resume = normalizeResume({
  personal: { fullName: 'Alex', email: 'sample@example.test', title: 'Product manager' },
  education: { degree: 'BS', institution: 'Example' },
})
describe('versions and migration', () => {
  it('retains the active v3 draft and its saved snapshot', () => {
    const data: Record<string, unknown> = {
      'resume-builder-data': { ...resume, summary: 'New edit' },
      'resume-builder-templates': [{ id: 'old', name: 'Old', resume }],
      'resume-builder-active-template': 'old',
    }
    const w = readWorkspace({
      getItem: (key) =>
        key in data ? JSON.stringify({ schemaVersion: 3, data: data[key] }) : null,
    })
    expect(currentResume(w).summary).toBe('New edit')
    expect(w.master.summary).toBe('')
    expect(w.master.educations[0].degree).toBe('BS')
  })
  it('preserves current edits and keeps the master independent', () => {
    const w = addVersion({ ...emptyWorkspace, master: resume }, resume, 'Acme')
    const edited = editCurrent(w, { ...resume, summary: 'Change' })
    const restored = parseWorkspace(serializeWorkspace(edited))
    expect(restored.master.summary).toBe('')
    expect(currentResume(restored).summary).toBe('Change')
    const merged = mergeBackup(edited, restored)
    expect(merged.templates).toHaveLength(3)
    expect(new Set(merged.templates.map((t) => t.id)).size).toBe(3)
    expect(currentResume(merged).summary).toBe('Change')
  })
  it('deduplicates photos and can omit them from backups', () => {
    const withPhoto = normalizeResume({ personal: { photoUrl: 'data:image/png;base64,abc' } })
    const w = addVersion({ ...emptyWorkspace, master: withPhoto }, withPhoto, 'Copy')
    const raw = serializeWorkspace(w)
    expect(JSON.parse(raw).photos).toHaveLength(1)
    expect(parseWorkspace(raw).master.personal.photoUrl).toBe(withPhoto.personal.photoUrl)
    expect(serializeWorkspace(w, false)).not.toContain('data:image')
  })
  it('rejects damaged or newer backups', () => {
    for (const s of [
      '{',
      '{}',
      '{"schemaVersion":999}',
      '{"schemaVersion":4,"workspace":{},"photos":[]}',
    ])
      expect(() => parseWorkspace(s)).toThrow()
  })
  it('repairs invalid arrays, duplicate ids and missing properties', () => {
    const r = normalizeResume({
      experience: [{ id: 'same' }, null, { id: 'same', bullets: 'invalid' }],
      projects: [{}],
      education: {},
      personal: { fullName: 45 },
      skills: 'oops',
      summary: {},
    })
    expect(() => analyzeResume(r)).not.toThrow()
    expect(r.experience[0].bullets).toEqual([])
    expect(r.experience[0].id).not.toBe(r.experience[1].id)
    expect(r.educations).toEqual([])
  })
})
describe('readiness and privacy', () => {
  it('distinguishes required details from optional advice', () => {
    expect(analyzeResume(normalizeResume({})).score).toBe(0)
    expect(analyzeResume(resume).score).toBe(100)
    const r = normalizeResume({
      ...resume,
      personal: { email: 'broken' },
      experience: [{ title: 'Test', bullets: [] }],
    })
    expect(analyzeResume(r).findings.map((f) => f.id)).toEqual(
      expect.arrayContaining(['name', 'title', 'email', 'roles']),
    )
  })
  it('counts short skills and programming language punctuation', () => {
    const match = analyzeResume({ ...resume, summary: 'React SQL' }, 'Go C# AI UI UX QA React SQL')
    expect(match.keywordScore).toBe(25)
    expect(match.missingKeywords).toEqual(
      expect.arrayContaining(['go', 'c#', 'ai', 'ux', 'ui', 'qa']),
    )
    expect(analyzeResume({ ...resume, summary: 'C++ R .NET' }, 'C++ R .NET').keywordScore).toBe(100)
  })
  it('excludes empty sections and private content from text, analysis and editable exports', () => {
    const r = visibleResume(
      normalizeResume({
        personal: { photoUrl: 'private' },
        letter: 'private',
        summary: 'private',
        layout: { hidden: ['summary'], hidePhoto: true },
        experience: [{}, { hidden: true, title: 'private' }],
        projects: [{ name: 'public' }],
        skillGroups: [{ label: 'New Group' }],
      }),
    )
    expect(
      content(r)
        .main.filter((b) => b.kind === 'heading')
        .map((b) => b.text),
    ).toEqual(['Projects'])
    expect(plainText(r)).not.toContain('private')
    expect(analyzeResume(r, 'private').keywordScore).toBe(0)
    const raw = new Uint8Array([1, 2, 3])
    expect(preparePdfBytes(raw)).toBe(raw)
    expect(() => readResumeFromPdfBytes(raw)).toThrow()
    const restored = readResumeFromPdfBytes(preparePdfBytes(raw, r))
    expect(JSON.stringify(restored)).not.toContain('private')
    expect(restored.projects[0].name).toBe('public')
  })
})
describe('page boundaries', () => {
  const repeat = (text: string) => ({ text, height: 10, kind: 'role' as const })
  it('keeps a section heading, role and first bullet together', () => {
    const pages = paginateBlocks(
      [
        { kind: 'body', text: 'intro', height: 78 },
        { kind: 'heading', text: 'Projects', height: 10, keep: true },
        { kind: 'role', text: 'Report builder', height: 10, keep: true },
        { kind: 'bullet', text: 'Built reports', height: 16 },
      ],
      100,
      repeat,
    )
    expect(pages[1].map((b) => b.kind)).toEqual(['heading', 'role', 'bullet'])
  })
  it('splits oversized paragraphs without losing content', () => {
    const text = 'Documentation '.repeat(1000) + 'End'
    const rows = measureBlocks([{ kind: 'body', text }], 80, (b) => b.text.length)
    const pages = paginateBlocks(rows, 100, repeat)
    expect(
      pages
        .flat()
        .map((b) => b.text)
        .join(' '),
    ).toBe(text)
    expect(pages.every((p) => p.reduce((sum, b) => sum + b.height, 0) <= 100)).toBe(true)
  })
  it('includes the role heading on a continuation page', () => {
    const pages = paginateBlocks(
      [1, 2].map((n) => ({
        kind: 'bullet',
        text: String(n),
        height: 60,
        continuation: 'Engineer',
      })),
      100,
      repeat,
    )
    expect(pages[1][0].text).toBe('Engineer (continued)')
  })
})
describe('editorial layout template', () => {
  it('preserves editorial layout style and shapes structured blocks for designed output', () => {
    const ed = normalizeResume({
      personal: {
        fullName: 'Anthony Joshua T. Uy',
        title: 'Full Stack Developer',
        location: 'Davao City, Philippines',
        email: 'sample@example.test',
        phone: '+63 947 596 3451',
        linkedin: 'https://www.linkedin.com/in/example/',
        github: 'https://github.com/example',
      },
      standardLinks: ['linkedin', 'github'],
      summary: '4+ years building payroll and ERP software.',
      experience: [
        {
          title: 'Full Stack Developer',
          company: 'Sparkle Star International Corporation',
          location: 'Davao City, Philippines',
          startDate: 'Aug 2023',
          endDate: 'Present',
          bullets: ['Cut payroll processing time.'],
        },
      ],
      skillGroups: [{ label: 'Frontend', skills: ['React', 'TypeScript'] }],
      educations: [
        {
          degree: 'BS in Information Technology',
          institution: 'Ateneo de Davao University',
          location: 'Davao City',
          graduationYear: '2021',
        },
      ],
      languages: ['English', 'Tagalog'],
      layout: {
        style: 'editorial',
        order: ['summary', 'experience', 'skills', 'education', 'languages'],
      },
    })
    expect(ed.layout.style).toBe('editorial')
    const blocks = content(ed, true).main
    expect(blocks.find((b) => b.kind === 'contact')?.links?.map((l) => l.label)).toEqual([
      'Davao City, Philippines',
      'sample@example.test',
      '+63 947 596 3451',
      'LinkedIn',
      'GitHub',
    ])
    const headings = blocks.filter((b) => b.kind === 'heading').map((b) => b.text)
    expect(headings).toEqual(['Experience', 'Technical skills', 'Education & languages'])
    const role = blocks.find((b) => b.kind === 'role' && b.subkind !== 'education')
    expect(role?.meta).toBe('Aug 2023 – Present')
    const company = blocks.find((b) => b.subkind === 'company')
    expect(company?.text).toBe('Sparkle Star International Corporation')
    const skill = blocks.find((b) => b.kind === 'skills' && b.subkind !== 'language')
    expect(skill?.label).toBe('Frontend')
    expect(skill?.text).toBe('React, TypeScript')
    const edu = blocks.find((b) => b.subkind === 'education')
    expect(edu?.secondary).toBe('Ateneo de Davao University')
    expect(edu?.meta).toBe('2021')
  })
})
