/**
 * E-002 control arm: the PRE-FIX behaviour. Sections carry no `source`, so the
 * toolbar can only hand back the rendered `content` — and searching the raw
 * Markdown for that fails as soon as one note exists.
 *
 * Must fail the claim, or the bench cannot tell the fix from the bug.
 *
 * Run: node scripts/bench/bench_annotation_roundtrip_broken.mjs
 */
/* global console */
import { applyAnnotation } from './annotations_impl.mjs';
import { createMarkdownSections as createFixedSections } from './markdown_impl.mjs';

const base = 'Alpha beta gamma.\n\nSecond block here.';

/** Pre-fix sections: `content` only, no raw `source`. */
const createMarkdownSections = (content) =>
  createFixedSections(content).map((section) =>
    section.type === 'section'
      ? { type: 'section', content: section.content, keepWithNext: section.keepWithNext }
      : section
  );

const firstSection = (markdown) => {
  const section = createMarkdownSections(markdown)[0];
  return section && section.type === 'section' ? section : null;
};

const throws = (fn) => {
  try {
    fn();
    return false;
  } catch {
    return true;
  }
};

const cases = [
  {
    id: 'section-carries-raw-source',
    ok: () => firstSection('Body[^1].\n\n[^1]: the note')?.source === 'Body[^1].',
  },
  {
    id: 'content-is-the-rendered-form',
    ok: () =>
      Boolean(firstSection('Body[^1].\n\n[^1]: the note')?.content.includes('<sup')),
  },
  {
    id: 'definition-block-leaves-the-body',
    ok: () =>
      createMarkdownSections('Body[^1].\n\n[^1]: the note').every(
        (section) =>
          section.type !== 'section' ||
          !section.content.includes('[^1]: the note')
      ),
  },
  {
    id: 'notes-render-as-trailing-section',
    ok: () => {
      const sections = createMarkdownSections('Body[^1].\n\n[^1]: the note');
      const last = sections[sections.length - 1];
      return (
        last.type === 'section' &&
        last.content.includes('Notlar') &&
        last.content.includes('the note')
      );
    },
  },
  {
    id: 'underline-applies-after-a-note-exists',
    ok: () => {
      const withNote = applyAnnotation({
        markdown: base,
        sectionContent: 'Alpha beta gamma.',
        selectedText: 'beta',
        kind: 'note',
        noteText: 'ilk not',
      });
      const section = firstSection(withNote);
      if (!section) return false;
      return applyAnnotation({
        markdown: withNote,
        sectionContent: section.content,
        selectedText: 'gamma',
        kind: 'underline',
      }).includes('<u>gamma</u>');
    },
  },
  {
    id: 'highlight-applies-after-a-note-exists',
    ok: () => {
      const withNote = applyAnnotation({
        markdown: base,
        sectionContent: 'Alpha beta gamma.',
        selectedText: 'beta',
        kind: 'note',
        noteText: 'ilk not',
      });
      const section = firstSection(withNote);
      if (!section) return false;
      return applyAnnotation({
        markdown: withNote,
        sectionContent: section.content,
        selectedText: 'Alpha',
        kind: 'highlight',
      }).includes('<mark>Alpha</mark>');
    },
  },
  {
    id: 'second-note-gets-the-next-id',
    ok: () => {
      const withNote = applyAnnotation({
        markdown: base,
        sectionContent: 'Alpha beta gamma.',
        selectedText: 'beta',
        kind: 'note',
        noteText: 'bir',
      });
      const section = firstSection(withNote);
      if (!section) return false;
      const second = applyAnnotation({
        markdown: withNote,
        sectionContent: section.content,
        selectedText: 'gamma',
        kind: 'note',
        noteText: 'iki',
      });
      return second.includes('[^2]') && second.includes('[^2]: iki');
    },
  },
  {
    id: 'rendered-content-would-have-failed',
    ok: () =>
      throws(() => {
        const withNote = applyAnnotation({
          markdown: base,
          sectionContent: 'Alpha beta gamma.',
          selectedText: 'beta',
          kind: 'note',
          noteText: 'ilk not',
        });
        const section = firstSection(withNote);
        applyAnnotation({
          markdown: withNote,
          sectionContent: section.content,
          selectedText: 'gamma',
          kind: 'underline',
        });
      }),
  },
  {
    id: 'plain-document-roundtrips',
    ok: () => {
      const section = firstSection(base);
      return (
        section?.content === 'Alpha beta gamma.' &&
        (section.source === undefined || section.source === 'Alpha beta gamma.')
      );
    },
  },
  {
    id: 'two-notes-accumulate-in-order',
    ok: () => {
      let md = base;
      for (const [text, note] of [
        ['Alpha', 'bir'],
        ['gamma', 'iki'],
      ]) {
        const section = firstSection(md);
        if (!section) return false;
        md = applyAnnotation({
          markdown: md,
          sectionContent: section.content,
          selectedText: text,
          kind: 'note',
          noteText: note,
        });
      }
      return (
        md.includes('[^1]: bir') &&
        md.includes('[^2]: iki') &&
        md.indexOf('[^1]: bir') < md.indexOf('[^2]: iki')
      );
    },
  },
];

const results = cases.map((testCase) => {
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
  `annotation_roundtrip_score=${(passed / results.length).toFixed(4)} (${passed}/${results.length})`
);
