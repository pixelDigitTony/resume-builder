import { useState, useLayoutEffect, type KeyboardEvent } from 'react'
import {
  UserRound,
  Link,
  FileText,
  Trophy,
  BriefcaseBusiness,
  FolderKanban,
  Sparkles,
  GraduationCap,
  BookmarkCheck,
  PanelsTopLeft,
  Files,
  ClipboardCheck,
  Mail,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { useResume } from '../../context/ResumeContext'
import { analyzeResume } from '../../utils/analyzeResume'
import { EducationForm, CertificationsForm } from './EducationForm'
import { ExperienceForm } from './ExperienceForm'
import { HighlightsForm } from './HighlightsForm'
import { PersonalInfoForm } from './PersonalInfoForm'
import { ProjectsForm } from './ProjectsForm'
import { ResumeReview } from './ResumeReview'
import { SkillsForm } from './SkillsForm'
import { SocialLinksForm } from './SocialLinksForm'
import { SummaryForm } from './SummaryForm'
import { TemplatesForm } from './TemplatesForm'
import { LayoutForm } from './LayoutForm'
import { LetterForm } from './LetterForm'
import { secondaryButton, primaryButton } from './buttonStyles'
const sections = [
  ['personal', 'Personal', UserRound, PersonalInfoForm],
  ['links', 'Links', Link, SocialLinksForm],
  ['summary', 'Summary', FileText, SummaryForm],
  ['experience', 'Experience', BriefcaseBusiness, ExperienceForm],
  ['projects', 'Projects', FolderKanban, ProjectsForm],
  ['skills', 'Skills', Sparkles, SkillsForm],
  ['education', 'Education', GraduationCap, EducationForm],
  ['certifications', 'Credentials', BookmarkCheck, CertificationsForm],
  ['highlights', 'Highlights', Trophy, HighlightsForm],
  ['layout', 'Layout', PanelsTopLeft, LayoutForm],
  ['templates', 'Versions', Files, TemplatesForm],
  ['letter', 'Cover letter', Mail, LetterForm],
  ['review', 'Review', ClipboardCheck, ResumeReview],
] as const
type SectionId = (typeof sections)[number][0]
export function EditorPanel() {
  const { visible, activeTemplateId, templates } = useResume()
  const [active, setActive] = useState<SectionId>('personal')
  const index = sections.findIndex((s) => s[0] === active)
  const Form = sections[index][3]
  const score = analyzeResume(visible).score
  const version = templates.find((t) => t.id === activeTemplateId)
  useLayoutEffect(() => {
    const tab = document.getElementById('editor-tab-' + active)
    const pane = tab?.closest('section[aria-label="Resume editor"]')
    if (pane) pane.scrollTop = 0
    tab?.scrollIntoView?.({ block: 'nearest', inline: 'center' })
  }, [active])
  function select(next: number, focusTab: boolean) {
    const id = sections[next][0]
    setActive(id)
    requestAnimationFrame(() =>
      document
        .getElementById(focusTab ? 'editor-tab-' + id : 'editor-active-panel')
        ?.focus({ preventScroll: true }),
    )
  }
  function keydown(event: KeyboardEvent<HTMLButtonElement>) {
    const n = sections.length
    const next: Record<string, number> = {
      Home: 0,
      End: n - 1,
      ArrowLeft: (index + n - 1) % n,
      ArrowUp: (index + n - 1) % n,
      ArrowRight: (index + 1) % n,
      ArrowDown: (index + 1) % n,
    }
    if (Object.hasOwn(next, event.key)) {
      event.preventDefault()
      select(next[event.key], true)
    }
  }
  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="mb-2 flex items-center justify-between gap-3 px-1">
          <button
            className="flex min-w-0 items-center gap-2 text-sm font-semibold text-slate-900"
            type="button"
            onClick={() => setActive('templates')}
          >
            <Files size={16} className="shrink-0 text-teal-700" />
            <span className="truncate">
              {version ? version.name || 'Untitled version' : 'Master resume'}
            </span>
          </button>
          <button
            className="shrink-0 text-xs font-semibold text-teal-800"
            type="button"
            onClick={() => setActive('review')}
          >
            Readiness · {score}/100
          </button>
        </div>
        <div
          role="tablist"
          className="flex gap-1 overflow-x-auto pt-1 pb-1 sm:flex-wrap"
          aria-label="Editor sections"
        >
          {sections.map(([id, label, Icon]) => (
            <button
              key={id}
              id={'editor-tab-' + id}
              type="button"
              role="tab"
              aria-selected={active === id}
              aria-controls="editor-active-panel"
              tabIndex={active === id ? 0 : -1}
              onClick={() => setActive(id)}
              onKeyDown={keydown}
              className={
                'flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition ' +
                (active === id
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-600 hover:bg-teal-50 hover:text-teal-900')
              }
            >
              <Icon aria-hidden size={15} />
              {label}
            </button>
          ))}
        </div>
      </div>
      <div
        role="tabpanel"
        id="editor-active-panel"
        tabIndex={-1}
        aria-labelledby={'editor-tab-' + active}
        className="space-y-3 outline-none"
      >
        {active === 'review' ? (
          <ResumeReview
            onOpenSection={(id) =>
              select(
                sections.findIndex((s) => s[0] === id),
                false,
              )
            }
          />
        ) : (
          <Form />
        )}
      </div>
      <div className="flex justify-between gap-2 pb-2">
        <button
          type="button"
          onClick={() => select(index - 1, false)}
          disabled={!index}
          className={secondaryButton}
        >
          <ChevronLeft size={16} />
          Previous
        </button>
        {index < sections.length - 1 && (
          <button type="button" onClick={() => select(index + 1, false)} className={primaryButton}>
            Next
            <ChevronRight size={16} />
          </button>
        )}
      </div>
    </div>
  )
}
