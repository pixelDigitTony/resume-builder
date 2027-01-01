export interface CustomLink {
  id: string
  label: string
  url: string
  icon: string
}

export type StandardLinkType = 'linkedin' | 'facebook' | 'portfolio' | 'github'

export interface PhotoCrop {
  offsetX: number
  offsetY: number
  scale: number
}

export const DEFAULT_PHOTO_CROP: PhotoCrop = {
  offsetX: 0,
  offsetY: 0,
  scale: 1,
}

export interface PersonalInfo {
  fullName: string
  title: string
  phone: string
  email: string
  location: string
  linkedin: string
  facebook: string
  github: string
  portfolio: string
  photoUrl: string
  photoOriginalUrl: string
  photoCrop: PhotoCrop
}

export interface Entry {
  id: string
  hidden?: boolean
}

export interface Experience extends Entry {
  company: string
  location: string
  title: string
  startDate: string
  endDate: string
  bullets: string[]
  hiddenBullets?: boolean[]
}

export interface Project extends Entry {
  url: string
  name: string
  description: string
  technologies: string[]
  bullets: string[]
  hiddenBullets?: boolean[]
}

export interface SkillGroup extends Entry {
  label: string
  skills: string[]
}

export interface Education extends Entry {
  institution: string
  location: string
  degree: string
  graduationYear: string
}

export interface Certification extends Entry {
  name: string
  issuer: string
  year: string
  url: string
}

export const sectionNames = {
  summary: 'Summary',
  highlights: 'Career highlights',
  experience: 'Experience',
  projects: 'Projects',
  skills: 'Skills',
  education: 'Education',
  certifications: 'Certifications',
  languages: 'Languages',
}
export type Section = keyof typeof sectionNames
export const sectionKeys = Object.keys(sectionNames) as Section[]

export interface Layout {
  paper: 'a4' | 'letter'
  style: 'classic' | 'minimal' | 'compact' | 'editorial'
  accent: string
  size: number
  spacing: number
  order: Section[]
  hidden: Section[]
  hidePhoto: boolean
}

export interface Resume {
  personal: PersonalInfo
  standardLinks: StandardLinkType[]
  customLinks: CustomLink[]
  summary: string
  highlights: string[]
  experience: Experience[]
  projects: Project[]
  skillGroups: SkillGroup[]
  educations: Education[]
  certifications: Certification[]
  layout: Layout
  letter: string
  languages: string[]
}

export interface ResumeTemplate {
  id: string
  name: string
  targetRole: string
  jobPosting: string
  createdAt: string
  updatedAt: string
  resume: Resume
}
