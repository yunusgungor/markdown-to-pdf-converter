/**
 * Import anything the user has — a local PDF, a Markdown file, a blog URL,
 * a PDF link — and turn it into Markdown for the editor.
 *
 * Browser-only: every network call is a plain fetch, so CORS decides what works
 * directly. When a site blocks it, the page is retried through a public reader
 * that returns Markdown (r.jina.ai); the UI says so, because that means the URL
 * leaves the browser.
 */

const READER_BASE = 'https://r.jina.ai/';
const MARKDOWN_EXTENSIONS = ['.md', '.markdown', '.mdx', '.txt'];
const READER_PREAMBLE = /^(Title|URL Source|Published Time|Markdown Content):.*$/gim;

export type ImportKind = 'markdown' | 'pdf' | 'html';
export type ImportVia = 'direct' | 'reader';

export interface ImportResult {
  markdown: string;
  title: string;
  via: ImportVia;
}

export class ImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImportError';
  }
}

/** "example.com/post" → "https://example.com/post"; rejects non-http schemes. */
export const normalizeUrl = (raw: string): string => {
  const value = raw.trim();
  if (!value) throw new ImportError('Bir bağlantı girin.');
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(value)
    ? value
    : `https://${value}`;
  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new ImportError('Geçerli bir bağlantı değil.');
  }
  if (!/^https?:$/.test(parsed.protocol)) {
    throw new ImportError('Yalnızca http:// ve https:// bağlantıları destekleniyor.');
  }
  return parsed.href;
};

const pathOf = (value: string): string => {
  try {
    return new URL(value).pathname.toLowerCase();
  } catch {
    return value.toLowerCase().split(/[?#]/)[0];
  }
};

export const detectKind = (
  nameOrUrl: string,
  contentType = ''
): ImportKind => {
  const type = contentType.toLowerCase();
  if (type.includes('application/pdf')) return 'pdf';
  if (type.includes('text/markdown') || type.includes('text/plain')) {
    return 'markdown';
  }
  const path = pathOf(nameOrUrl);
  if (path.endsWith('.pdf')) return 'pdf';
  if (MARKDOWN_EXTENSIONS.some((ext) => path.endsWith(ext))) return 'markdown';
  return 'html';
};

/** Best-effort title from a URL path, used when the page itself has none. */
export const titleFromUrl = (url: string): string => {
  try {
    const { pathname, hostname } = new URL(url);
    const last = pathname.split('/').filter(Boolean).pop();
    if (!last) return hostname;
    const cleaned = decodeURIComponent(last)
      .replace(/\.(md|markdown|mdx|txt|pdf|html?)$/i, '')
      .replace(/[-_]+/g, ' ')
      .trim();
    return cleaned || hostname;
  } catch {
    return 'İçe aktarılan belge';
  }
};

/* ------------------------------------------------------------------ */
/* PDF                                                                 */
/* ------------------------------------------------------------------ */

interface PdfTextItem {
  str: string;
  transform: number[];
  /** Advance width in PDF points; pdf.js always supplies it, but be tolerant. */
  width?: number;
}

interface PdfLine {
  y: number;
  text: string;
}

const loadPdfjs = async () => {
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = (worker as { default: string }).default;
  return pdfjs;
};

/**
 * pdf.js hands back positioned glyph runs, not lines. Runs sharing a baseline
 * are one line; lines separated by more than ~1.6x the usual leading start a
 * new paragraph.
 */
export const groupPdfItemsIntoLines = (items: PdfTextItem[]): PdfLine[] => {
  const buckets: {
    y: number;
    parts: { x: number; end: number; str: string }[];
  }[] = [];

  for (const item of items) {
    const str = item.str;
    if (!str || !str.trim()) continue;
    const y = Math.round(item.transform[5]);
    const x = item.transform[4];
    const end = x + (item.width ?? 0);
    const bucket = buckets.find((b) => Math.abs(b.y - y) <= 2);
    if (bucket) {
      bucket.parts.push({ x, end, str });
    } else {
      buckets.push({ y, parts: [{ x, end, str }] });
    }
  }

  return buckets
    .map((bucket) => {
      const ordered = bucket.parts.sort((a, b) => a.x - b.x);
      // PDF runs are positioned, not spaced: a gap between two runs is a real
      // space that no glyph carries, so re-insert it.
      let text = '';
      let previousEnd: number | null = null;
      for (const part of ordered) {
        if (previousEnd !== null && part.x - previousEnd > 1) {
          text += ' ';
        }
        text += part.str;
        previousEnd = part.end;
      }
      return {
        y: bucket.y,
        text: text.replace(/\s+/g, ' ').trim(),
      };
    })
    .filter((line) => line.text.length > 0);
};

export const pdfLinesToMarkdown = (lines: PdfLine[]): string => {
  if (lines.length === 0) return '';

  const gaps = lines
    .slice(1)
    .map((line, index) => Math.abs(lines[index].y - line.y))
    .filter((gap) => gap > 0)
    .sort((a, b) => a - b);
  // Body leading is the *lower* end of the gap distribution — the paragraph
  // gaps we are hunting for are the upper end, so a median would erase the
  // very signal we need. A quarter percentile is the leading, and one outlier
  // tight line cannot drag it down.
  const leading = gaps.length
    ? gaps[Math.floor(gaps.length * 0.25)]
    : 0;
  const paragraphGap = Math.max(leading * 1.6, leading + 4);

  const paragraphs: string[] = [];
  let current = '';

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const previous = lines[i - 1];
    const isNewParagraph =
      i === 0 ||
      (previous !== undefined && Math.abs(previous.y - line.y) > paragraphGap);

    if (isNewParagraph && current.trim()) {
      paragraphs.push(current.trim());
      current = '';
    }

    if (!current) {
      current = line.text;
    } else if (current.endsWith('-') && /^[a-zçğıöşü]/.test(line.text)) {
      // De-hyphenate words split across a line break.
      current = `${current.slice(0, -1)}${line.text}`;
    } else {
      current = `${current} ${line.text}`;
    }
  }
  if (current.trim()) paragraphs.push(current.trim());

  return paragraphs.join('\n\n');
};

export const extractPdfMarkdown = async (data: ArrayBuffer): Promise<string> => {
  const pdfjs = await loadPdfjs();
  // pdf.js takes ownership of the buffer, so hand it a copy.
  const loadingTask = pdfjs.getDocument({ data: data.slice(0) });
  const document = await loadingTask.promise;
  const pages: string[] = [];

  try {
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      const lines = groupPdfItemsIntoLines(content.items as PdfTextItem[]);
      const markdown = pdfLinesToMarkdown(lines);
      if (markdown) pages.push(markdown);
    }
  } finally {
    // Frees the worker; PDFDocumentProxy itself has no destroy().
    await loadingTask.destroy();
  }

  if (pages.length === 0) {
    throw new ImportError(
      'PDF içinde seçilebilir metin bulunamadı (taranmış görsel olabilir).'
    );
  }
  return pages.join('\n\n');
};

/* ------------------------------------------------------------------ */
/* HTML → Markdown                                                     */
/* ------------------------------------------------------------------ */

const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'NAV',
  'HEADER',
  'FOOTER',
  'ASIDE',
  'FORM',
  'BUTTON',
  'SELECT',
  'SVG',
  'IFRAME',
  'TEMPLATE',
]);

const MAIN_SELECTORS = [
  'article',
  'main',
  '[role="main"]',
  '.post-content',
  '.entry-content',
  '.article-body',
  '.markdown-body',
  '#content',
];

const absolutize = (value: string, base: string): string => {
  try {
    return new URL(value, base).href;
  } catch {
    return value;
  }
};

const renderInline = (node: Node, base: string): string => {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent ?? '').replace(/\s+/g, ' ');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';

  const element = node as HTMLElement;
  if (SKIP_TAGS.has(element.tagName)) return '';

  const inner = Array.from(element.childNodes)
    .map((child) => renderInline(child, base))
    .join('');

  switch (element.tagName) {
    case 'STRONG':
    case 'B':
      return inner.trim() ? `**${inner.trim()}**` : '';
    case 'EM':
    case 'I':
      return inner.trim() ? `*${inner.trim()}*` : '';
    case 'DEL':
    case 'S':
      return inner.trim() ? `~~${inner.trim()}~~` : '';
    case 'CODE':
      return inner.trim() ? `\`${inner.trim()}\`` : '';
    case 'BR':
      return '\n';
    case 'A': {
      const href = element.getAttribute('href');
      const text = inner.trim();
      if (!href || /^javascript:/i.test(href)) return text;
      return text ? `[${text}](${absolutize(href, base)})` : '';
    }
    case 'IMG': {
      const src = element.getAttribute('src');
      if (!src || /^data:/i.test(src)) return '';
      const alt = (element.getAttribute('alt') ?? '').trim();
      return `![${alt}](${absolutize(src, base)})`;
    }
    default:
      return inner;
  }
};

const renderTable = (table: Element, base: string): string => {
  const rows = Array.from(table.querySelectorAll('tr')).map((row) =>
    Array.from(row.querySelectorAll('th,td')).map((cell) =>
      renderInline(cell, base).trim().replace(/\|/g, '\\|').replace(/\n/g, ' ')
    )
  );
  const usable = rows.filter((row) => row.some((cell) => cell.length > 0));
  if (usable.length === 0) return '';

  const width = Math.max(...usable.map((row) => row.length));
  const pad = (row: string[]) =>
    Array.from({ length: width }, (_, index) => row[index] ?? '');

  const header = pad(usable[0]);
  return [
    `| ${header.join(' | ')} |`,
    `| ${header.map(() => '---').join(' | ')} |`,
    ...usable.slice(1).map((row) => `| ${pad(row).join(' | ')} |`),
  ].join('\n');
};

const renderBlocks = (root: Element, base: string): string[] => {
  const blocks: string[] = [];

  const walk = (element: Element) => {
    for (const child of Array.from(element.children)) {
      const tag = child.tagName;
      if (SKIP_TAGS.has(tag)) continue;

      const heading = /^H([1-6])$/.exec(tag);
      if (heading) {
        const text = renderInline(child, base).trim();
        if (text) blocks.push(`${'#'.repeat(Number(heading[1]))} ${text}`);
        continue;
      }

      if (tag === 'P') {
        const text = renderInline(child, base).trim();
        if (text) blocks.push(text);
        continue;
      }

      if (tag === 'PRE') {
        const code = (child.textContent ?? '').replace(/\s+$/, '');
        if (!code.trim()) continue;
        const language =
          /language-([\w-]+)/.exec(
            child.querySelector('code')?.className ?? child.className
          )?.[1] ?? '';
        blocks.push(`\`\`\`${language}\n${code}\n\`\`\``);
        continue;
      }

      if (tag === 'UL' || tag === 'OL') {
        Array.from(child.querySelectorAll(':scope > li')).forEach(
          (item, index) => {
            const text = renderInline(item, base).trim();
            if (text) {
              blocks.push(`${tag === 'OL' ? `${index + 1}.` : '-'} ${text}`);
            }
          }
        );
        continue;
      }

      if (tag === 'BLOCKQUOTE') {
        const text = renderInline(child, base).trim();
        if (text) blocks.push(text.split('\n').map((l) => `> ${l}`).join('\n'));
        continue;
      }

      if (tag === 'TABLE') {
        const table = renderTable(child, base);
        if (table) blocks.push(table);
        continue;
      }

      if (tag === 'HR') {
        blocks.push('---');
        continue;
      }

      if (tag === 'FIGURE') {
        const image = child.querySelector('img');
        if (image) {
          const rendered = renderInline(image, base);
          if (rendered) blocks.push(rendered);
        }
        const caption = child.querySelector('figcaption');
        if (caption) {
          const text = renderInline(caption, base).trim();
          if (text) blocks.push(`*${text}*`);
        }
        continue;
      }

      walk(child);
    }
  };

  walk(root);
  return blocks;
};

/** Pick the element that most likely holds the article body. */
export const pickContentRoot = (doc: Document): Element => {
  const body = doc.body ?? doc.documentElement;
  let best: Element = body;
  let bestLength = 0;

  for (const selector of MAIN_SELECTORS) {
    for (const candidate of Array.from(doc.querySelectorAll(selector))) {
      const length = (candidate.textContent ?? '').trim().length;
      if (length > bestLength) {
        best = candidate;
        bestLength = length;
      }
    }
  }

  // A "main" element holding a couple of words is usually a layout wrapper.
  return bestLength > 200 ? best : body;
};

export const htmlToMarkdown = (html: string, url: string): string => {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc
    .querySelectorAll(
      'script, style, noscript, nav, header, footer, aside, form, button, svg, iframe'
    )
    .forEach((node) => node.remove());

  const root = pickContentRoot(doc);
  const blocks = renderBlocks(root, url);

  const pageTitle = (doc.querySelector('title')?.textContent ?? '').trim();
  const firstHeading = root.querySelector('h1')?.textContent?.trim() ?? '';
  const title = firstHeading || pageTitle;

  if (title && !blocks.some((block) => block.replace(/^#+\s*/, '') === title)) {
    blocks.unshift(`# ${title}`);
  }

  return blocks.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
};

/* ------------------------------------------------------------------ */
/* Sources                                                             */
/* ------------------------------------------------------------------ */

const stripReaderPreamble = (text: string): string =>
  text.replace(READER_PREAMBLE, '').replace(/^\s*\n+/, '').trim();

const fetchViaReader = async (url: string): Promise<string> => {
  let response: Response;
  try {
    response = await fetch(`${READER_BASE}${url}`);
  } catch {
    throw new ImportError(
      'Bağlantıya ulaşılamadı. Site tarayıcıdan erişimi engelliyor olabilir.'
    );
  }
  if (!response.ok) {
    throw new ImportError(
      `Sayfa okunamadı (HTTP ${response.status}). Bağlantıyı kontrol edin.`
    );
  }
  const text = stripReaderPreamble(await response.text());
  if (!text) throw new ImportError('Sayfadan metin çıkarılamadı.');
  return text;
};

export const importFromUrl = async (rawUrl: string): Promise<ImportResult> => {
  const url = normalizeUrl(rawUrl);
  const fallbackTitle = titleFromUrl(url);

  try {
    const response = await fetch(url);
    if (!response.ok) throw new ImportError(`HTTP ${response.status}`);

    const contentType = response.headers.get('content-type') ?? '';
    const kind = detectKind(url, contentType);

    if (kind === 'pdf') {
      const markdown = await extractPdfMarkdown(await response.arrayBuffer());
      return { markdown, title: fallbackTitle, via: 'direct' };
    }

    if (kind === 'markdown') {
      const text = await response.text();
      if (!text.trim()) throw new ImportError('Dosya boş.');
      return { markdown: text, title: fallbackTitle, via: 'direct' };
    }

    const markdown = htmlToMarkdown(await response.text(), url);
    if (markdown.length >= 200) {
      return { markdown, title: fallbackTitle, via: 'direct' };
    }
    throw new ImportError('Sayfa içeriği çok kısa.');
  } catch {
    // CORS, a 403 wall, or a JavaScript-rendered page: retry through the reader.
    const markdown = await fetchViaReader(url);
    return { markdown, title: fallbackTitle, via: 'reader' };
  }
};

export const importFromFile = async (file: File): Promise<ImportResult> => {
  const title = file.name.replace(/\.(md|markdown|mdx|txt|pdf)$/i, '');
  const kind = detectKind(file.name, file.type);

  if (kind === 'pdf') {
    const markdown = await extractPdfMarkdown(await file.arrayBuffer());
    return { markdown, title, via: 'direct' };
  }

  const text = await file.text();
  if (!text.trim()) throw new ImportError('Dosya boş.');
  return { markdown: text, title, via: 'direct' };
};
