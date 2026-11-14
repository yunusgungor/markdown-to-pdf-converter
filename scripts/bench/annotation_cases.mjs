/**
 * E-001 closed census: every behaviour the annotation contract promises.
 * Shared by the bench and by the control arm so both are judged on exactly the
 * same cases.
 */

const base = 'Alpha beta gamma.\n\nSecond block here.';

const throws = (fn) => {
  try {
    fn();
    return false;
  } catch {
    return true;
  }
};

export const makeCases = (apply) => [
  {
    id: 'highlight-exact',
    ok: () =>
      apply({
        markdown: base,
        sectionContent: 'Alpha beta gamma.',
        selectedText: 'beta',
        kind: 'highlight',
      }) === 'Alpha <mark>beta</mark> gamma.\n\nSecond block here.',
  },
  {
    id: 'underline-exact',
    ok: () =>
      apply({
        markdown: base,
        sectionContent: 'Alpha beta gamma.',
        selectedText: 'gamma',
        kind: 'underline',
      }) === 'Alpha beta <u>gamma</u>.\n\nSecond block here.',
  },
  {
    id: 'note-adds-ref-and-definition',
    ok: () => {
      const out = apply({
        markdown: base,
        sectionContent: 'Alpha beta gamma.',
        selectedText: 'beta',
        kind: 'note',
        noteText: 'kontrol edilecek',
      });
      return (
        out.startsWith('Alpha beta[^1] gamma.') &&
        out.endsWith('[^1]: kontrol edilecek')
      );
    },
  },
  {
    id: 'note-numbers-past-existing',
    ok: () => {
      const md = 'Text[^4]: x\n\nAlpha beta gamma.';
      const out = apply({
        markdown: md,
        sectionContent: 'Alpha beta gamma.',
        selectedText: 'Alpha',
        kind: 'note',
        noteText: 'yeni',
      });
      return out.includes('[^5]') && out.endsWith('[^5]: yeni');
    },
  },
  {
    id: 'note-rejects-empty-text',
    ok: () =>
      throws(() =>
        apply({
          markdown: base,
          sectionContent: 'Alpha beta gamma.',
          selectedText: 'beta',
          kind: 'note',
          noteText: '   ',
        })
      ),
  },
  {
    id: 'whitespace-flexible-match',
    ok: () => {
      const md = 'Alpha beta\ngamma delta.';
      const out = apply({
        markdown: md,
        sectionContent: 'Alpha beta\ngamma delta.',
        selectedText: 'beta gamma',
        kind: 'highlight',
      });
      return out === 'Alpha <mark>beta\ngamma</mark> delta.';
    },
  },
  {
    id: 'scopes-to-correct-block',
    ok: () => {
      const md = 'repeat here.\n\nrepeat here.';
      const out = apply({
        markdown: md,
        sectionContent: 'repeat here.',
        selectedText: 'repeat',
        kind: 'highlight',
      });
      return out === '<mark>repeat</mark> here.\n\nrepeat here.';
    },
  },
  {
    id: 'throws-when-selection-missing',
    ok: () =>
      throws(() =>
        apply({
          markdown: base,
          sectionContent: 'Alpha beta gamma.',
          selectedText: 'not present',
          kind: 'highlight',
        })
      ),
  },
  {
    id: 'throws-when-section-missing',
    ok: () =>
      throws(() =>
        apply({
          markdown: base,
          sectionContent: 'no such block',
          selectedText: 'Alpha',
          kind: 'highlight',
        })
      ),
  },
  {
    id: 'highlight-preserves-neighbours',
    ok: () => {
      const out = apply({
        markdown: base,
        sectionContent: 'Alpha beta gamma.',
        selectedText: 'Alpha',
        kind: 'highlight',
      });
      return out.endsWith('gamma.\n\nSecond block here.');
    },
  },
  {
    id: 'underline-preserves-neighbours',
    ok: () => {
      const out = apply({
        markdown: base,
        sectionContent: 'Alpha beta gamma.',
        selectedText: 'gamma',
        kind: 'underline',
      });
      return out.startsWith('Alpha beta <u>');
    },
  },
  {
    id: 'annotates-inside-heading',
    ok: () =>
      apply({
        markdown: '# Title here\n\nBody.',
        sectionContent: '# Title here',
        selectedText: 'Title',
        kind: 'highlight',
      }) === '# <mark>Title</mark> here\n\nBody.',
  },
  {
    id: 'note-definition-at-document-end',
    ok: () => {
      const out = apply({
        markdown: base,
        sectionContent: 'Second block here.',
        selectedText: 'Second',
        kind: 'note',
        noteText: 'ikinci blok',
      });
      return out.endsWith('\n\n[^1]: ikinci blok');
    },
  },
  {
    id: 'two-annotations-do-not-corrupt',
    ok: () => {
      const once = apply({
        markdown: base,
        sectionContent: 'Alpha beta gamma.',
        selectedText: 'Alpha',
        kind: 'highlight',
      });
      const twice = apply({
        markdown: once,
        sectionContent: '<mark>Alpha</mark> beta gamma.',
        selectedText: 'gamma',
        kind: 'underline',
      });
      return twice.includes('<mark>Alpha</mark>') && twice.includes('<u>gamma</u>');
    },
  },
  {
    id: 'empty-selection-rejected',
    ok: () =>
      throws(() =>
        apply({
          markdown: base,
          sectionContent: 'Alpha beta gamma.',
          selectedText: '   ',
          kind: 'highlight',
        })
      ),
  },
];
