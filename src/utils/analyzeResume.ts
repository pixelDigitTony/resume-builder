import type { Resume } from '../types/resume'

export type ReviewSection =
  | 'personal'
  | 'links'
  | 'summary'
  | 'highlights'
  | 'experience'
  | 'projects'
  | 'skills'
  | 'education'
  | 'certifications'

export interface ResumeFinding {
  id: string
  section: ReviewSection
  title: string
  detail: string
  priority: 'high' | 'medium' | 'low'
}

export interface ResumeAnalysis {
  score: number
  findings: ResumeFinding[]
  matchedKeywords: string[]
  missingKeywords: string[]
  keywordScore: number | null
}

const ACTION_VERBS = [
  'achieved',
  'automated',
  'built',
  'created',
  'delivered',
  'designed',
  'developed',
  'drove',
  'implemented',
  'improved',
  'increased',
  'launched',
  'led',
  'maintained',
  'managed',
  'migrated',
  'optimized',
  'owned',
  'reduced',
  'resolved',
  'shipped',
  'streamlined',
  'supported',
]

const STOP_WORDS = new Set([
  'an',
  'or',
  'in',
  'as',
  'is',
  'by',
  'to',
  'of',
  'on',
  'at',
  'be',
  'it',
  'if',
  'do',
  'us',
  'my',
  'so',
  'up',
  'no',
  'all',
  'etc',
  'such',
  'use',
  'work',
  'team',
  'required',
  'must',
  'including',
  'years',
  'skills',
  'about',
  'after',
  'also',
  'and',
  'are',
  'been',
  'being',
  'but',
  'can',
  'company',
  'experience',
  'for',
  'from',
  'have',
  'into',
  'its',
  'job',
  'more',
  'our',
  'role',
  'that',
  'the',
  'their',
  'this',
  'using',
  'we',
  'will',
  'with',
  'you',
  'your',
])

export function cleanWords(value: string) {
  return value
    .toLowerCase()
    .normalize('NFC')
    .replace(/\b(?:node\.?js)\b/g, 'node.js')
    .replace(/\breact\.?js\b/g, 'react')
    .replace(/\bdotnet\b/g, '.net')
    .replace(
      /\b(machine learning|project management|data analysis|customer service|software engineering)\b/g,
      (m) => m.replace(' ', '-'),
    )
    .split(/[^\p{L}\p{N}+#./-]+/u)
    .map((w) => w.replace(/[./-]+$/g, '').replace(/^[-/]+/g, ''))
    .filter(
      (w) => (w.length >= 2 || w === 'r' || w === 'c') && !STOP_WORDS.has(w) && /\p{L}/u.test(w),
    )
}
function resumeAsText(resume: Resume) {
  return [
    resume.personal.title,
    resume.summary,
    ...resume.highlights,
    ...resume.experience.flatMap((job) => [job.title, job.company, ...job.bullets]),
    ...resume.projects.flatMap((project) => [
      project.name,
      project.description,
      ...project.technologies,
      ...project.bullets,
    ]),
    ...resume.skillGroups.flatMap((group) => [group.label, ...group.skills]),
    ...resume.educations.map((e) => e.degree),
    ...resume.certifications.map((e) => e.name),
    ...resume.languages,
  ].join(' ')
}

function extractJobKeywords(jobPosting: string) {
  const frequency = new Map<string, number>()
  cleanWords(jobPosting).forEach((word) => frequency.set(word, (frequency.get(word) ?? 0) + 1))

  return [...frequency.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 18)
    .map(([word]) => word)
}

export function validEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
}

export function analyzeResume(resume: Resume, jobPosting = ''): ResumeAnalysis {
  const findings: ResumeFinding[] = []
  const add = (finding: ResumeFinding) => findings.push(finding)
  const bullets = resume.experience.flatMap((job) => job.bullets).filter((bullet) => bullet.trim())
  const quantified = bullets.filter((bullet) => /\b\d+(?:[.,]\d+)?%?|\$\s?\d+/i.test(bullet))
  const actionLed = bullets.filter((bullet) => {
    const firstWord = cleanWords(bullet)[0]
    return firstWord ? ACTION_VERBS.includes(firstWord) : false
  })

  const p = resume.personal
  const required = (id: string, section: ReviewSection, title: string, detail: string) =>
    add({ id, section, title, detail, priority: 'high' })
  if (!p.fullName.trim())
    required('name', 'personal', 'Add your full name', 'Use the name you want an employer to see.')
  if (!p.title.trim())
    required(
      'title',
      'personal',
      'Add a professional title',
      'Describe the role you are targeting.',
    )
  if (!validEmail(p.email))
    required(
      'email',
      'personal',
      'Enter a valid email address',
      'Check the spelling and domain of your contact address.',
    )
  if (p.phone.trim() && p.phone.replace(/\D/g, '').length < 7)
    required(
      'phone',
      'personal',
      'Check the phone number',
      'Include a reachable number or leave it blank.',
    )
  if (
    !resume.experience.length &&
    !resume.projects.length &&
    !resume.educations.length &&
    !resume.certifications.length
  )
    required(
      'evidence',
      'experience',
      'Add evidence of your background',
      'Include a role, project, degree or certification.',
    )
  if (
    resume.experience.some(
      (job) =>
        !job.title.trim() || !job.company.trim() || !job.startDate.trim() || !job.endDate.trim(),
    )
  )
    required(
      'roles',
      'experience',
      'Complete each position',
      'Add a role, employer and dates. Use Present for an ongoing role.',
    )
  if (resume.projects.some((project) => !project.name.trim()))
    required(
      'project-name',
      'projects',
      'Name your projects',
      'Give each visible project a descriptive name.',
    )
  if (resume.educations.some((e) => !e.degree.trim() || !e.institution.trim()))
    required(
      'schools',
      'education',
      'Complete education entries',
      'Include a qualification and an institution.',
    )
  if (resume.certifications.some((e) => !e.name.trim()))
    required(
      'certificate',
      'certifications',
      'Name your credentials',
      'Enter a name for each visible certification.',
    )
  const hasLink =
    resume.standardLinks.some((type) => resume.personal[type].trim()) ||
    resume.customLinks.some((link) => link.url.trim())
  if (!hasLink)
    add({
      id: 'links',
      section: 'links',
      title: 'Consider a professional link',
      detail: 'A portfolio or public profile can illustrate your work.',
      priority: 'low',
    })
  if (resume.summary.length > 520)
    add({
      id: 'summary-long',
      section: 'summary',
      title: 'Tighten the introduction',
      detail: 'Move supporting details to the relevant roles.',
      priority: 'medium',
    })
  if (resume.experience.some((j) => !j.bullets.length))
    add({
      id: 'bullets',
      section: 'experience',
      title: 'Describe your contributions',
      detail: 'Add an example of your work to roles that have no bullets.',
      priority: 'medium',
    })
  if (bullets.length > 0 && actionLed.length / bullets.length < 0.7) {
    add({
      id: 'action-verbs',
      section: 'experience',
      title: 'Lead bullets with decisive verbs',
      detail:
        'Start most bullets with words such as Built, Led, Improved, Automated, or Delivered.',
      priority: 'medium',
    })
  }
  if (bullets.length > 0 && quantified.length / bullets.length < 0.25) {
    add({
      id: 'metrics',
      section: 'experience',
      title: 'Add verified outcomes where possible',
      detail:
        'Add truthful scale, time saved, reliability, adoption, revenue, or performance figures. Do not estimate numbers you cannot defend.',
      priority: 'medium',
    })
  }
  if (bullets.some((bullet) => bullet.length > 280)) {
    add({
      id: 'long-bullets',
      section: 'experience',
      title: 'Split dense experience bullets',
      detail:
        'Keep each bullet to one focused achievement so recruiters can scan it and page breaks stay clean.',
      priority: 'medium',
    })
  }
  const jobKeywords = extractJobKeywords(jobPosting)
  const resumeWords = new Set(cleanWords(resumeAsText(resume)))
  const matchedKeywords = jobKeywords.filter((word) => resumeWords.has(word))
  const missingKeywords = jobKeywords.filter((word) => !resumeWords.has(word))
  const keywordScore = jobKeywords.length
    ? Math.round((matchedKeywords.length / jobKeywords.length) * 100)
    : null

  const essentials = findings.filter((f) => f.priority === 'high')
  return {
    score: Math.max(0, 100 - 25 * essentials.length),
    findings,
    matchedKeywords,
    missingKeywords,
    keywordScore,
  }
}
