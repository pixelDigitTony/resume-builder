// @vitest-environment jsdom
import { DesignedPages } from '../src/components/preview/DesignedPages'
import { normalizeResume } from '../src/utils/normalizeResume'
import { afterEach, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { ResumeProvider, useResume } from '../src/context/ResumeContext'
import { WORKSPACE_KEY } from '../src/utils/storageMigrations'
import { PhotoCropModal } from '../src/components/editor/PhotoCropModal'
import { CommaSeparatedInput } from '../src/components/editor/CommaSeparatedInput'
import * as photo from '../src/utils/photoCrop'
import { DEFAULT_PHOTO_CROP } from '../src/types/resume'
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  localStorage.clear()
})
it('restores edits after switching, duplicating, undoing and reloading', () => {
  const { result, unmount } = renderHook(() => useResume(), { wrapper: ResumeProvider })
  act(() => result.current.updateSummary('Master'))
  act(() => result.current.createTemplate({ name: 'Version' }))
  const id = result.current.activeTemplateId
  act(() => result.current.updateSummary('Draft'))
  act(() => result.current.loadTemplate(''))
  expect(result.current.resume.summary).toBe('Master')
  act(() => result.current.loadTemplate(id))
  act(() => result.current.duplicateTemplate(id))
  expect(result.current.resume.summary).toBe('Draft')
  act(() => result.current.resetResume())
  act(() => result.current.undo())
  expect(result.current.resume.summary).toBe('Draft')
  act(() => result.current.redo())
  expect(result.current.resume.summary).toBe('')
  act(() => result.current.undo())
  unmount()
  const reopened = renderHook(() => useResume(), { wrapper: ResumeProvider })
  expect(reopened.result.current.resume.summary).toBe('Draft')
})
it('does not replace unreadable data on startup', () => {
  localStorage.setItem(WORKSPACE_KEY, 'bad data')
  const { result } = renderHook(() => useResume(), { wrapper: ResumeProvider })
  expect(result.current.status).toBe('blocked')
  expect(localStorage.getItem(WORKSPACE_KEY)).toBe('bad data')
})
it('signals failed writes and allows retrying', () => {
  const { result } = renderHook(() => useResume(), { wrapper: ResumeProvider })
  const fail = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('Quota')
  })
  act(() => result.current.updateSummary('Unsaved'))
  expect(result.current.status).toBe('failed')
  fail.mockRestore()
  act(() => result.current.retrySave())
  expect(result.current.status).toBe('saved')
  expect(localStorage.getItem(WORKSPACE_KEY)).toContain('Unsaved')
})
it('preserves newer changes from another tab', () => {
  const { result } = renderHook(() => useResume(), { wrapper: ResumeProvider })
  localStorage.setItem(WORKSPACE_KEY, 'newer')
  act(() => result.current.updateSummary('Unsaved'))
  expect(result.current.status).toBe('conflict')
  expect(localStorage.getItem(WORKSPACE_KEY)).toBe('newer')
})
it('commits lists during typing without removing trailing separators', () => {
  const commit = vi.fn()
  render(<CommaSeparatedInput values={[]} onCommit={commit} />)
  const field = screen.getByRole('textbox') as HTMLInputElement
  fireEvent.focus(field)
  fireEvent.change(field, { target: { value: 'Go, C#, ' } })
  expect(commit).toHaveBeenCalledWith(['Go', 'C#'])
  expect(field.value).toBe('Go, C#, ')
})
it('loads the crop source once through zoom changes', async () => {
  const load = vi.spyOn(photo, 'loadImage').mockResolvedValue(new Image())
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  await act(async () => {
    render(
      <PhotoCropModal
        sourceUrl="test"
        initialCrop={DEFAULT_PHOTO_CROP}
        onApply={vi.fn()}
        onClose={vi.fn()}
      />,
    )
  })
  fireEvent.change(screen.getByRole('slider'), { target: { value: '1.5' } })
  expect(load).toHaveBeenCalledTimes(1)
})

it('edits independent lists on the current version without stale writes', () => {
  const { result } = renderHook(() => useResume(), { wrapper: ResumeProvider })
  act(() => {
    result.current.addExperience()
    result.current.addProject()
    result.current.addSkillGroup()
    result.current.addStandardLink('github')
    result.current.addHighlight()
  })
  const role = result.current.resume.experience[0].id
  const project = result.current.resume.projects[0].id
  act(() => {
    result.current.updateExperienceBullet(role, 0, 'First')
    result.current.addExperienceBullet(role)
    result.current.updateExperienceBullet(role, 1, 'Second')
    result.current.removeExperienceBullet(role, 0)
    result.current.updateProjectBullet(project, 0, 'Demo')
    result.current.updateHighlight(0, 'Highlight')
  })
  expect(result.current.resume.experience[0].bullets).toEqual(['Second'])
  expect(result.current.resume.projects[0].bullets).toEqual(['Demo'])
  expect(result.current.visible.skillGroups).toEqual([])
  expect(result.current.resume.highlights).toEqual(['Highlight'])
  expect(result.current.resume.standardLinks).toContain('github')
})

it('keeps the right bullet private when a preceding bullet is removed', () => {
  const { result } = renderHook(() => useResume(), { wrapper: ResumeProvider })
  act(() => result.current.addProject())
  const id = result.current.resume.projects[0].id
  act(() => {
    result.current.updateProject(id, {
      name: 'Demo',
      bullets: ['remove', 'private', 'public'],
      hiddenBullets: [false, true, false],
    })
    result.current.removeProjectBullet(id, 0)
  })
  expect(result.current.visible.projects[0].bullets).toEqual(['public'])
  expect(result.current.resume.projects[0].bullets).toEqual(['private', 'public'])
})

it('paginates using paper dimensions even when the preview is scaled on a phone', () => {
  const resume = normalizeResume({
    personal: { fullName: 'Sample' },
    highlights: Array.from({ length: 24 }, (_, i) => 'Item ' + i),
  })
  const onCount = vi.fn()
  // A 50px line only occupies 20px in a preview scaled to 40%.
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 100, 20),
  )
  vi.spyOn(window, 'getComputedStyle').mockReturnValue({ height: '50px' } as CSSStyleDeclaration)
  const { container } = render(<DesignedPages resume={resume} onCount={onCount} />)
  expect(onCount).toHaveBeenCalledWith(2)
  expect(container.querySelectorAll('.resume-page .doc-bullet')).toHaveLength(24)
})

it('renders the editorial template with inline contact links, split dates, skills grid and no single-page footer', () => {
  const resume = normalizeResume({
    personal: {
      fullName: 'Alex Rivera',
      title: 'Full Stack Developer',
      location: 'Manila, Philippines',
      email: 'alex@example.test',
      linkedin: 'https://linkedin.com/in/example',
    },
    standardLinks: ['linkedin'],
    summary: '4+ years building SaaS platforms.',
    experience: [
      {
        title: 'Full Stack Developer',
        company: 'Acme Corp',
        startDate: 'Aug 2023',
        endDate: 'Present',
        bullets: ['Cut load time by 90%.'],
      },
    ],
    skillGroups: [{ label: 'Frontend', skills: ['React', 'TypeScript'] }],
    educations: [{ degree: 'BSIT', institution: 'Example University', graduationYear: '2021' }],
    languages: ['English', 'Tagalog'],
    layout: {
      style: 'editorial',
      order: ['summary', 'experience', 'skills', 'education', 'languages'],
      hidePhoto: true,
    },
  })
  const onCount = vi.fn()
  vi.spyOn(window, 'getComputedStyle').mockReturnValue({ height: '24px' } as CSSStyleDeclaration)
  const { container } = render(<DesignedPages resume={resume} onCount={onCount} />)
  expect(onCount).toHaveBeenCalledWith(1)
  expect(container.querySelector('#resume-preview')?.className).toContain('editorial')
  expect(container.querySelector('.doc-contact-bar a')?.textContent).toBe('alex@example.test')
  expect(container.querySelector('.doc-meta')?.textContent).toBe('Aug 2023 – Present')
  expect(container.querySelector('.doc-row-label')?.textContent).toBe('Frontend')
  expect(container.querySelector('.doc-footer')).toBeNull()
})
