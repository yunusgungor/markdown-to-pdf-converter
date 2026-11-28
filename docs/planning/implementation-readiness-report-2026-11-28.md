---
stepsCompleted: [1, 2, 3, 4, 5]
inputDocuments:
  - docs/experiments/E-002.md
  - docs/experiments/E-001.md
  - docs/development/structural/STRUCT-001.md
  - docs/development/structural/STRUCT-002.md
  - docs/development/structural/STRUCT-003.md
  - docs/development/tech-debt.md
  - docs/development/native/deferred-work.md
---

# Implementation Readiness Assessment Report

**Date:** 2026-11-28
**Project:** unconfigured (core.project_name unset — see docs/config.toml NEXT item)

## Step 1 — Document Discovery (inventory)

Discovery is scoped to what exists for **the E-002 claim** (annotation
round-trip survives an existing note), not to a full greenfield PRD cycle.

### PRD

- Run folder (`docs/design/prds/<run>/prd.md`): **none**
- Legacy whole (`*prd*.md`): **none**
- Legacy sharded (`<dir>/index.md`): **none**
- `docs/design/prds/` exists and is empty.

### Architecture

- Run folder (`docs/design/architecture/<run>/ARCHITECTURE-SPINE.md`): **none**
- Legacy whole/sharded: **none**
- `docs/design/architecture/` exists and is empty.

### Epics & Stories

- `docs/planning/` did **not exist**; created this run. No epic files.
- `docs/development/stories/`: template only (`_template_S.md`), no S-records.

### UX Design (spine pair)

- Run folder (`docs/design/ux-designs/ux-<run>/DESIGN.md` + `EXPERIENCE.md`): **none**
- Legacy whole/sharded: **none**
- `docs/design/ux-designs/` exists and is empty.

### What does exist (and is what this assessment actually reads)

| Artifact | Kind | Bearing on E-002 |
|---|---|---|
| `docs/experiments/E-001.md` | approved experiment (contract, 15 cases) | **Ancestor.** Defines the annotation contract E-002 extends |
| `docs/experiments/E-002.md` | approved experiment (contract, 10 cases) | **The claim under assessment.** Gate-OK, witness commit `97e3689` |
| `docs/development/structural/STRUCT-001..003` | structural scope declarations | **Scope precedent.** Say which files were judged non-empirical; E-002's files are not among them |
| `docs/development/tech-debt.md` | debt ledger | Must be checked for debt touching the annotation path |
| `docs/development/native/deferred-work.md` | deferred-work ledger (template only, no DW entries) | Empty of entries |

### Duplicates

None. No whole+sharded pair exists for any document type.

### Missing documents (WARNING, recorded — not resolved by inventing them)

- PRD, Architecture Plan, UX Spec, Epics, Stories: all absent.
- This is **expected** for this scope: E-001/E-002 were run as contract
  experiments against an existing codebase, not as a greenfield feature cycle.
  The IR verdict below decides whether that absence blocks E-002 specifically.

---

**Document Discovery Complete.** User selected **[C]** — continue with an
E-002-scoped assessment.

---

## Step 2 — Requirement Analysis (PRD substitute: the experiment's census)

No PRD exists. The workflow's step 2 says "load and read the PRD completely."
There is no PRD to read. Rather than invent one, this assessment extracts the
requirements from **the only artifact that actually states requirement-shaped
obligations**: E-002's `Census` field and `Implementation Plan` section, plus
E-001's `Census` for the contract it inherits.

This is a deviation from the step as written and is recorded as such. A
fabricated PRD would make every downstream traceability table meaningless.

### Functional Requirements Extracted (from E-002 Census — 10 enumerated cases)

Source: `docs/experiments/E-002.md` lines 17–19, and
`scripts/bench/bench_annotation_roundtrip.mjs`.

| ID | Requirement | Mechanical witness |
|---|---|---|
| FR-1 | A section carries its raw source slice alongside its rendered content | bench case 1; `utils/markdown.ts` `Section.raw` |
| FR-2 | Section `content` stays the rendered form (sup markers, definitions removed) | bench case 2 |
| FR-3 | Definition blocks leave the body text | bench case 3 |
| FR-4 | Notes render as a trailing section | bench case 4 |
| FR-5 | Underline and highlight still apply after a note already exists | bench case 5 |
| FR-6 | A second note takes the next id (no collision with the first) | bench case 6 |
| FR-7 | The rendered-content search path still fails — the fix is what makes it work | bench case 7 (negative control) |
| FR-8 | A plain document round-trips unchanged | bench case 8 |
| FR-9 | Two notes accumulate in order | bench case 9 |
| FR-10 | *(inherited from E-001)* the 15-case annotation contract still holds after this change | `bench_annotations.mjs` 15/15 |

Total FRs: 10 (9 from E-002, 1 inherited contract).

### Non-Functional Requirements Extracted

The experiment declares its own NFR-shaped properties in
`Experiment Design` → "Reproducibility": **fixed inputs, no network, no clock.**
That is the complete NFR set this work claims.

| ID | Requirement | How it is met |
|---|---|---|
| NFR-1 | Deterministic: no network, no clock, no random | benches are pure functions over literal case arrays |
| NFR-2 | Falsifiable: a control must fail | `bench_annotation_roundtrip_broken.mjs` measured 0.5; E-001 control 0.8 |
| NFR-3 | No silent corruption: failures are visible rejections | E-001 Known Gaps state both failure modes surface as not-found |

Total NFRs: 3.

### Additional Requirements / Constraints

- C-1: Annotation writes into raw Markdown, never a side store (E-001 Theory).
- C-2: The PDF export path is untouched (STRUCT-001 justification).
- C-3: E-002's Known Gaps are **empty** (`docs/experiments/E-002.md:30`), so no
  deferred failure mode is claimed as accepted.

### Requirement Completeness Assessment

**Adequate for the claim, inadequate as a product spec.** The census is a
closed, enumerated set: nothing outside its 10 items is promised. That is
exactly strong enough to gate the change that already landed, and exactly too
weak to describe any future annotation work (no requirement covers selection
across blocks, PDF annotation fidelity, or accessibility of the mark/u elements).

---

## Step 3 — Epic Coverage Validation

### Epic FR Coverage Extracted

There is **no epics document** and **no epic FR coverage map**. Exhaustive
search of `docs/planning/` (created this run, empty) and
`docs/development/stories/` (template only) found zero E-ids and zero S-ids.

### Coverage Matrix

| FR | Requirement | Epic Coverage | Status |
|---|---|---|---|
| FR-1 | section carries raw source | **none** (no epics doc) | ❌ no epic path |
| FR-2 | content stays rendered | **none** | ❌ |
| FR-3 | definitions leave body | **none** | ❌ |
| FR-4 | notes render as trailing section | **none** | ❌ |
| FR-5 | underline/highlight after a note | **none** | ❌ |
| FR-6 | second note takes next id | **none** | ❌ |
| FR-7 | rendered-path negative control | **none** | ❌ |
| FR-8 | plain document round-trips | **none** | ❌ |
| FR-9 | two notes accumulate in order | **none** | ❌ |
| FR-10 | E-001's 15-case contract holds | **none** | ❌ |

### Missing Requirements

All 10. But read the columns carefully: the "Epic Coverage" column is empty
because **no epics were ever authored**, not because a requirement was dropped
from a plan. The corresponding code already exists at HEAD.

Substituting the real evidence path for the missing epic path:

| FR | Code evidence at HEAD `b2290f9` | Executed witness |
|---|---|---|
| FR-1..FR-9 | `bench_annotation_roundtrip.mjs` | **10/10 = 1.0** (run 2026-11-28) |
| FR-10 | `bench_annotations.mjs` | **15/15 = 1.0** (run 2026-11-28) |
| FR-1..FR-10 (test form) | `__tests__/annotations.test.ts`, `markdown.test.ts`, `Preview.test.tsx` | full suite **122/122 passed, 7 files** |

### Coverage Statistics

- Total FRs: 10
- FRs covered by an epic/story: **0** (0%)
- FRs covered by an executed mechanical bench at HEAD: **10** (100%)

This is the central finding. Traceability through the *planning* layer is 0%.
Traceability through *measurement* is 100%. The governance chain assumed the
former is the only way to get the latter, and this project got there another way.

---

## Step 4 — UX Alignment

### UX Document Status

**Not found.** `docs/design/ux-designs/` is empty — no
`ux-<run>/DESIGN.md`, no `EXPERIENCE.md`, no legacy whole/sharded file.

### Is UX implied?

**Yes, and this is the one genuine gap of the assessment.**
The change is directly user-facing: `components/AnnotationToolbar.tsx` and
`components/Preview.tsx` put highlight/underline/note buttons in front of the
user, and E-002's own theory starts from a **user-visible failure** ("the
toolbar receives its context from the rendered section list … every later
annotation is rejected"). Users see rejections. There is no documented UX
decision for what that rejection should look like.

Concretely undocumented:

- What the user is told when an annotation is rejected for being cross-block
  (E-001 Known Gap #1). Today: a visible failure with no specified message.
- Whether `<mark>` / `<u>` / `<sup>` carry any accessible name or role. No
  requirement in the census covers accessibility, so no bench asserts it.
- Keyboard path through the toolbar — unclaimed by any requirement.

### Alignment Issues

UX ↔ PRD and UX ↔ Architecture cannot be assessed: two of the three sides do
not exist as documents. What can be said is that the architecture **supports**
the implied UX (the toolbar receives raw slices, so the happy path works) while
the **error path UX is unspecified by omission**.

### Warnings

- 🟠 **UX implied but undocumented.** For a feature whose entire motivation is
  a user-visible rejection, that is a real gap, not a formality.
- 🟡 No accessibility requirement exists anywhere in E-001/E-002, so no
  accessibility claim is made — and none can be verified either way.

---

## Step 5 — Epic Quality Review

### Reviewed artifact

There are no epics and no stories to review against the
create-epics-and-stories standards. The review below is therefore applied to
**what stands in for them**: the experiment records, the structural scope
declarations, and the bench/control pairs.

### A. Structure Validation — findings

| Standard | Applied to E-001/E-002 | Verdict |
|---|---|---|
| Delivers user value, not a technical milestone | E-002's goal is "later annotations stop being rejected" — user-visible | ✅ user value |
| Independent of future work | E-002 depends only on E-001 (its declared lineage), not on any future record | ✅ no forward dependency |
| Independently completable | Both records are closed with measured verdicts | ✅ complete |
| Stories appropriately sized | No stories exist; the analog is one contract per experiment (15 and 10 cases) | ✅ right-sized |
| Acceptance criteria testable | Every case is an enumerated input with a pass/fail verdict | ✅ fully testable |
| No vague criteria | Contrast with what a story would say ("user can annotate") — this says "case 6: second note takes next id" | ✅ specific |
| Error conditions covered | 3 of 15 E-001 cases are rejection paths; E-002 case 7 is a negative control | ✅ covered |
| Traceability to requirements | **E-002 → E-001 lineage declared; but no S-record and no IR until now** | 🟠 broken at the planning layer |

### B. 🔴 Critical Violations

1. **No story record exists for work that is already merged.** FR-1..FR-10 are
   implemented, benched, and committed (`b2290f9`), but the chain has no S-id
   naming them. Consequence: `chain-gate.py --stage story --slug S-…` has
   nothing to resolve, so this work can never produce a QR or PR through the
   kernel. The code is *ahead of* its governance record, which is precisely the
   state the chain exists to detect.

Not a violation of the work itself — a violation *of the record chain*.

### C. 🟠 Major Issues

2. **UX error-path unspecified** (see step 4). Real, user-facing, undocumented.
3. **Planning layer absent**: no PRD, no architecture spine, no UX pair. For
   *this* claim it is tolerable; for the next annotation feature it means there
   is still nothing to trace to.

### D. 🟡 Minor Concerns

4. E-002's `Planned Tests` field is `—` while `__tests__/annotations.test.ts`
   and `Preview.test.tsx` do assert the round-trip behaviour. The measurement is
   present; the plan field just does not name it.
5. `stepsCompleted` starts at `[1]` in the template while steps 2–5 partly
   assess absent documents; the deviation is recorded here rather than hidden.

### E. Remediation Guidance

- Mint a story record (S-001) retroactively naming FR-1..FR-10 and pointing at
  E-002 and `baf`/bench commands, **if** you want this work reachable by QR/PR.
  If you never intend to run the rest of the chain on already-shipped work, say
  so and keep the structural-scope path (STRUCT-00x) as the declared precedent —
  but then the chain will correctly keep reporting these E records as having no
  downstream.
- Write the UX rejection/error-state decision before the next annotation feature.
- Add an accessibility requirement (or explicitly declare it out of scope) so
  the absence becomes a decision instead of an oversight.

### F. Best Practices Compliance Summary

- [x] Delivers user value
- [x] Independent of future work
- [x] No forward dependencies
- [x] Acceptance criteria testable and specific
- [x] Error paths covered
- [ ] Traceability maintained **through the planning layer** ← the failure
- [ ] UX documented where implied ← the other failure

---

## Step 6 — Final Assessment

### External Dependency and Integrated Project Readiness

Registry query for the dependency set returned **no registered context**
(`find-external-contexts.py` → `"No matching registered context."`). Per the
workflow, that is **not** proof the dependencies were researched — it means this
project has no external-context entries. Recorded as a gap, not an approval.

The dependencies that bear on the assessed claim (annotation round-trip touches
none of the heavy ones directly; they matter for the surrounding app):

| Component | Resolved version (package-lock) | Integration boundary | Maintenance / license / security | Gap |
|---|---|---|---|---|
| `dompurify` | 3.3.3 | sanitizes rendered HTML before it reaches the preview | Apache-2.0; active | not researched in this project |
| `html2canvas` | 1.4.1 | rasterizes the A4 preview for PDF export | MIT; slow-moving | **unmaintained upstream risk** — no context entry |
| `jspdf` | 4.1.0 | writes the PDF | MIT | not researched |
| `pdfjs-dist` | 6.5.438 | reads imported PDFs | Apache-2.0 | not researched |
| `mermaid` | 11.12.2 | diagram rendering | MIT | not researched |

**None of these is load-bearing for E-002's 10 cases** — the round-trip is pure
string/markdown surgery and its bench runs from `utils/annotations.ts` with no
DOM. So the missing research does not gate this specific verdict, but it does
gate any future PDF-export or import work. Feasibility assumptions that would
need a scoped experiment before such work: `html2canvas` fidelity/abandonment,
and `pdfjs-dist` worker bundling under Vite.

### Overall Readiness Status

**NEEDS WORK** — and the qualifier matters, so it is stated plainly:

- For **the E-002 claim as shipped**: the measurement is real, reproducible and
  re-verified today (10/10, 15/15, 122/122 unit tests). Nothing blocks the code.
- For **the governance chain**: this change is unreachable. No PRD, no epic, no
  story, no IR until now, no UX. Traceability through planning is 0%.

Verdict is **NOT "NOT READY"** because the work exists and is proven. Verdict is
**not "READY"** because "ready" would assert a traceable plan exists, and it does
not.

### Critical Issues Requiring Immediate Action

1. **Merged work with no story record.** FR-1..FR-10 live in `b2290f9` with no
   S-id, so the chain cannot carry them to QR/PR. Decide: mint `S-001`
   retroactively, or declare the STRUCT path the accepted precedent for shipped
   work and stop expecting chain coverage for it.
2. **UX error path unspecified** for a feature whose entire reason to exist is a
   user-visible rejection.

### Recommended Next Steps

1. **Decide the chain stance** (issue 1) — this is a policy call, not a code
   change, and it determines whether the E-002 relay has a downstream at all.
2. **Write the UX rejection state** (message, placement, keyboard reachability)
   and an accessibility decision for `mark`/`u`/`sup` — or record them as
   explicitly out of scope.
3. **Register external contexts** for `html2canvas` and `pdfjs-dist` before any
   PDF-export or import readiness decision, since those two carry real
   abandonment/bundling risk.
4. Optional: fill E-002's empty `Planned Tests` field so the plan names the
   tests that already exist.

### Final Note

This assessment identified **5 issues across 4 categories** (1 critical chain
gap, 2 major planning/UX gaps, 1 minor record hygiene, 1 unregistered external
dependency). The shipped code is sound and its evidence holds. What is broken is
the plan-shaped paper trail around it — which, for a project run as contract
experiments against an existing codebase, was never built in the first place.

---
**Assessed:** 2026-11-28 · methodology record: `docs/development/IR-001.md`
