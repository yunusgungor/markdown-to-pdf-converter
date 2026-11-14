import { describe, it, expect } from 'vitest';
import {
  AnnotationError,
  applyAnnotation,
  findInSection,
  nextNoteId,
} from '../utils/annotations';
import {
  createMarkdownSections,
  extractNotes,
  resolveNoteReferences,
} from '../utils/markdown';

const base = 'Alpha beta gamma.\n\nSecond block here.';

describe('applyAnnotation', () => {
  it('wraps a highlight in <mark>', () => {
    expect(
      applyAnnotation({
        markdown: base,
        sectionContent: 'Alpha beta gamma.',
        selectedText: 'beta',
        kind: 'highlight',
      })
    ).toBe('Alpha <mark>beta</mark> gamma.\n\nSecond block here.');
  });

  it('wraps an underline in <u>', () => {
    expect(
      applyAnnotation({
        markdown: base,
        sectionContent: 'Alpha beta gamma.',
        selectedText: 'gamma',
        kind: 'underline',
      })
    ).toBe('Alpha beta <u>gamma</u>.\n\nSecond block here.');
  });

  it('adds a note reference and appends the definition', () => {
    const out = applyAnnotation({
      markdown: base,
      sectionContent: 'Alpha beta gamma.',
      selectedText: 'beta',
      kind: 'note',
      noteText: 'kontrol edilecek',
    });
    expect(out.startsWith('Alpha beta[^1] gamma.')).toBe(true);
    expect(out.endsWith('[^1]: kontrol edilecek')).toBe(true);
  });

  it('numbers a new note past existing footnotes', () => {
    const out = applyAnnotation({
      markdown: 'Text[^4]: x\n\nAlpha beta gamma.',
      sectionContent: 'Alpha beta gamma.',
      selectedText: 'Alpha',
      kind: 'note',
      noteText: 'yeni',
    });
    expect(out).toContain('[^5]');
    expect(out.endsWith('[^5]: yeni')).toBe(true);
  });

  it('rejects an empty note body', () => {
    expect(() =>
      applyAnnotation({
        markdown: base,
        sectionContent: 'Alpha beta gamma.',
        selectedText: 'beta',
        kind: 'note',
        noteText: '   ',
      })
    ).toThrow(AnnotationError);
  });

  it('matches across a source newline that the browser renders as a space', () => {
    expect(
      applyAnnotation({
        markdown: 'Alpha beta\ngamma delta.',
        sectionContent: 'Alpha beta\ngamma delta.',
        selectedText: 'beta gamma',
        kind: 'highlight',
      })
    ).toBe('Alpha <mark>beta\ngamma</mark> delta.');
  });

  it('scopes the match to the section it came from', () => {
    expect(
      applyAnnotation({
        markdown: 'repeat here.\n\nrepeat here.',
        sectionContent: 'repeat here.',
        selectedText: 'repeat',
        kind: 'highlight',
      })
    ).toBe('<mark>repeat</mark> here.\n\nrepeat here.');
  });

  it('throws when the selection is not in the source', () => {
    expect(() =>
      applyAnnotation({
        markdown: base,
        sectionContent: 'Alpha beta gamma.',
        selectedText: 'not present',
        kind: 'highlight',
      })
    ).toThrow(AnnotationError);
  });

  it('throws when the section is not in the document', () => {
    expect(() =>
      applyAnnotation({
        markdown: base,
        sectionContent: 'no such block',
        selectedText: 'Alpha',
        kind: 'highlight',
      })
    ).toThrow(AnnotationError);
  });

  it('annotates text inside a heading', () => {
    expect(
      applyAnnotation({
        markdown: '# Title here\n\nBody.',
        sectionContent: '# Title here',
        selectedText: 'Title',
        kind: 'highlight',
      })
    ).toBe('# <mark>Title</mark> here\n\nBody.');
  });

  it('keeps a previous annotation when a second one is applied', () => {
    const once = applyAnnotation({
      markdown: base,
      sectionContent: 'Alpha beta gamma.',
      selectedText: 'Alpha',
      kind: 'highlight',
    });
    const twice = applyAnnotation({
      markdown: once,
      sectionContent: '<mark>Alpha</mark> beta gamma.',
      selectedText: 'gamma',
      kind: 'underline',
    });
    expect(twice).toContain('<mark>Alpha</mark>');
    expect(twice).toContain('<u>gamma</u>');
  });

  it('rejects an empty selection', () => {
    expect(() =>
      applyAnnotation({
        markdown: base,
        sectionContent: 'Alpha beta gamma.',
        selectedText: '   ',
        kind: 'highlight',
      })
    ).toThrow(AnnotationError);
  });
});

describe('findInSection', () => {
  it('finds a direct substring', () => {
    expect(findInSection('hello world', 'world')).toEqual({
      start: 6,
      length: 5,
    });
  });

  it('returns null when absent', () => {
    expect(findInSection('hello world', 'nope')).toBeNull();
  });
});

describe('nextNoteId', () => {
  it('starts at 1', () => {
    expect(nextNoteId('no notes here')).toBe('1');
  });

  it('continues past the highest existing id', () => {
    expect(nextNoteId('a[^7] b[^2]')).toBe('8');
  });
});

describe('footnote pre-pass', () => {
  it('pulls definitions out of the body', () => {
    const { content, notes } = extractNotes('Text[^1] here.\n\n[^1]: the note');
    expect(content.trim()).toBe('Text[^1] here.');
    expect(notes).toEqual([{ id: '1', text: 'the note' }]);
  });

  it('leaves footnote syntax inside a code fence alone', () => {
    const { notes } = extractNotes('```\n[^1]: literal\n```');
    expect(notes).toEqual([]);
  });

  it('turns a reference into a superscript marker', () => {
    expect(resolveNoteReferences('Text[^3] here.')).toBe(
      'Text<sup class="note-ref">3</sup> here.'
    );
  });

  it('does not touch references inside a code fence', () => {
    expect(resolveNoteReferences('```\nText[^3]\n```')).toBe(
      '```\nText[^3]\n```'
    );
  });

  it('appends a trailing Notlar section with the definitions', () => {
    const sections = createMarkdownSections('Body[^1].\n\n[^1]: the note');
    const last = sections[sections.length - 1];
    expect(last.type).toBe('section');
    if (last.type === 'section') {
      expect(last.content).toContain('## Notlar');
      expect(last.content).toContain('the note');
    }
  });

  it('adds no notes section when there are no notes', () => {
    const sections = createMarkdownSections('Just text.');
    expect(
      sections.some(
        (section) =>
          section.type === 'section' && section.content.includes('## Notlar')
      )
    ).toBe(false);
  });
});
