import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import Preview from '../components/Preview';
import { createMarkdownSections } from '../utils/markdown';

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
});
