// E-003 measurement: do two concurrent editors converge without losing either
// side's edit? Run: node scripts/bench/bench_collab.mjs
//
// Determinism note: Yjs orders concurrent inserts at the same index by client
// id. The docs below pin clientID (1 and 2) so the merged string is the same on
// every run — otherwise this bench would report a different result each time
// and could not be re-measured.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as Y from 'yjs';
import { cases } from './collab_cases.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const SAMPLES = path.join(here, 'samples_collab.jsonl');

// Two replicas of ONE document: A seeds the text, B starts from A's state.
// Seeding both sides independently would make the seed two distinct insertions
// and the merge would duplicate it — that is a broken bench, not broken Yjs.
const makePair = (initial) => {
  const docA = new Y.Doc();
  docA.clientID = 1;
  docA.getText('md').insert(0, initial);

  const docB = new Y.Doc();
  Y.applyUpdate(docB, Y.encodeStateAsUpdate(docA));
  docB.clientID = 2;

  return { docA, docB };
};

const runCase = (c) => {
  const { docA, docB } = makePair(c.initial);
  const textA = docA.getText('md');
  const textB = docB.getText('md');

  // Both sides edit concurrently: neither has seen the other's update yet.
  docA.transact(() => c.a(textA));
  docB.transact(() => c.b(textB));

  // Exchange. Full state exchange is the worst case (no delta trimming).
  const updateA = Y.encodeStateAsUpdate(docA);
  const updateB = Y.encodeStateAsUpdate(docB);
  Y.applyUpdate(docB, updateA);
  Y.applyUpdate(docA, updateB);

  const mergedA = textA.toString();
  const mergedB = textB.toString();

  const problems = [];
  if (mergedA !== mergedB) problems.push('replicas diverged');

  if (c.expected !== undefined && mergedA !== c.expected) {
    problems.push(`expected ${JSON.stringify(c.expected)} got ${JSON.stringify(mergedA)}`);
  }
  for (const m of c.markers ?? []) {
    const inA = mergedA.includes(m);
    const inB = mergedB.includes(m);
    if (!inA || !inB) problems.push(`marker lost ${JSON.stringify(m)}`);
  }
  for (const [m, n] of Object.entries(c.markerCounts ?? {})) {
    const count = mergedA.split(m).length - 1;
    if (count !== n) problems.push(`expected ${n}x ${JSON.stringify(m)} got ${count}`);
  }

  return { name: c.name, ok: problems.length === 0, problems, merged: mergedA };
};

const results = cases.map(runCase);
const passed = results.filter((r) => r.ok).length;

fs.writeFileSync(
  SAMPLES,
  results.map((r) => JSON.stringify({ id: r.name, ok: r.ok })).join('\n') + '\n',
  'utf8'
);

for (const r of results) {
  if (!r.ok) console.error(`FAIL ${r.name}: ${r.problems.join('; ')}`);
  else console.log(`ok   ${r.name}`);
}

console.log(`collab_convergence_score=${(passed / results.length).toFixed(4)} (${passed}/${results.length})`);
process.exit(passed === results.length ? 0 : 1);
