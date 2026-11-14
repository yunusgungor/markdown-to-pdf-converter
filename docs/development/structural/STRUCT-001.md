# Structural Scope: STRUCT-001 — Live preview zoom control

- **Status:** declared
- **Justification:** Presentation-only UI wiring for the A4 live preview: zoom state, clamped
  step arithmetic, the CSS `zoom` style on the preview wrapper, and the stale theme-toggle
  selector in the App test (it queried an old title case that no longer exists). None of this
  makes an empirical claim — no accuracy, performance or quality metric — and the PDF export
  path is untouched.
- **Scope:** App.tsx, components/Preview.tsx, components/Header.tsx, __tests__/App.test.tsx, __tests__/Preview.test.tsx, geminiService.ts, vite.config.ts, index.html
- **Declared:** 14.11.2026
- **Reviewed-By:** <QR id, filled when a QR ratifies the declaration>
