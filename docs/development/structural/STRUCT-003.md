# Structural Scope: STRUCT-003 — Content import (PDF / URL / blog)

- **Status:** declared
- **Justification:** Content-ingestion plumbing: reading a local PDF through pdf.js, fetching a
  URL, and converting HTML to Markdown so the editor can accept a blog post, a PDF paper, a
  Markdown file or any of their links. It asserts no measurable claim about output quality; the
  deterministic parts (URL normalisation, kind detection, PDF line grouping, HTML conversion)
  are pinned by unit tests in `__tests__/importService.test.ts`.
- **Scope:** importService.ts, components/ImportModal.tsx, components/Sidebar.tsx, App.tsx, tsconfig.json, package.json, package-lock.json, __tests__/importService.test.ts
- **Declared:** 14.11.2026
- **Reviewed-By:** <QR id, filled when a QR ratifies the declaration>
