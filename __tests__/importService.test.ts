import { describe, it, expect } from 'vitest';
import {
  ImportError,
  detectKind,
  groupPdfItemsIntoLines,
  htmlToMarkdown,
  normalizeUrl,
  pdfLinesToMarkdown,
  titleFromUrl,
} from '../importService';

describe('normalizeUrl', () => {
  it('adds https when the scheme is missing', () => {
    expect(normalizeUrl('example.com/post')).toBe('https://example.com/post');
  });

  it('keeps an existing scheme and query string', () => {
    expect(normalizeUrl('http://a.dev/x?y=1')).toBe('http://a.dev/x?y=1');
  });

  it('trims surrounding whitespace', () => {
    expect(normalizeUrl('  https://a.dev  ')).toBe('https://a.dev/');
  });

  it.each(['', '   '])('rejects an empty value (%s)', (value) => {
    expect(() => normalizeUrl(value)).toThrow(ImportError);
  });

  it.each(['javascript:alert(1)', 'file:///etc/passwd', 'data:text/html,hi'])(
    'rejects the %s scheme',
    (value) => {
      expect(() => normalizeUrl(value)).toThrow(ImportError);
    }
  );
});

describe('detectKind', () => {
  it('detects PDF by content type', () => {
    expect(detectKind('https://x.dev/download', 'application/pdf')).toBe('pdf');
  });

  it('detects PDF by extension', () => {
    expect(detectKind('https://x.dev/paper.PDF')).toBe('pdf');
  });

  it('detects markdown by extension', () => {
    expect(detectKind('https://raw.dev/README.md')).toBe('markdown');
  });

  it('detects markdown by content type', () => {
    expect(detectKind('https://x.dev/file', 'text/markdown; charset=utf-8')).toBe(
      'markdown'
    );
  });

  it('treats a plain web page as html', () => {
    expect(detectKind('https://blog.dev/my-post', 'text/html')).toBe('html');
  });

  it('ignores the query string when reading the extension', () => {
    expect(detectKind('https://x.dev/a.pdf?token=1')).toBe('pdf');
  });
});

describe('titleFromUrl', () => {
  it('humanises the last path segment', () => {
    expect(titleFromUrl('https://blog.dev/how-to-build-a-thing')).toBe(
      'how to build a thing'
    );
  });

  it('strips the file extension', () => {
    expect(titleFromUrl('https://x.dev/docs/guide.pdf')).toBe('guide');
  });

  it('falls back to the hostname for a root URL', () => {
    expect(titleFromUrl('https://example.com/')).toBe('example.com');
  });

  it('falls back to a label for an unparsable value', () => {
    expect(titleFromUrl('not a url')).toBe('İçe aktarılan belge');
  });
});

describe('groupPdfItemsIntoLines', () => {
  const item = (str: string, x: number, y: number, width = str.length * 6) => ({
    str,
    width,
    transform: [1, 0, 0, 1, x, y],
  });

  it('joins runs that share a baseline, ordered by x, restoring the space between them', () => {
    const lines = groupPdfItemsIntoLines([
      item('World', 60, 700),
      item('Hello', 10, 700),
    ]);
    expect(lines).toEqual([{ y: 700, text: 'Hello World' }]);
  });

  it('separates runs on different baselines', () => {
    const lines = groupPdfItemsIntoLines([
      item('first', 10, 700),
      item('second', 10, 688),
    ]);
    expect(lines.map((line) => line.text)).toEqual(['first', 'second']);
  });

  it('tolerates sub-pixel baseline drift', () => {
    const lines = groupPdfItemsIntoLines([
      item('one', 10, 700),
      item('two', 40, 700.8),
    ]);
    expect(lines).toHaveLength(1);
  });

  it('drops whitespace-only runs', () => {
    expect(groupPdfItemsIntoLines([item('   ', 10, 700)])).toHaveLength(0);
  });
});

describe('pdfLinesToMarkdown', () => {
  it('returns an empty string for no lines', () => {
    expect(pdfLinesToMarkdown([])).toBe('');
  });

  it('merges lines inside a paragraph and splits on larger gaps', () => {
    const markdown = pdfLinesToMarkdown([
      { y: 700, text: 'First line' },
      { y: 688, text: 'continues here.' },
      { y: 640, text: 'Second paragraph.' },
    ]);
    expect(markdown).toBe('First line continues here.\n\nSecond paragraph.');
  });

  it('re-joins a hyphenated word split across lines', () => {
    expect(
      pdfLinesToMarkdown([
        { y: 700, text: 'inter-' },
        { y: 688, text: 'national' },
      ])
    ).toBe('international');
  });

  it('keeps a trailing hyphen before a capitalised word', () => {
    expect(
      pdfLinesToMarkdown([
        { y: 700, text: 'e-' },
        { y: 688, text: 'Commerce' },
      ])
    ).toBe('e- Commerce');
  });
});

describe('htmlToMarkdown', () => {
  const page = (body: string, title = 'My Post') =>
    `<html><head><title>${title}</title></head><body>${body}</body></html>`;

  it('converts headings, paragraphs, and inline marks', () => {
    const markdown = htmlToMarkdown(
      page(
        '<article><h1>Title</h1><p>Hello <strong>bold</strong> and <em>italic</em>.</p></article>'
      ),
      'https://blog.dev/post'
    );
    expect(markdown).toContain('# Title');
    expect(markdown).toContain('**bold**');
    expect(markdown).toContain('*italic*');
  });

  it('absolutises relative links and images', () => {
    const markdown = htmlToMarkdown(
      page(
        '<article><p><a href="/next">next</a><img src="/img/a.png" alt="A"></p></article>'
      ),
      'https://blog.dev/post'
    );
    expect(markdown).toContain('[next](https://blog.dev/next)');
    expect(markdown).toContain('![A](https://blog.dev/img/a.png)');
  });

  it('converts lists and ordered lists', () => {
    const markdown = htmlToMarkdown(
      page('<article><ul><li>one</li><li>two</li></ul><ol><li>first</li></ol></article>'),
      'https://blog.dev/post'
    );
    expect(markdown).toContain('- one');
    expect(markdown).toContain('- two');
    expect(markdown).toContain('1. first');
  });

  it('converts fenced code blocks with a language', () => {
    const markdown = htmlToMarkdown(
      page('<article><pre><code class="language-ts">const a = 1;</code></pre></article>'),
      'https://blog.dev/post'
    );
    expect(markdown).toContain('```ts');
    expect(markdown).toContain('const a = 1;');
  });

  it('converts tables to GFM with an escaped pipe', () => {
    const markdown = htmlToMarkdown(
      page(
        '<article><table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>x|y</td></tr></table></article>'
      ),
      'https://blog.dev/post'
    );
    expect(markdown).toContain('| A | B |');
    expect(markdown).toContain('| --- | --- |');
    expect(markdown).toContain('x\\|y');
  });

  it('drops scripts, nav, and footer noise', () => {
    const markdown = htmlToMarkdown(
      page(
        '<nav>menu</nav><article><p>Body text.</p></article><footer>copyright</footer><script>evil()</script>'
      ),
      'https://blog.dev/post'
    );
    expect(markdown).not.toContain('menu');
    expect(markdown).not.toContain('copyright');
    expect(markdown).not.toContain('evil');
    expect(markdown).toContain('Body text.');
  });

  it('drops javascript: links but keeps their text', () => {
    const markdown = htmlToMarkdown(
      page('<article><p><a href="javascript:alert(1)">click</a></p></article>'),
      'https://blog.dev/post'
    );
    expect(markdown).toContain('click');
    expect(markdown).not.toContain('javascript:');
  });

  it('prefers the article body over the whole document', () => {
    const markdown = htmlToMarkdown(
      page(
        '<div>sidebar junk</div><article><h2>Real</h2><p>Article content here.</p></article>'
      ),
      'https://blog.dev/post'
    );
    expect(markdown).toContain('Article content here.');
    expect(markdown).not.toContain('sidebar junk');
  });

  it('uses the page title as an H1 when the article has no heading', () => {
    const markdown = htmlToMarkdown(
      page('<article><p>Only a paragraph.</p></article>', 'Fallback Title'),
      'https://blog.dev/post'
    );
    expect(markdown.startsWith('# Fallback Title')).toBe(true);
  });
});
