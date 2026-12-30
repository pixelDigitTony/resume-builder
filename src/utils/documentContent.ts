import { STANDARD_LINK_DEFINITIONS } from '../data/standardLinks'
import { sectionNames, type Resume, type Section } from '../types/resume'
import { normalizeUrl, normalizePhone, normalizeEmail, getLinkLabel } from './linkUtils'

export type Kind =
  | 'name'
  | 'title'
  | 'contact'
  | 'heading'
  | 'role'
  | 'detail'
  | 'body'
  | 'bullet'
  | 'skills'
  | 'url'
  | 'photo'
export interface Block {
  kind: Kind
  text: string
  href?: string
  icon?: string
  keep?: boolean
  items?: string[]
  // The original heading is repeated when a list of bullets spans multiple pages.
  continuation?: string
}
export function dimensions(r: Resume) {
  const [width, height] = r.layout.paper === 'a4' ? [210, 297] : [215.9, 279.4]
  return { width, height }
}
const join = (values: string[], separator = ' | ') =>
  values
    .map((v) => v.trim())
    .filter(Boolean)
    .join(separator)
function contacts(r: Resume, designed: boolean) {
  const p = r.personal
  const entries: Block[] = []
  const add = (value: string, icon: string, href?: string, label?: string) => {
    if (value.trim())
      entries.push({ kind: 'contact', text: (designed && label) || value.trim(), icon, href })
  }
  add(p.email, 'email', normalizeEmail(p.email))
  add(p.phone, 'phone', normalizePhone(p.phone))
  add(p.location, 'location')
  for (const type of r.standardLinks) {
    const info = STANDARD_LINK_DEFINITIONS[type]
    add(p[type], info.icon, normalizeUrl(p[type]), getLinkLabel(p[type], info.label))
  }
  for (const link of r.customLinks)
    add(link.url, link.icon, normalizeUrl(link.url), link.label || getLinkLabel(link.url, 'Link'))
  return entries
}
export function content(r: Resume, designed = false, letter = false) {
  const twoColumns = designed && r.layout.style === 'classic' && !letter
  const main: Block[] = []
  const sidebar: Block[] = []
  const p = r.personal
  if (designed && !letter && p.photoUrl)
    (twoColumns ? sidebar : main).push({ kind: 'photo', text: p.photoUrl })
  if (p.fullName.trim() || designed)
    main.push({ kind: 'name', text: p.fullName.trim() || 'Your Name' })
  if (p.title.trim()) main.push({ kind: 'title', text: p.title.trim() })
  const links = contacts(r, designed && twoColumns)
  if (twoColumns && links.length) sidebar.push({ kind: 'heading', text: 'Contact', keep: true })
  if (twoColumns) sidebar.push(...links)
  else if (links.length) main.push({ kind: 'contact', text: join(links.map((item) => item.text)) })
  if (letter) {
    for (const paragraph of r.letter.trim().split(/\n\s*\n/))
      main.push({ kind: 'body', text: paragraph })
    return { main, sidebar }
  }
  const sections: Record<Section, Block[]> = {
    summary: [],
    highlights: [],
    experience: [],
    projects: [],
    skills: [],
    education: [],
    certifications: [],
    languages: [],
  }
  function add(key: Section, kind: Kind, value: string, extra: Partial<Block> = {}) {
    if (value.trim()) sections[key].push({ kind, text: value.trim(), ...extra })
  }
  function header(key: Section, title: string, detail: string, link?: string) {
    add(key, 'role', title, { keep: !!(detail || link) })
    add(key, 'detail', detail, { keep: !!link })
    if (link) add(key, 'url', link, { href: normalizeUrl(link) })
  }
  function bullets(key: Section, items: string[], continuation?: string) {
    const prev = sections[key].at(-1)
    if (prev && items.length && prev.kind !== 'bullet') prev.keep = true
    items.forEach((t) => add(key, 'bullet', t, { continuation }))
  }
  add('summary', 'body', r.summary)
  bullets('highlights', r.highlights)
  for (const job of r.experience) {
    header(
      'experience',
      job.title,
      join([job.company, job.location, join([job.startDate, job.endDate], ' – ')]),
    )
    bullets('experience', job.bullets, job.title || job.company)
  }
  for (const project of r.projects) {
    header(
      'projects',
      project.name,
      join([project.description, join(project.technologies, ', ')]),
      project.url,
    )
    bullets('projects', project.bullets, project.name)
  }
  for (const e of r.educations)
    header('education', e.degree, join([e.institution, e.location, e.graduationYear]))
  for (const c of r.certifications)
    header('certifications', c.name, join([c.issuer, c.year]), c.url)
  for (const group of r.skillGroups) {
    if (twoColumns) add('skills', 'role', group.label, { keep: true })
    add('skills', 'skills', join([twoColumns ? '' : group.label, join(group.skills, ', ')], ': '), {
      items: group.skills,
    })
  }
  add('languages', 'skills', join(r.languages, ', '), { items: r.languages })
  for (const key of r.layout.order) {
    const rows = sections[key]
    if (!rows.length) continue
    const column =
      twoColumns && ['education', 'certifications', 'languages', 'skills'].includes(key)
        ? sidebar
        : main
    column.push({ kind: 'heading', text: sectionNames[key], keep: true }, ...rows)
  }
  return { main, sidebar }
}
export function plainText(r: Resume, letter = false) {
  return content(r, false, letter)
    .main.map((b) =>
      b.kind === 'heading'
        ? '\n' + b.text.toUpperCase()
        : b.kind === 'bullet'
          ? '- ' + b.text
          : b.text,
    )
    .join('\n')
}
