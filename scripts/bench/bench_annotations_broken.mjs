/* global console */
/**
 * E-001 control arm: a deliberately broken implementation that MUST fail the
 * same claim. It does the naive thing — a literal substring search over the
 * whole document, no whitespace flexibility, no block scoping, and note
 * numbering pinned to 1.
 *
 * If this clears the threshold the bench cannot tell working code from broken
 * code, and the gate refuses to decide.
 *
 * Run: node scripts/bench/bench_annotations_broken.mjs
 */
import { makeCases } from './annotation_cases.mjs';

const brokenApply = ({ markdown, selectedText, kind, noteText = '' }) => {
  const start = markdown.indexOf(selectedText);
  if (start === -1) throw new Error('not found');
  const end = start + selectedText.length;
  const text = markdown.slice(start, end);

  if (kind === 'highlight') {
    return `${markdown.slice(0, start)}<mark>${text}</mark>${markdown.slice(end)}`;
  }
  if (kind === 'underline') {
    return `${markdown.slice(0, start)}<u>${text}</u>${markdown.slice(end)}`;
  }
  if (!noteText.trim()) throw new Error('empty');
  const withRef = `${markdown.slice(0, start)}${text}[^1]${markdown.slice(end)}`;
  return `${withRef}\n\n[^1]: ${noteText.trim()}`;
};

const results = makeCases(brokenApply).map((testCase) => {
  let ok = false;
  try {
    ok = testCase.ok();
  } catch {
    ok = false;
  }
  return { id: testCase.id, ok };
});

const passed = results.filter((result) => result.ok).length;
for (const result of results.filter((r) => !r.ok)) {
  console.error(`control FAIL (expected) ${result.id}`);
}
console.log(
  `annotation_contract_score=${(passed / results.length).toFixed(4)} (${passed}/${results.length})`
);
