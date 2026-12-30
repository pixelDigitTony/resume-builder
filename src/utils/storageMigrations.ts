import { defaultResume } from '../data/defaultResume'
import type { Resume, ResumeTemplate } from '../types/resume'
import { isRecord, normalizeResume, text } from './normalizeResume'

export const STORAGE_SCHEMA_VERSION = 4
export const WORKSPACE_KEY = 'resume-builder-workspace'
export interface Workspace {
  masterPosting: string
  master: Resume
  templates: ResumeTemplate[]
  activeId: string
}
export const emptyWorkspace: Workspace = {
  masterPosting: '',
  master: defaultResume,
  templates: [],
  activeId: '',
}
export function currentResume(workspace: Workspace) {
  return workspace.templates.find((t) => t.id === workspace.activeId)?.resume ?? workspace.master
}
export function editCurrent(workspace: Workspace, resume: Resume): Workspace {
  return workspace.activeId
    ? {
        ...workspace,
        templates: workspace.templates.map((t) =>
          t.id === workspace.activeId ? { ...t, resume, updatedAt: new Date().toISOString() } : t,
        ),
      }
    : { ...workspace, master: resume }
}
export function addVersion(
  w: Workspace,
  resume: Resume,
  name: string,
  role = '',
  posting = '',
): Workspace {
  const now = new Date().toISOString()
  const copy: ResumeTemplate = {
    id: crypto.randomUUID(),
    name: name.trim() || 'Untitled version',
    targetRole: role,
    jobPosting: posting,
    createdAt: now,
    updatedAt: now,
    resume,
  }
  return { ...w, activeId: copy.id, templates: [...w.templates, copy] }
}
function parseTemplates(input: unknown) {
  if (!Array.isArray(input)) throw new Error('Invalid versions list')
  const ids = new Set<string>()
  return input.map((raw) => {
    if (!isRecord(raw) || !isRecord(raw.resume)) throw new Error('Unreadable version')
    const id = text(raw.id) && !ids.has(text(raw.id)) ? text(raw.id) : crypto.randomUUID()
    ids.add(id)
    const date = (s: unknown) =>
      Number.isFinite(Date.parse(text(s))) ? text(s) : new Date().toISOString()
    return {
      id,
      name: text(raw.name) || 'Untitled version',
      targetRole: text(raw.targetRole),
      jobPosting: text(raw.jobPosting),
      createdAt: date(raw.createdAt),
      updatedAt: date(raw.updatedAt),
      resume: normalizeResume(raw.resume),
    }
  })
}

// Identical photos across versions are only stored once. One atomic write also
// keeps the active version and its contents in sync when the quota is reached.
export function serializeWorkspace(workspace: Workspace, includePhotos = true) {
  const photos: string[] = []
  const data = JSON.stringify(workspace, (key, value) => {
    if (key !== 'photoUrl' && key !== 'photoOriginalUrl') return value
    if (!includePhotos || !value) return ''
    const found = photos.indexOf(value)
    return found >= 0 ? found : photos.push(value) - 1
  })
  return (
    '{"schemaVersion":' +
    STORAGE_SCHEMA_VERSION +
    ',"photos":' +
    JSON.stringify(photos) +
    ',"workspace":' +
    data +
    '}'
  )
}
export function parseWorkspace(raw: string): Workspace {
  const record: unknown = JSON.parse(raw)
  if (
    !isRecord(record) ||
    record.schemaVersion !== STORAGE_SCHEMA_VERSION ||
    !isRecord(record.workspace) ||
    !Array.isArray(record.photos)
  )
    throw new Error('Unsupported backup format')
  const photos: unknown[] = record.photos
  const w = record.workspace
  function restorePhoto(r: unknown) {
    if (!isRecord(r) || !isRecord(r.personal)) throw new Error('Invalid profile')
    for (const key of ['photoUrl', 'photoOriginalUrl']) {
      const ref = r.personal[key]
      if (ref === '') continue
      if (typeof ref !== 'number' || typeof photos[ref] !== 'string')
        throw new Error('Missing backup photo')
      r.personal[key] = photos[ref]
    }
  }
  restorePhoto(w.master)
  if (!Array.isArray(w.templates)) throw new Error('Invalid backup')
  for (const t of w.templates) restorePhoto(t?.resume)
  const templates = parseTemplates(w.templates)
  return {
    masterPosting: text(w.masterPosting),
    master: normalizeResume(w.master),
    templates,
    activeId: templates.some((t) => t.id === w.activeId) ? text(w.activeId) : '',
  }
}
export function mergeBackup(w: Workspace, backup: Workspace): Workspace {
  const next = addVersion(w, backup.master, 'Imported master', '', backup.masterPosting)
  const copies = backup.templates.map((t) => ({ ...t, id: crypto.randomUUID() }))
  return {
    ...next,
    templates: [...next.templates, ...copies],
    activeId:
      copies[backup.templates.findIndex((t) => t.id === backup.activeId)]?.id ?? next.activeId,
  }
}
export function readWorkspace(storage: Pick<Storage, 'getItem'>): Workspace {
  const existing = storage.getItem(WORKSPACE_KEY)
  if (existing !== null) return parseWorkspace(existing)
  function legacy(key: string, fallback: unknown) {
    const raw = storage.getItem('resume-builder-' + key)
    if (raw === null) return fallback
    const parsed: unknown = JSON.parse(raw)
    if (isRecord(parsed) && 'schemaVersion' in parsed) {
      if (typeof parsed.schemaVersion !== 'number' || parsed.schemaVersion > STORAGE_SCHEMA_VERSION)
        throw new Error('Unsupported version')
      return parsed.data
    }
    return parsed
  }
  const templates = parseTemplates(legacy('templates', []))
  const activeId = text(legacy('active-template', ''))
  const selected = templates.find((t) => t.id === activeId)
  const previous = legacy('data', selected?.resume ?? defaultResume)
  if (!isRecord(previous)) throw new Error('Invalid draft')
  const draft = normalizeResume(previous)
  if (!selected) return { masterPosting: '', master: draft, templates, activeId: '' }
  // In v3 the draft could diverge from an explicitly saved snapshot.
  // Keep the snapshot available in the master and open the latest edit.
  return editCurrent({ masterPosting: '', master: selected.resume, templates, activeId }, draft)
}
