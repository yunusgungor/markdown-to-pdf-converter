import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import Preview from '../components/Preview';
import { createMarkdownSections } from '../utils/markdown';
import { applyAnnotation } from '../utils/annotations';

// Mermaid pulls in a browser-only renderer; the assertions below are about the
// surrounding markup, so stub it out.
vi.mock('../components/Mermaid', () => ({
  default: ({ chart }: { chart: string }) => (
    <div data-testid="mermaid">{chart}</div>
  ),
}));

const renderMarkdown = (markdown: string) =>
  render(<Preview sections={createMarkdownSections(markdown)} />);

describe('Preview code rendering', () => {
  it('renders a fenced block as pre > code, not an inline chip', () => {
    const { container } = renderMarkdown('```ts\nconst a = 1;\n```');

    const pre = container.querySelector('pre');
    const code = pre?.querySelector('code');

    expect(pre).not.toBeNull();
    expect(code).not.toBeNull();
    expect(code?.textContent).toBe('const a = 1;');
    // The inline chip styling must not leak onto the block.
    expect(code?.className).not.toContain('bg-slate-100');
  });

  it('keeps inline code styled as a chip outside any pre', () => {
    const { container } = renderMarkdown('Use `npm install` to begin.');

    const code = container.querySelector('code');
    expect(container.querySelector('pre')).toBeNull();
    expect(code?.className).toContain('bg-slate-100');
  });

  it('routes a mermaid fenced block to the Mermaid component', () => {
    const { container, getByTestId } = renderMarkdown(
      '```mermaid\ngraph TD; A-->B;\n```'
    );

    expect(container.querySelector('pre')).toBeNull();
    expect(getByTestId('mermaid').textContent).toContain('graph TD');
  });

  it('still renders tables through the responsive wrapper', () => {
    const { container } = renderMarkdown('| A | B |\n| --- | --- |\n| 1 | 2 |');

    expect(container.querySelector('.table-responsive')).not.toBeNull();
    expect(container.querySelector('table')).not.toBeNull();
  });

  it('renders annotation <mark> and <u> instead of stripping them', () => {
    const { container } = renderMarkdown(
      'Alpha <mark>beta</mark> and <u>gamma</u> delta.'
    );

    expect(container.querySelector('mark')?.textContent).toBe('beta');
    expect(container.querySelector('u')?.textContent).toBe('gamma');
  });

  it('renders a note reference as a superscript', () => {
    const { container } = renderMarkdown('Body[^1].\n\n[^1]: the note');

    const sup = container.querySelector('sup.note-ref');
    expect(sup?.textContent).toBe('1');
  });

  it('renders the trailing Notlar section with the note body', () => {
    const { container } = renderMarkdown('Body[^1].\n\n[^1]: the note');

    expect(container.textContent).toContain('Notlar');
    expect(container.textContent).toContain('the note');
  });
});

describe('annotation round-trip through the preview', () => {
  const base = 'Alpha beta gamma.\n\nSecond block here.';

  it('shows an underline in the rendered document', () => {
    const markdown = applyAnnotation({
      markdown: base,
      sectionContent: 'Alpha beta gamma.',
      selectedText: 'gamma',
      kind: 'underline',
    });
    const { container } = renderMarkdown(markdown);
    expect(container.querySelector('u')?.textContent).toBe('gamma');
  });

  it('shows a note reference and its body after adding a note', () => {
    const markdown = applyAnnotation({
      markdown: base,
      sectionContent: 'Alpha beta gamma.',
      selectedText: 'beta',
      kind: 'note',
      noteText: 'kontrol edilecek',
    });
    const { container } = renderMarkdown(markdown);

    expect(container.querySelector('sup.note-ref')?.textContent).toBe('1');
    expect(container.textContent).toContain('Notlar');
    expect(container.textContent).toContain('kontrol edilecek');
  });

  it('still maps a second annotation after a note was added', () => {
    const withNote = applyAnnotation({
      markdown: base,
      sectionContent: 'Alpha beta gamma.',
      selectedText: 'beta',
      kind: 'note',
      noteText: 'ilk not',
    });

    // The section content handed back to the toolbar is the *rendered* form
    // (references resolved, definitions pulled out), so a second annotation
    // must still find its source span.
    const sections = createMarkdownSections(withNote);
    const first = sections[0];
    expect(first.type).toBe('section');
    if (first.type !== 'section') return;

    const second = applyAnnotation({
      markdown: withNote,
      sectionContent: first.source,
      selectedText: 'gamma',
      kind: 'underline',
    });
    expect(second).toContain('<u>gamma</u>');
  });
});
