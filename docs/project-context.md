---
project_name: 'mdupdf'
user_name: 'Yunus Güngör'
date: '2026-11-28'
sections_completed: ['technology_stack', 'critical_implementation_rules', 'methodology_policy']
existing_patterns_found: 4
---

# Project Context for AI Agents

_Unobvious rules an agent would otherwise get wrong. Not a feature list — that
is `README.md`._

## Technology Stack & Versions

Resolved from `package-lock.json`, not from `package.json` ranges:

| Layer | Choice | Version |
|---|---|---|
| UI | React + TypeScript | 19.2.4 / 5.8 |
| Build | Vite | 6.2 |
| Markdown | react-markdown + remark-gfm + remark-math + rehype-katex / rehype-raw / rehype-sanitize | — |
| PDF export | jspdf + html2canvas | 4.1.0 / 1.4.1 |
| HTML→Markdown | turndown-equivalent in `importService.ts` | — |
| PDF→text | pdfjs-dist | 6.5.438 |
| Tests | vitest + @testing-library/react (jsdom) | 4.1.2 |

## Critical Implementation Rules

### 1. Annotations are written into the Markdown, never stored beside it

`utils/annotations.ts` mutates the raw source string. There is no side store,
no range object kept in React state. This is the E-001 contract
(`docs/experiments/E-001.md`), 15 enumerated cases.

### 2. The toolbar searches the RAW slice, not the rendered text

`createMarkdownSections` turns `[^1]` into `<sup>` and pulls definitions out of
the body, so searching the rendered `content` for the user's selection fails.
Every section therefore carries both `content` (rendered) and `raw` (source);
annotation matching runs against `raw`. Reverting to `content` is the exact
regression E-002 exists to prevent (`docs/experiments/E-002.md`).

### 3. Two benches are the annotation truth, not the unit tests

`node scripts/bench/bench_annotations.mjs` → `annotation_contract_score`
`node scripts/bench/bench_annotation_roundtrip.mjs` → `annotation_roundtrip_score`

Both must read `1.0000`, and both have a `*_broken.mjs` control that must
score **below** 1.0 (currently 0.8 and 0.5). A change that raises the bench but
also raises the control has broken the control, not the code. The unit tests in
`__tests__/annotations.test.ts` mirror the cases — they are a second witness,
not the primary one.

### 4. The AI key is user-supplied at runtime

No key is bundled. `aiService.ts` reads/stores the user's own key in the
browser and talks to Gemini or any OpenAI-compatible `/chat/completions`
endpoint. Never reintroduce a build-time `VITE_*_API_KEY`: it ships in the
public JS bundle.

### 5. Collaboration writes through a minimal diff, never a whole-string assign

`utils/collab.ts` `replaceText` applies the smallest prefix/suffix edit to the
shared `Y.Text`. Assigning the whole string (`delete(0,len)` + `insert`) looks
correct locally and silently destroys the other editor's concurrent typing —
that is exactly what E-003's control arm measures (0.0833 vs 1.0). Any change
to the textarea binding must keep the diff path.

Every remote update sets `applyingRemoteRef` before `setMarkdown`, and the
push-to-Yjs effect skips once when it is set. Removing that guard makes the
two effects echo each other.

Room ids are 32 hex chars from `crypto.getRandomValues`, carried in the URL
**hash** (`#d=<token>`) so they never reach server logs or the Referer header.
The room id IS the credential — there are no accounts.

## Collaboration deployment

The app runs fully local without this. Live sync is opt-in per *room*, not per
build: `utils/collab.ts` bakes in a default worker host so sharing works on any
deploy, and `VITE_COLLAB_HOST` overrides it (`off` disables sharing).

**Deployed worker:** `mdupdf-collab.gigl.workers.dev` (account: gigl).

```bash
npx wrangler login
npx wrangler deploy          # uses wrangler.jsonc → Worker "mdupdf-collab"
```

`worker/collab.ts` is the entire backend (`YServer` from `y-partyserver`):
one Yjs doc per room in Durable Object SQLite storage, WebSocket sync,
awareness relayed, state persisted. No database to provision, no bucket.

**Cost note:** Workers + SQLite-backed Durable Objects are on the free plan at
small scale. Watch the Durable Object request/duration line if rooms get busy.

### What was verified, and what was not

Verified against the deployed worker (2026-11-28), two real WebSocket clients
plus a fresh third client for persistence:

- client A's insert reached client B;
- concurrent inserts from both sides converged to identical text with neither
  side lost;
- a fresh third client joined and matched the converged document (so the
  Durable Object persisted state, not just in-memory session state);
- awareness reported 3 peers.

**Not verified:** a human actually clicking the share button in two real
browser tabs. The React wiring (room effect, echo guard, `replaceText`, share
button) is covered by jsdom tests in `__tests__/collab.test.ts` with the socket
faked, and the socket/worker half is proven by the live run above — but nobody
has yet gone through the real click path. Do that before announcing it.


## Methodology Policy

This project runs the methodology's **research wing** (E records) and does not
manufacture the **development wing** records retroactively. Concretely:

- **Rigor tier for annotation work: Tier 2.** Deterministic string surgery over
  a closed case set, measured by a bench, covered by unit tests. Tier 2 means an
  S record + AC metadata + unit tests, and *no* IR/SP dependency.
- **What is recorded instead of S/QR for already-shipped work:** the approved
  experiment records (`docs/experiments/E-001.md`, `E-002.md`), each carrying a
  gate token, a witness commit and a recomputed sample hash. That is the
  evidence of record for the annotation feature as shipped in `b2290f9`.
- **Why no retroactive story/QR:** a QR record asserts an independent code
  review happened. Writing one after the fact, with the reviewing agent as the
  reviewer, is the fabrication the chain exists to prevent. A story record
  generated for work that was never planned is a plan-shaped document that
  describes nothing that happened.
- **From the next Tier 2/3 feature onward:** open the story before
  implementation, in `docs/development/stories/`, and run the chain forward.
- **`docs/development/IR-001.md` is not this feature's gate.** It is an
  assessment of the *planning layer* (absent PRD/UX/architecture) and stands as
  INCOMPLETE for any future Tier 3 work. Its open findings — the annotation
  rejection UX and the accessibility of `mark`/`u`/`sup` — are real and
  unclaimed by any experiment.

## Known Constraints

- A selection spanning two blank-line-separated blocks cannot be mapped to one
  source span and is rejected rather than half-applied. Visible failure, never
  silent corruption. (E-001 Known Gaps)
- A selection whose rendered text differs from source by more than whitespace
  falls back to raw substring matching and may wrap the markers too. (E-001
  Known Gaps)
- `html2canvas` 1.4.1 is slow-moving upstream; no external-context entry exists
  for it. Register one before building any PDF-annotation feature.
