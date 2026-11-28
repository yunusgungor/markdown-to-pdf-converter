# Structural Scope: STRUCT-004 — Collaboration wiring outside E-003's scope

- **Status:** declared
- **Justification:** These five paths were changed by the same commit that shipped
  real-time collaboration (`7fa2688`), but none of them carries a measurable
  claim. Three are prose (README feature line, the `.env.example` comment block,
  the `docs/project-context.md` policy and deployment notes) and one is lint
  configuration: `eslint.config.js` gained a `scripts/bench/**/*.mjs` block so
  the measurement benches lint as Node CLIs whose stdout is the contract the
  methodology gate parses — a rule change, not a behaviour change. The last,
  `components/Header.tsx`, is prop plumbing plus one control. Its only new
  observable behaviour — pressing share creates a room id and copies the link —
  is a *specification*, decided by the named test
  `__tests__/collab.test.ts::App collaboration wiring > creates and copies a
  room when sharing a local document`, not by this declaration. The measurable
  claim that this work exists to satisfy (two editors converge without losing
  either side's edit) belongs to E-003 and is measured there; it is not asserted
  or extended by any file listed below.
- **Scope:** .env.example, README.md, components/Header.tsx, docs/project-context.md, eslint.config.js
- **Declared:** 28.11.2026
- **Reviewed-By:**

## Why these paths are not an experiment

The commit's Code Scope in `docs/experiments/E-003.md` was written before the UI
wiring was complete, and the UI wiring turned out to touch paths the record did
not name. Rather than edit a decided record (which is forbidden, and would have
rewritten history to match the outcome), this second declaration states exactly
what the leftover paths are: documentation, lint config, and a button whose
behaviour a test already pins.

## What a reviewer must check

1. Does every path in `Scope` really make no measurable claim? The one to look at
   hardest is `components/Header.tsx` — confirm its new control does nothing but
   call `onShare`, and that the room-creation behaviour is still covered by the
   named test rather than assumed.
2. Has the declaration grown since the last review? If a future change puts real
   annotation or sync logic into `Header.tsx`, this declaration is wrong and that
   change needs its own experiment.
3. Is the justification about the code, or about the schedule? The honest answer
   here includes an admission: the scope omission was a mistake in E-003's plan,
   not a design decision. That is recorded above so it is not mistaken for one.
