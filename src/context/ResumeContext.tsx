import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { defaultResume } from '../data/defaultResume'
import { useWorkspace } from '../hooks/useWorkspace'
import {
  currentResume,
  editCurrent,
  addVersion,
  mergeBackup,
  type Workspace,
} from '../utils/storageMigrations'
import { safeName } from '../utils/download'
import { normalizeResume, visibleResume } from '../utils/normalizeResume'
import type {
  CustomLink,
  Experience,
  Project,
  Resume,
  ResumeTemplate,
  SkillGroup,
  StandardLinkType,
} from '../types/resume'

function updateEntry<T extends { id: string }>(items: T[], id: string, patch: Partial<T>): T[] {
  return items.map((item) => (item.id === id ? { ...item, ...patch } : item))
}

function updateBullets<T extends Experience | Project>(
  items: T[],
  id: string,
  edit: (bullets: string[]) => string[],
  removed?: number,
): T[] {
  return items.map((item) =>
    item.id === id
      ? {
          ...item,
          bullets: edit(item.bullets),
          hiddenBullets: item.hiddenBullets?.filter((_, i) => i !== removed),
        }
      : item,
  )
}
const replaceAt = (index: number, value: string) => (items: string[]) =>
  items.map((item, i) => (i === index ? value : item))
const removeAt = (index: number) => (items: string[]) => items.filter((_, i) => i !== index)
const appendBlank = (items: string[]) => [...items, '']

interface ResumeContextValue extends Omit<ReturnType<typeof useWorkspace>, 'change'> {
  setMasterPosting: (posting: string) => void
  visible: Resume
  patchResume: (data: Partial<Resume>) => void
  restoreBackup: (backup: Workspace, merge: boolean) => void
  exportName: string
  resume: Resume
  templates: ResumeTemplate[]
  activeTemplateId: string
  updatePersonal: (data: Partial<Resume['personal']>) => void
  updateSummary: (summary: string) => void
  addHighlight: () => void
  updateHighlight: (index: number, value: string) => void
  removeHighlight: (index: number) => void
  setLanguages: (languages: string[]) => void
  addExperience: () => void
  removeExperience: (id: string) => void
  updateExperience: (id: string, data: Partial<Experience>) => void
  addExperienceBullet: (id: string) => void
  updateExperienceBullet: (id: string, index: number, value: string) => void
  removeExperienceBullet: (id: string, index: number) => void
  addProject: () => void
  removeProject: (id: string) => void
  updateProject: (id: string, data: Partial<Project>) => void
  addProjectBullet: (id: string) => void
  updateProjectBullet: (id: string, index: number, value: string) => void
  removeProjectBullet: (id: string, index: number) => void
  addSkillGroup: () => void
  removeSkillGroup: (id: string) => void
  updateSkillGroup: (id: string, data: Partial<SkillGroup>) => void
  addStandardLink: (type: StandardLinkType) => void
  removeStandardLink: (type: StandardLinkType) => void
  addCustomLink: () => void
  removeCustomLink: (id: string) => void
  updateCustomLink: (id: string, data: Partial<CustomLink>) => void
  createTemplate: (data: {
    name: string
    targetRole?: string
    jobPosting?: string
    master?: boolean
  }) => void
  loadTemplate: (id: string) => void
  duplicateTemplate: (id: string) => void
  deleteTemplate: (id: string) => void
  updateTemplateMeta: (
    id: string,
    data: Partial<Pick<ResumeTemplate, 'name' | 'targetRole' | 'jobPosting'>>,
  ) => void
  importResume: (resume: Resume) => void
  resetResume: () => void
}

const ResumeContext = createContext<ResumeContextValue | null>(null)

export function ResumeProvider({ children }: { children: ReactNode }) {
  const { change, ...actions } = useWorkspace()
  const { workspace } = actions
  const { templates, activeId: activeTemplateId } = workspace
  const resume = currentResume(workspace)
  const visible = useMemo(() => visibleResume(resume), [resume])
  const active = templates.find((t) => t.id === activeTemplateId)
  const edit = (patch: (r: Resume) => Partial<Resume>) =>
    change((w) => {
      const current = currentResume(w)
      return editCurrent(w, { ...current, ...patch(current) })
    })
  const value: ResumeContextValue = {
    ...actions,
    resume,
    visible,
    templates,
    activeTemplateId,
    exportName: safeName([resume.personal.fullName, active?.name].filter(Boolean).join('-')),
    setMasterPosting: (masterPosting) => change((w) => ({ ...w, masterPosting })),
    patchResume: (data) => edit(() => data),
    restoreBackup: (backup, merge) => change((w) => (merge ? mergeBackup(w, backup) : backup)),

    updatePersonal: (data) => edit((r) => ({ personal: { ...r.personal, ...data } })),
    updateSummary: (summary) => edit(() => ({ summary })),
    addHighlight: () => edit((r) => ({ highlights: appendBlank(r.highlights) })),
    removeHighlight: (index) => edit((r) => ({ highlights: removeAt(index)(r.highlights) })),
    updateHighlight: (index, text) =>
      edit((r) => ({ highlights: replaceAt(index, text)(r.highlights) })),
    setLanguages: (languages) => edit(() => ({ languages })),
    addExperience: () =>
      edit((r) => ({
        experience: [
          ...r.experience,
          {
            id: crypto.randomUUID(),
            company: '',
            location: '',
            title: '',
            startDate: '',
            endDate: '',
            bullets: [''],
          },
        ],
      })),
    removeExperience: (id) =>
      edit((r) => ({ experience: r.experience.filter((j) => j.id !== id) })),
    updateExperience: (id, data) =>
      edit((r) => ({ experience: updateEntry(r.experience, id, data) })),
    addExperienceBullet: (id) =>
      edit((r) => ({ experience: updateBullets(r.experience, id, appendBlank) })),
    updateExperienceBullet: (id, index, text) =>
      edit((r) => ({ experience: updateBullets(r.experience, id, replaceAt(index, text)) })),
    removeExperienceBullet: (id, index) =>
      edit((r) => ({ experience: updateBullets(r.experience, id, removeAt(index), index) })),
    addProject: () =>
      edit((r) => ({
        projects: [
          ...r.projects,
          {
            id: crypto.randomUUID(),
            name: '',
            url: '',
            description: '',
            technologies: [],
            bullets: [''],
          },
        ],
      })),
    removeProject: (id) => edit((r) => ({ projects: r.projects.filter((p) => p.id !== id) })),
    updateProject: (id, data) => edit((r) => ({ projects: updateEntry(r.projects, id, data) })),
    addProjectBullet: (id) =>
      edit((r) => ({ projects: updateBullets(r.projects, id, appendBlank) })),
    updateProjectBullet: (id, index, text) =>
      edit((r) => ({ projects: updateBullets(r.projects, id, replaceAt(index, text)) })),
    removeProjectBullet: (id, index) =>
      edit((r) => ({ projects: updateBullets(r.projects, id, removeAt(index), index) })),
    addSkillGroup: () =>
      edit((r) => ({
        skillGroups: [...r.skillGroups, { id: crypto.randomUUID(), label: '', skills: [] }],
      })),
    removeSkillGroup: (id) =>
      edit((r) => ({ skillGroups: r.skillGroups.filter((g) => g.id !== id) })),
    updateSkillGroup: (id, data) =>
      edit((r) => ({ skillGroups: updateEntry(r.skillGroups, id, data) })),
    addStandardLink: (key) =>
      edit((r) => ({ standardLinks: [...new Set([...r.standardLinks, key])] })),
    removeStandardLink: (key) =>
      edit((r) => ({
        standardLinks: r.standardLinks.filter((item) => item !== key),
        personal: { ...r.personal, [key]: '' },
      })),
    addCustomLink: () =>
      edit((r) => ({
        customLinks: [
          ...r.customLinks,
          { id: crypto.randomUUID(), label: '', url: '', icon: 'globe' },
        ],
      })),
    removeCustomLink: (id) =>
      edit((r) => ({ customLinks: r.customLinks.filter((l) => l.id !== id) })),
    updateCustomLink: (id, data) =>
      edit((r) => ({ customLinks: updateEntry(r.customLinks, id, data) })),
    createTemplate: ({ name, targetRole, jobPosting, master }) =>
      change((w) =>
        addVersion(w, master ? w.master : currentResume(w), name, targetRole, jobPosting),
      ),
    loadTemplate: (id) => change((w) => ({ ...w, activeId: id })),
    duplicateTemplate: (id) =>
      change((w) => {
        const t = w.templates.find((t) => t.id === id)
        return addVersion(
          w,
          t?.resume ?? w.master,
          (t?.name ?? 'Master') + ' copy',
          t?.targetRole,
          t?.jobPosting,
        )
      }),
    deleteTemplate: (id) =>
      change((w) => ({
        ...w,
        templates: w.templates.filter((t) => t.id !== id),
        activeId: w.activeId === id ? '' : w.activeId,
      })),
    updateTemplateMeta: (id, data) =>
      change((w) => ({
        ...w,
        templates: w.templates.map((t) =>
          t.id === id ? { ...t, ...data, updatedAt: new Date().toISOString() } : t,
        ),
      })),
    importResume: (imported) =>
      change((w) => addVersion(w, normalizeResume(imported), 'Imported resume')),
    resetResume: () => change((w) => editCurrent(w, defaultResume)),
  }
  return <ResumeContext.Provider value={value}>{children}</ResumeContext.Provider>
}

export function useResume() {
  const context = useContext(ResumeContext)
  if (!context) {
    throw new Error('useResume must be used within ResumeProvider')
  }
  return context
}
