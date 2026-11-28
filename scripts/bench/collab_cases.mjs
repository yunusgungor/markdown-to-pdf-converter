// Closed case set for E-003 (docs/experiments/E-003.md).
//
// Each case seeds two replicas from the same text, then lets both sides edit
// CONCURRENTLY (neither sees the other before the merge). The bench exchanges
// updates afterwards and checks that both replicas agree and that neither
// side's edit was silently dropped.
//
// `a`/`b` receive a Y.Text. `markers` must all survive the merge.
// `expected` (optional) is only set where Yjs ordering is deterministic;
// concurrent inserts at the same index are ordered by client id, so those
// cases assert convergence + survival instead of an exact string.

const applyDiff = (t, prev, next) => {
  let p = 0;
  const max = Math.min(prev.length, next.length);
  while (p < max && prev[p] === next[p]) p++;
  let s = 0;
  while (
    s < max - p &&
    prev[prev.length - 1 - s] === next[next.length - 1 - s]
  ) s++;
  t.delete(p, prev.length - p - s);
  t.insert(p, next.slice(p, next.length - s));
};

export const cases = [
  {
    name: 'disjoint-inserts',
    initial: 'first line\nsecond line\n',
    a: (t) => t.insert(0, '[A]'),
    b: (t) => t.insert(t.length, '[B]'),
    markers: ['[A]', '[B]'],
  },
  {
    name: 'same-sentence-both-edit',
    initial: 'The quick brown fox.\n',
    a: (t) => t.insert(4, 'very '),
    b: (t) => t.insert(10, 'sleepy '),
    markers: ['very ', 'sleepy '],
  },
  {
    name: 'alternating-interleaved',
    initial: 'base\n',
    a: (t) => {
      t.insert(4, 'A1');
      t.insert(6, 'A2');
    },
    b: (t) => {
      t.insert(4, 'B1');
      t.insert(6, 'B2');
    },
    markers: ['A1', 'A2', 'B1', 'B2'],
  },
  {
    name: 'overlapping-deletes',
    initial: '0123456789\n',
    a: (t) => t.delete(2, 4), // drops 2345
    b: (t) => t.delete(4, 4), // drops 4567
    markers: ['89'],
    expected: '0189\n',
  },
  {
    name: 'two-inserts-at-zero',
    initial: 'x\n',
    a: (t) => t.insert(0, 'A'),
    b: (t) => t.insert(0, 'B'),
    markers: ['A', 'B'],
  },
  {
    name: 'edit-next-to-unicode',
    initial: 'héllo \u{1F30D}\n',
    a: (t) => t.insert(0, '<A>'),
    b: (t) => t.insert(t.length, '<B>'),
    markers: ['<A>', '<B>', '\u{1F30D}'],
  },
  {
    name: 'newline-vs-same-line-edit',
    initial: 'alpha beta\n',
    a: (t) => t.insert(5, '\n'),
    b: (t) => t.insert(0, 'gamma '),
    markers: ['gamma ', 'alpha'],
  },
  {
    name: 'rapid-many-edits',
    initial: 'start\n',
    a: (t) => {
      for (let i = 0; i < 20; i++) t.insert(t.length, 'a' + i + ' ');
    },
    b: (t) => {
      for (let i = 0; i < 20; i++) t.insert(0, 'b' + i + ' ');
    },
    markers: ['a19 ', 'b19 '],
  },
  {
    name: 'offline-client-rejoins',
    initial: 'shared\n',
    a: (t) => {
      t.insert(0, 'offline-a ');
      t.insert(t.length, ' tail-a');
    },
    b: (t) => {
      t.insert(0, 'offline-b ');
      t.insert(t.length, ' tail-b');
    },
    markers: ['offline-a ', 'offline-b ', ' tail-a', ' tail-b'],
  },
  {
    name: 'identical-concurrent-insert',
    initial: 'seed\n',
    a: (t) => t.insert(4, 'SAME'),
    b: (t) => t.insert(4, 'SAME'),
    markerCounts: { SAME: 2 },
  },
  {
    name: 'minimal-diff-both-sides',
    initial: 'hello world\n',
    a: (t) => applyDiff(t, 'hello world\n', 'hello brave world\n'),
    b: (t) => applyDiff(t, 'hello world\n', 'Hello world\n'),
    markers: ['brave ', 'Hello'],
  },
  {
    name: 'annotation-markers-survive',
    initial: 'Some **bold** text and a note[^1].\n',
    a: (t) => t.insert(0, '<mark>hot</mark> '),
    b: (t) => t.insert(t.length, '\n\n[^9]: ikinci not\n'),
    markers: ['<mark>hot</mark>', '[^9]: ikinci not', '**bold**', '[^1]'],
  },
];
