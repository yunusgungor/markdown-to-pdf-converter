export const PAGE_BREAK_TOKEN = '<<<PAGE_BREAK>>>';
export const KEEP_WITH_NEXT_TOKEN = '<<<KEEP_WITH_NEXT>>>';

export type MarkdownSection =
  | {
      type: 'section';
      /** What gets rendered: note references resolved, definitions removed. */
      content: string;
      /**
       * The raw slice this block came from. Annotation writes back into the
       * Markdown, so it must search the source, not the rendered form — the two
       * differ as soon as one note exists.
       */
      source: string;
      keepWithNext: boolean;
    }
  | { type: 'page-break' };

/** A `[^id]: text` definition, pulled out before the document is sectioned. */
const NOTE_DEFINITION = /^\[\^([^\]]+)\]:[ \t]*(.*)$/;
const NOTE_REFERENCE = /\[\^([^\]]+)\](?!:)/g;

/**
 * GFM footnotes only resolve inside a single ReactMarkdown instance, but this
 * app renders one instance per blank-line-separated section — so `[^1]` in
 * paragraph 3 and its definition at the end of the file never meet.
 *
 * Resolve them here instead: references become `<sup>` markers and the
 * definitions are re-emitted as one trailing "Notlar" section. Code fences are
 * left untouched, since `[^1]` inside a fence is literal text.
 */
export const extractNotes = (
  content: string
): { content: string; notes: { id: string; text: string }[] } => {
  const notes: { id: string; text: string }[] = [];
  const kept: string[] = [];
  let inCodeFence = false;

  for (const line of content.split(/\r?\n/)) {
    if (line.trim().startsWith('```')) {
      inCodeFence = !inCodeFence;
      kept.push(line);
      continue;
    }
    const definition = inCodeFence ? null : NOTE_DEFINITION.exec(line);
    if (definition) {
      notes.push({ id: definition[1], text: definition[2].trim() });
      continue;
    }
    kept.push(line);
  }

  return { content: kept.join('\n'), notes };
};

/** `[^3]` → `<sup>3</sup>`, skipping anything inside a fenced code block. */
export const resolveNoteReferences = (content: string): string => {
  let inCodeFence = false;
  return content
    .split(/\r?\n/)
    .map((line) => {
      if (line.trim().startsWith('```')) {
        inCodeFence = !inCodeFence;
        return line;
      }
      if (inCodeFence) return line;
      return line.replace(
        NOTE_REFERENCE,
        (_match, id: string) => `<sup class="note-ref">${id}</sup>`
      );
    })
    .join('\n');
};

export const splitMarkdownIntoBlocks = (content: string): string[] => {
  const lines = content.split(/\r?\n/);
  const blocks: string[] = [];
  let currentBlock: string[] = [];
  let inCodeFence = false;

  const flushBlock = () => {
    const block = currentBlock.join('\n').trim();
    if (block) {
      blocks.push(block);
    }
    currentBlock = [];
  };

  for (const line of lines) {
    const trimmedLine = line.trim();

    if (trimmedLine.startsWith('```')) {
      inCodeFence = !inCodeFence;
    }

    if (
      !inCodeFence &&
      (trimmedLine === PAGE_BREAK_TOKEN || trimmedLine === `<<<PAGE_BREAK>>>`)
    ) {
      flushBlock();
      blocks.push(PAGE_BREAK_TOKEN);
      continue;
    }

    if (
      !inCodeFence &&
      (trimmedLine === KEEP_WITH_NEXT_TOKEN ||
        trimmedLine === `<<<KEEP_WITH_NEXT>>>`)
    ) {
      flushBlock();
      blocks.push(KEEP_WITH_NEXT_TOKEN);
      continue;
    }

    if (!inCodeFence && trimmedLine === '') {
      flushBlock();
      continue;
    }

    currentBlock.push(line);
  }

  flushBlock();

  return blocks;
};

export const createMarkdownSections = (content: string): MarkdownSection[] => {
  const safeContent = content.trim() ? content : '_Doküman boş._';
  // Split the SOURCE, not a transformed copy: each section keeps its raw slice
  // so an annotation can be written back at the exact offset it came from.
  const blocks = splitMarkdownIntoBlocks(safeContent);
  const sections: MarkdownSection[] = [];
  const notes: { id: string; text: string }[] = [];
  let keepWithNext = false;

  for (const block of blocks) {
    if (block === PAGE_BREAK_TOKEN || block === `<<<PAGE_BREAK>>>`) {
      sections.push({ type: 'page-break' });
      keepWithNext = false;
      continue;
    }

    if (block === KEEP_WITH_NEXT_TOKEN || block === `<<<KEEP_WITH_NEXT>>>`) {
      keepWithNext = true;
      continue;
    }

    // A block that is nothing but `[^n]: ...` lines is a definition block: it
    // renders as part of the trailing notes list, never in place.
    const lines = block.split(/\r?\n/);
    const isDefinitionBlock = lines.every(
      (line) => !line.trim() || NOTE_DEFINITION.test(line)
    );
    if (isDefinitionBlock) {
      for (const line of lines) {
        const definition = NOTE_DEFINITION.exec(line);
        if (definition) notes.push({ id: definition[1], text: definition[2].trim() });
      }
      continue;
    }

    const isHeading = /^#{1,6}\s/.test(block);
    sections.push({
      type: 'section',
      content: resolveNoteReferences(block),
      source: block,
      keepWithNext: keepWithNext || isHeading,
    });
    keepWithNext = false;
  }

  // One trailing notes block, so a definition never lands mid-document and the
  // PDF export carries the notes with the text they annotate.
  if (notes.length > 0) {
    sections.push({
      type: 'section',
      content: [
        '## Notlar',
        ...notes.map((note) => `**${note.id}** — ${note.text}`),
      ].join('\n\n'),
      source: '',
      keepWithNext: false,
    });
  }

  return sections.length > 0
    ? sections
    : [
        {
          type: 'section',
          content: safeContent,
          source: safeContent,
          keepWithNext: false,
        },
      ];
};