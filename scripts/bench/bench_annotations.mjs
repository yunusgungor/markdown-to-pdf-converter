/* global console */
/**
 * E-001 measurement. Prints `annotation_contract_score=(x/y)` and writes one
 * JSONL verdict per case to scripts/bench/samples.jsonl.
 *
 * Deterministic: fixed inputs, no network, no clock.
 * Run: node scripts/bench/bench_annotations.mjs
 */
import { writeFileSync } from 'node:fs';
import { applyAnnotation } from './annotations_impl.mjs';
import { makeCases } from './annotation_cases.mjs';

// A case that throws is a failing case, never a crashed bench: the control arm
// is expected to blow up on the cases it cannot satisfy.
const results = makeCases(applyAnnotation).map((testCase) => {
  let ok = false;
  try {
    ok = testCase.ok();
  } catch {
    ok = false;
  }
  return { id: testCase.id, ok };
});

const passed = results.filter((result) => result.ok).length;

writeFileSync(
  'scripts/bench/samples.jsonl',
  results.map((result) => JSON.stringify(result)).join('\n') + '\n'
);

for (const result of results.filter((r) => !r.ok)) {
  console.error(`FAIL ${result.id}`);
}
console.log(
  `annotation_contract_score=${(passed / results.length).toFixed(4)} (${passed}/${results.length})`
);
