/**
 * E-002 subject: the section renderer, as it behaves after the fix — each
 * section carries its raw `source` next to the rendered `content`.
 *
 * Mirrors utils/markdown.ts. Kept dependency-free so the bench runs on plain
 * Node without a TS loader.
 */

const PAGE_BREAK_TOKEN = '<<<PAGE_BREAK>>>';
const KEEP_WITH_NEXT_TOKEN = '<<<KEEP_WITH_NEXT>>>';

const NOTE_DEFINITION = /^\[\^([^\]]+)\]:[ \t]*(.*)$/;
const NOTE_REFERENCE = /\[\^([^\]]+)\](?!:)/g;

export const resolveNoteReferences = (content) => {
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
        (_match, id) => `<sup class="note-ref">${id}</sup>`
      );
    })
    .join('\n');
};

const splitMarkdownIntoBlocks = (content) => {
  const lines = content.split(/\r?\n/);
  const blocks = [];
  let currentBlock = [];
  let inCodeFence = false;

  const flushBlock = () => {
    const block = currentBlock.join('\n').trim();
    if (block) blocks.push(block);
    currentBlock = [];
  };

  for (const line of lines) {
    const trimmedLine = line.trim();
    if (trimmedLine.startsWith('```')) inCodeFence = !inCodeFence;

    if (!inCodeFence && (trimmedLine === PAGE_BREAK_TOKEN || trimmedLine === '<<<PAGE_BREAK>>>')) {
      flushBlock();
      blocks.push(PAGE_BREAK_TOKEN);
      continue;
    }
    if (!inCodeFence && (trimmedLine === KEEP_WITH_NEXT_TOKEN || trimmedLine === '<<<KEEP_WITH_NEXT>>>')) {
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

export const createMarkdownSections = (content) => {
  const safeContent = content.trim() ? content : '_Doküman boş._';
  const blocks = splitMarkdownIntoBlocks(safeContent);
  const sections = [];
  const notes = [];
  let keepWithNext = false;

  for (const block of blocks) {
    if (block === PAGE_BREAK_TOKEN || block === '<<<PAGE_BREAK>>>') {
      sections.push({ type: 'page-break' });
      keepWithNext = false;
      continue;
    }
    if (block === KEEP_WITH_NEXT_TOKEN || block === '<<<KEEP_WITH_NEXT>>>') {
      keepWithNext = true;
      continue;
    }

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
    : [{ type: 'section', content: safeContent, source: safeContent, keepWithNext: false }];
};
