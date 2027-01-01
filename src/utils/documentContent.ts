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
export interface ContactItem {
  label: string
  href?: string
}

export interface Block {
  kind: Kind
  text: string
  href?: string
  icon?: string
  keep?: boolean
  items?: string[]
  meta?: string
  secondary?: string
  label?: string
  links?: ContactItem[]
  subkind?: 'company' | 'summary' | 'education' | 'language'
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
const sameCity = (entryLocation: string, personalLocation: string) => {
  const a = entryLocation.trim().toLowerCase()
  const b = personalLocation.trim().toLowerCase()
  if (!a || !b) return false
  return a === b || b.startsWith(a + ',') || a.startsWith(b + ',')
}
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
function editorialContacts(r: Resume): ContactItem[] {
  const p = r.personal
  const items: ContactItem[] = []
  if (p.location.trim()) items.push({ label: p.location.trim() })
  if (p.email.trim()) items.push({ label: p.email.trim(), href: normalizeEmail(p.email) })
  if (p.phone.trim()) items.push({ label: p.phone.trim(), href: normalizePhone(p.phone) })
  for (const type of r.standardLinks) {
    const value = p[type].trim()
    if (!value) continue
    const info = STANDARD_LINK_DEFINITIONS[type]
    items.push({ label: info.label, href: normalizeUrl(value) })
  }
  for (const link of r.customLinks) {
    if (!link.url.trim()) continue
    items.push({
      label: link.label.trim() || getLinkLabel(link.url, 'Link'),
      href: normalizeUrl(link.url),
    })
  }
  return items
}
export function content(r: Resume, designed = false, letter = false) {
  const twoColumns = designed && r.layout.style === 'classic' && !letter
  const editorial = designed && r.layout.style === 'editorial' && !letter
  const main: Block[] = []
  const sidebar: Block[] = []
  const p = r.personal
  if (designed && !letter && p.photoUrl)
    (twoColumns ? sidebar : main).push({ kind: 'photo', text: p.photoUrl })
  if (p.fullName.trim() || designed)
    main.push({ kind: 'name', text: p.fullName.trim() || 'Your Name' })
  if (p.title.trim()) main.push({ kind: 'title', text: p.title.trim() })
  if (editorial) {
    const bar = editorialContacts(r)
    if (bar.length)
      main.push({ kind: 'contact', text: join(bar.map((item) => item.label)), links: bar })
  } else {
    const links = contacts(r, designed && twoColumns)
    if (twoColumns && links.length) sidebar.push({ kind: 'heading', text: 'Contact', keep: true })
    if (twoColumns) sidebar.push(...links)
    else if (links.length) main.push({ kind: 'contact', text: join(links.map((item) => item.text)) })
  }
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
  add('summary', 'body', r.summary, editorial ? { subkind: 'summary' } : {})
  bullets('highlights', r.highlights)
  for (const job of r.experience) {
    const dates = join([job.startDate, job.endDate], ' – ')
    if (editorial) {
      const companyLine = join(
        [job.company, sameCity(job.location, p.location) ? '' : job.location],
        ' · ',
      )
      add('experience', 'role', job.title || companyLine, {
        meta: dates || undefined,
        keep: !!(job.title && companyLine) || job.bullets.length > 0,
      })
      if (job.title && companyLine)
        add('experience', 'detail', companyLine, {
          subkind: 'company',
          keep: job.bullets.length > 0,
        })
    } else {
      header('experience', job.title, join([job.company, job.location, dates]))
    }
    bullets('experience', job.bullets, job.title || job.company)
  }
  for (const project of r.projects) {
    if (editorial) {
      const tech = join(project.technologies, ', ')
      add('projects', 'role', project.name, {
        meta: tech || undefined,
        keep: !!(project.description || project.url || project.bullets.length),
      })
      if (project.description.trim())
        add('projects', 'detail', project.description, {
          subkind: 'company',
          keep: !!(project.url || project.bullets.length),
        })
      if (project.url.trim())
        add('projects', 'url', project.url, { href: normalizeUrl(project.url) })
    } else {
      header(
        'projects',
        project.name,
        join([project.description, join(project.technologies, ', ')]),
        project.url,
      )
    }
    bullets('projects', project.bullets, project.name)
  }
  for (const e of r.educations) {
    if (editorial) {
      const place = join([e.institution, sameCity(e.location, p.location) ? '' : e.location], ', ')
      add('education', 'role', e.degree || place, {
        subkind: 'education',
        secondary: e.degree ? place || undefined : undefined,
        meta: e.graduationYear.trim() || undefined,
      })
    } else {
      header('education', e.degree, join([e.institution, e.location, e.graduationYear]))
    }
  }
  for (const c of r.certifications) {
    if (editorial) {
      add('certifications', 'role', c.name, {
        subkind: 'education',
        secondary: c.issuer.trim() || undefined,
        meta: c.year.trim() || undefined,
        keep: !!c.url.trim(),
      })
      if (c.url.trim()) add('certifications', 'url', c.url, { href: normalizeUrl(c.url) })
    } else {
      header('certifications', c.name, join([c.issuer, c.year]), c.url)
    }
  }
  for (const group of r.skillGroups) {
    const skillText = join(group.skills, ', ')
    if (editorial) {
      add('skills', 'skills', skillText, {
        label: group.label.trim() || undefined,
        items: group.skills,
      })
    } else {
      if (twoColumns) add('skills', 'role', group.label, { keep: true })
      add('skills', 'skills', join([twoColumns ? '' : group.label, skillText], ': '), {
        items: group.skills,
      })
    }
  }
  if (editorial) {
    add('languages', 'skills', join(r.languages, ', '), {
      subkind: 'language',
      label: 'Languages',
      items: r.languages,
    })
  } else {
    add('languages', 'skills', join(r.languages, ', '), { items: r.languages })
  }
  if (editorial) {
    const visibleOrder = r.layout.order.filter((key) => sections[key].length > 0)
    for (let i = 0; i < visibleOrder.length; i++) {
      const key = visibleOrder[i]
      const rows = sections[key]
      if (key === 'summary' && i === 0) {
        main.push(...rows)
        continue
      }
      if (key === 'education' && visibleOrder[i + 1] === 'languages') {
        main.push(
          { kind: 'heading', text: 'Education & languages', keep: true },
          ...rows,
          ...sections.languages,
        )
        i++
        continue
      }
      const headingText = key === 'skills' ? 'Technical skills' : sectionNames[key]
      main.push({ kind: 'heading', text: headingText, keep: true }, ...rows)
    }
    return { main, sidebar }
  }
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
