// E-003 CONTROL ARM — must FAIL. Run: node scripts/bench/bench_collab_broken.mjs
//
// This models the naive implementation the hypothesis says is wrong: each
// replica holds a plain string, edits are local, and the merge is
// last-write-wins on the whole document. It is exactly what "just sync the
// markdown string" does, and it silently drops whichever side wrote second.
//
// If this bench ever passes, the real bench cannot tell working code from
// broken code and the E-003 decision is void (rule 7).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cases } from './collab_cases.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const SAMPLES = path.join(here, 'samples_collab_broken.jsonl');

// A string plus a local write counter, merged last-write-wins.
const makeReplica = (initial) => ({ text: initial, seq: 0 });

const runCase = (c) => {
  // Shared starting point, like the real bench: both replicas begin with the
  // same bytes. The control's defect is the MERGE, not the seeding.
  const a = makeReplica(c.initial);
  const b = makeReplica(c.initial);

  // Each side applies its edit to its OWN copy of the string.
  const proxyFor = (replica) => {
    const t = {
      get length() {
        return replica.text.length;
      },
      insert: (pos, s) => {
        replica.text = replica.text.slice(0, pos) + s + replica.text.slice(pos);
        replica.seq++;
      },
      delete: (pos, n) => {
        replica.text = replica.text.slice(0, pos) + replica.text.slice(pos + n);
        replica.seq++;
      },
    };
    return t;
  };
  c.a(proxyFor(a));
  c.b(proxyFor(b));

  // Last-write-wins: b's counter is always >= a's in a tie, so b wins ties.
  const winner = b.seq >= a.seq ? b : a;
  const merged = winner.text;

  const problems = [];
  for (const m of c.markers ?? []) {
    if (!merged.includes(m)) problems.push(`marker lost ${JSON.stringify(m)}`);
  }
  for (const [m, n] of Object.entries(c.markerCounts ?? {})) {
    const count = merged.split(m).length - 1;
    if (count !== n) problems.push(`expected ${n}x ${JSON.stringify(m)} got ${count}`);
  }
  if (c.expected !== undefined && merged !== c.expected) {
    problems.push('merged state differs from the converged expectation');
  }

  return { name: c.name, ok: problems.length === 0, problems };
};

const results = cases.map(runCase);
const passed = results.filter((r) => r.ok).length;

fs.writeFileSync(
  SAMPLES,
  results.map((r) => JSON.stringify({ id: r.name, ok: r.ok })).join('\n') + '\n',
  'utf8'
);

for (const r of results) {
  if (!r.ok) console.error(`control FAIL (expected) ${r.name}: ${r.problems[0]}`);
}
console.log(`collab_convergence_score=${(passed / results.length).toFixed(4)} (${passed}/${results.length})`);
