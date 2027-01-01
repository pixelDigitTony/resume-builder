# Resume Builder

A browser-based résumé editor built with React, TypeScript and Vite. Edit a master résumé, create independent versions for job applications and preview either the designed layout or the single-column ATS document.

## Getting started

Use Node.js 20.19+ or 22.12+ and npm. Install from the committed npm lockfile.

```sh
npm ci
npm run dev
```

Open the localhost address printed by Vite. Use HTTPS when hosting the editor remotely.

```sh
npm run typecheck
npm test
npm run build
npm run preview
```

The test suite covers workspace migration and recovery, photo loading, live inputs, edits across versions, content visibility, review checks, pagination, editable PDFs and international text. The GitHub Actions workflow runs tests and a production build on pushes and pull requests.

## Editing and tailoring

1. Begin with **Personal**. The initial master résumé is empty. Add contact details, a summary, roles, projects, skill groups, education, credentials and languages as relevant.
2. Open **Versions** to create a tailored copy, switch between versions, duplicate the latest edits or compare the visible text with the master. Each version has independent content, layout, cover letter and job posting. Edits to the master do not propagate to previous copies.
3. Drag the handles or use the arrow buttons to move entries and bullets. The eye controls hide content from the preview, readiness checks and exports. Hidden content stays in the workspace.
4. Choose **Layout** to reorder or hide sections, set A4 or US Letter, adjust spacing, text size and color, or try a tighter fit. Classic uses two columns with independent ordering. Minimal, Compact and Editorial use one column; Editorial formats a single-row contact bar, inline section rules, right-aligned dates, aligned two-column skills and a combined Education & languages footer. Check the page count after adjusting the layout.
5. Use **Review** to check important fields and compare up to 18 frequent terms from a job posting. Each missing essential deducts 25 points. Writing suggestions and keyword overlap are separate. Scores are editing guidance and cannot predict hiring outcomes.
6. On narrower screens, switch between Edit and Preview. Undo and redo keep up to 40 changes in the current browser session. Reloading clears this history.

## Export formats

| Action | Result |
| --- | --- |
| **Print PDF** | Opens the browser print dialog for the designed layout. Select Save as PDF, use the chosen paper size and disable browser headers and footers. |
| **ATS PDF** | Downloads a selectable, single-column PDF. Use **ATS** in the preview to inspect its page breaks. Text size, spacing and paper size apply to both formats. |
| **Files → Word** | Downloads an editable single-column DOCX using visible résumé content. Pagination depends on the word processor. |
| **Files → Plain text** | Downloads a text version for application forms. |
| **Cover letter** | Creates a separate PDF or Word letter with your contact header and letter body. |

The ATS generator uses bundled Noto Sans fonts. A larger fallback loads on demand for additional characters including Chinese. Unsupported characters trigger an export warning. In that case, use Word or browser printing and check the result. Font licenses are in `public/`.

## Local data, backups and privacy

The app stores drafts in this browser for the current site. No account or backend is needed. Other devices, browser profiles and origins have separate workspaces. A browser reset can erase the workspace.

- **Files → Back up JSON** saves every version, including hidden entries, job notes and cover letters. Photos are optional. Keep this unencrypted file private. **Restore JSON** can merge copies or replace the workspace after confirmation.
- The default **ATS PDF** export excludes editable data. The opt-in editable copy stores visible résumé fields and can include the profile image and its uncropped source, even though ATS pages omit the image. Large photo sources may be resized or replaced with the crop. Anyone with the editable PDF can retrieve those fields.
- **Files → Restore editable PDF** imports a compatible, unchanged ATS file as a new version. Browser-printed PDFs, ordinary uploads and PDFs rewritten by another application may have no recoverable data.
- If a write fails or another tab updates the workspace, download a backup before reloading. A warning replaces the saved indicator. Unreadable data is kept until you choose how to recover.
- The first run migrates earlier drafts and saved variations to a single versioned workspace. When an older active variation has pending changes, its saved snapshot becomes the master and its latest edits open in the active version. The old storage keys remain available for recovery.
