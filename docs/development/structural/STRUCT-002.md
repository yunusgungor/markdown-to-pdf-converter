# Structural Scope: STRUCT-002 — BYOK AI provider settings

- **Status:** declared
- **Justification:** The AI layer moves from a build-time `VITE_GEMINI_API_KEY` (bundled into the
  public JS, readable by anyone) to a runtime BYOK model: the user enters their own key, stored
  only in their browser, and the same code path talks to either Gemini or any
  [OI]-compatible `/chat/completions` endpoint. No measurable claim is made — this is
  configuration plumbing, a settings dialog and a fetch wrapper; correctness is covered by the
  unit tests in `__tests__/aiService.test.ts`.
- **Scope:** types.ts, aiService.ts, components/SettingsModal.tsx, components/Header.tsx, App.tsx, index.html, .env.example, netlify.toml, README.md, package.json, __tests__/aiService.test.ts, geminiService.ts, __tests__/geminiService.test.ts
- **Declared:** 14.11.2026
- **Reviewed-By:** <QR id, filled when a QR ratifies the declaration>
