import { defaultResume } from '../data/defaultResume'
import { ADDABLE_STANDARD_LINKS } from '../data/standardLinks'
import { sectionKeys, type Resume, type Section } from '../types/resume'

export type RecordData = Record<string, unknown>
export function isRecord(raw: unknown): raw is RecordData {
  return !!raw && typeof raw === 'object' && !Array.isArray(raw)
}
export const text = (value: unknown) => (typeof value === 'string' ? value : '')
const list = (v: unknown) => (Array.isArray(v) ? v : [])
const strings = (v: unknown) => list(v).filter((item): item is string => typeof item === 'string')
const asRecord = (v: unknown) => (isRecord(v) ? v : {})
const finite = (n: unknown, fallback = 0) =>
  typeof n === 'number' && Number.isFinite(n) ? n : fallback
const percent = (n: unknown) => Math.max(85, Math.min(115, finite(n, 100)))
const sections = (v: unknown) =>
  strings(v).filter((item): item is Section => sectionKeys.includes(item as Section))
function records<T>(value: unknown, parse: (row: RecordData) => T) {
  const used = new Set<string>()
  return list(value)
    .filter(isRecord)
    .map((row) => {
      const id = text(row.id) && !used.has(text(row.id)) ? text(row.id) : crypto.randomUUID()
      used.add(id)
      return { id, ...(row.hidden === true ? { hidden: true } : {}), ...parse(row) }
    })
}

function bullets(row: RecordData) {
  const source = list(row.bullets)
  const hidden = list(row.hiddenBullets)
  const valid = source.map((_, i) => i).filter((i) => typeof source[i] === 'string')
  return { bullets: strings(source), hiddenBullets: valid.map((i) => hidden[i] === true) }
}

export function normalizeResume(value: unknown): Resume {
  const data = asRecord(value)
  const p = asRecord(data.personal)
  const c = asRecord(p.photoCrop)
  const l = asRecord(data.layout)
  const oldSchool = asRecord(data.education)
  const legacy = Object.values(oldSchool).some((v) => text(v).trim()) ? [oldSchool] : []
  const profiles = Array.isArray(data.standardLinks)
    ? data.standardLinks
    : ADDABLE_STANDARD_LINKS.filter(
        (key) => defaultResume.standardLinks.includes(key) || text(p[key]),
      )
  return {
    personal: {
      fullName: text(p.fullName),
      title: text(p.title),
      phone: text(p.phone),
      email: text(p.email),
      location: text(p.location),
      linkedin: text(p.linkedin),
      github: text(p.github),
      facebook: text(p.facebook),
      portfolio: text(p.portfolio),
      photoUrl: text(p.photoUrl),
      photoOriginalUrl: text(p.photoOriginalUrl) || text(p.photoUrl),
      photoCrop: {
        offsetX: finite(c.offsetX),
        offsetY: finite(c.offsetY),
        scale: Math.min(3, Math.max(1, finite(c.scale, 1))),
      },
    },
    standardLinks: [...new Set(profiles.filter((key) => ADDABLE_STANDARD_LINKS.includes(key)))],
    customLinks: records(data.customLinks, (r) => ({
      label: text(r.label),
      url: text(r.url),
      icon: text(r.icon) || 'globe',
    })),
    summary: text(data.summary),
    highlights: strings(data.highlights),
    languages: strings(data.languages),
    experience: records(data.experience, (r) => ({
      title: text(r.title),
      company: text(r.company),
      location: text(r.location),
      startDate: text(r.startDate),
      endDate: text(r.endDate),
      ...bullets(r),
    })),
    projects: records(data.projects, (r) => ({
      name: text(r.name),
      url: text(r.url),
      description: text(r.description),
      ...bullets(r),
      technologies: strings(r.technologies),
    })),
    skillGroups: records(data.skillGroups, (r) => ({
      label: text(r.label),
      skills: strings(r.skills),
    })),
    educations: records(data.educations ?? legacy, (r) => ({
      institution: text(r.institution),
      degree: text(r.degree),
      location: text(r.location),
      graduationYear: text(r.graduationYear),
    })),
    certifications: records(data.certifications, (r) => ({
      name: text(r.name),
      issuer: text(r.issuer),
      year: text(r.year),
      url: text(r.url),
    })),
    layout: {
      style:
        l.style === 'minimal' || l.style === 'compact' || l.style === 'editorial'
          ? l.style
          : 'classic',
      paper: l.paper === 'letter' ? 'letter' : 'a4',
      accent: /^#[a-f0-9]{6}$/i.test(text(l.accent)) ? text(l.accent) : defaultResume.layout.accent,
      size: percent(l.size),
      spacing: percent(l.spacing),
      order: [...new Set([...sections(l.order), ...sectionKeys])],
      hidden: [...new Set(sections(l.hidden))],
      hidePhoto: l.hidePhoto === true,
    },
    letter: text(data.letter),
  }
}

// Only visible, printable content may reach shared documents, metadata or scoring.
export function visibleResume(r: Resume): Resume {
  function publicBullets<T extends { bullets: string[]; hiddenBullets?: boolean[] }>(item: T) {
    const { hiddenBullets, ...rest } = item
    return { ...rest, bullets: item.bullets.filter((_, i) => !hiddenBullets?.[i]) }
  }
  const show = (key: Section) => !r.layout.hidden.includes(key)
  const filled = (values: string[]) => values.filter((v) => v.trim())
  const present = (values: string[]) => filled(values).length > 0
  const personal = { ...r.personal }
  for (const key of ADDABLE_STANDARD_LINKS) if (!r.standardLinks.includes(key)) personal[key] = ''
  if (r.layout.hidePhoto) personal.photoOriginalUrl = personal.photoUrl = ''
  return {
    ...r,
    personal,
    letter: '',
    summary: show('summary') ? r.summary.trim() : '',
    highlights: show('highlights') ? filled(r.highlights) : [],
    languages: show('languages') ? filled(r.languages) : [],
    experience: show('experience')
      ? r.experience
          .map(publicBullets)
          .filter(
            (e) =>
              !e.hidden &&
              present([e.title, e.company, e.location, e.startDate, e.endDate, ...e.bullets]),
          )
          .map((e) => ({ ...e, bullets: filled(e.bullets) }))
      : [],
    projects: show('projects')
      ? r.projects
          .map(publicBullets)
          .filter(
            (e) =>
              !e.hidden && present([e.name, e.url, e.description, ...e.technologies, ...e.bullets]),
          )
          .map((e) => ({ ...e, bullets: filled(e.bullets), technologies: filled(e.technologies) }))
      : [],
    skillGroups: show('skills')
      ? r.skillGroups
          .filter((e) => !e.hidden && present(e.skills))
          .map((e) => ({ ...e, skills: filled(e.skills) }))
      : [],
    educations: show('education')
      ? r.educations.filter(
          (e) => !e.hidden && present([e.institution, e.location, e.degree, e.graduationYear]),
        )
      : [],
    certifications: show('certifications')
      ? r.certifications.filter((e) => !e.hidden && present([e.name, e.issuer, e.year, e.url]))
      : [],
    customLinks: r.customLinks.filter((e) => e.url.trim()),
  }
}
