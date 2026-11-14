/**
 * Annotations are written *into* the Markdown, not stored beside it: the
 * document stays portable and the PDF export picks them up for free.
 *
 *   highlight → <mark>text</mark>
 *   underline → <u>text</u>
 *   note      → text[^3]  +  "[^3]: ..." appended at the end
 *
 * Contract measured by E-001 (scripts/bench/bench_annotations.mjs).
 */

export type AnnotationKind = 'highlight' | 'underline' | 'note';

export class AnnotationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AnnotationError';
  }
}

const escapeRegExp = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The DOM hands back the *rendered* text, where a soft line break inside a
 * paragraph is a single space but the source still carries "\n". Match on a
 * whitespace-flexible pattern instead of a literal substring.
 */
export const findInSection = (
  sectionContent: string,
  selectedText: string
): { start: number; length: number } | null => {
  const needle = selectedText.trim();
  if (!needle) return null;

  const direct = sectionContent.indexOf(needle);
  if (direct !== -1) return { start: direct, length: needle.length };

  const pattern = new RegExp(escapeRegExp(needle).replace(/\s+/g, '\\s+'));
  const match = pattern.exec(sectionContent);
  if (!match) return null;
  return { start: match.index, length: match[0].length };
};

/** Highest existing `[^n]` number + 1, so a new note never collides. */
export const nextNoteId = (markdown: string): string => {
  const ids = [...markdown.matchAll(/\[\^([^\]]+)\]/g)]
    .map((match) => Number(match[1]))
    .filter((value) => Number.isFinite(value));
  return String((ids.length ? Math.max(...ids) : 0) + 1);
};

export interface ApplyAnnotationOptions {
  markdown: string;
  /** The block the selection came from — scopes the search to that block. */
  sectionContent: string;
  selectedText: string;
  kind: AnnotationKind;
  /** Required for `note`. */
  noteText?: string;
}

export const applyAnnotation = ({
  markdown,
  sectionContent,
  selectedText,
  kind,
  noteText = '',
}: ApplyAnnotationOptions): string => {
  const sectionStart = markdown.indexOf(sectionContent);
  if (sectionStart === -1) {
    throw new AnnotationError(
      'Seçim belge içinde bulunamadı. Sayfayı yenileyip tekrar deneyin.'
    );
  }

  const hit = findInSection(sectionContent, selectedText);
  if (!hit) {
    throw new AnnotationError(
      'Seçilen metin kaynak Markdown içinde bulunamadı. Daha kısa bir parça seçin.'
    );
  }

  const start = sectionStart + hit.start;
  const end = start + hit.length;
  const text = markdown.slice(start, end);

  if (kind === 'highlight') {
    return `${markdown.slice(0, start)}<mark>${text}</mark>${markdown.slice(end)}`;
  }

  if (kind === 'underline') {
    return `${markdown.slice(0, start)}<u>${text}</u>${markdown.slice(end)}`;
  }

  const trimmedNote = noteText.trim();
  if (!trimmedNote) {
    throw new AnnotationError('Not metni boş olamaz.');
  }
  const id = nextNoteId(markdown);
  const withRef = `${markdown.slice(0, start)}${text}[^${id}]${markdown.slice(end)}`;
  return `${withRef}\n\n[^${id}]: ${trimmedNote}`;
};
