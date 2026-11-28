import React, { useRef } from 'react';
import {
  Bold,
  Italic,
  Heading2,
  List,
  ListOrdered,
  CheckSquare,
  Code,
  Table,
  Quote,
  Sigma,
  GitBranch,
} from 'lucide-react';

export interface EditorProps {
  markdown: string;
  onChange: (value: string) => void;
  isEditorVisible: boolean;
  editorWidth: number;
  /** Kept in the contract: App pauses transitions while a resize is dragging. */
  isResizing?: boolean;
}

const Editor: React.FC<EditorProps> = ({
  markdown,
  onChange,
  isEditorVisible,
  editorWidth,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const applyFormat = (prefix: string, suffix: string = '', defaultPlaceholder: string = '') => {
    const el = textareaRef.current;
    if (!el) return;

    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = markdown.substring(start, end);

    const replacement = selected.length > 0 ? `${prefix}${selected}${suffix}` : `${prefix}${defaultPlaceholder}${suffix}`;
    const nextValue = markdown.substring(0, start) + replacement + markdown.substring(end);

    onChange(nextValue);

    requestAnimationFrame(() => {
      el.focus();
      if (selected.length > 0) {
        el.setSelectionRange(start + prefix.length, end + prefix.length);
      } else {
        el.setSelectionRange(start + prefix.length, start + prefix.length + defaultPlaceholder.length);
      }
    });
  };

  const lineCount = markdown.split('\n').length;

  const [isDesktop, setIsDesktop] = React.useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

  React.useEffect(() => {
    const onResize = () => {
      setIsDesktop(window.innerWidth >= 768);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return (
    <div
      style={{
        width: !isEditorVisible
          ? '0px'
          : isDesktop
            ? `${editorWidth}px`
            : '100%',
        display: !isEditorVisible ? 'none' : 'flex',
      }}
      className="no-print relative flex flex-col overflow-hidden border-r border-line bg-paper transition-colors duration-300 w-full md:w-auto flex-1 md:flex-initial"
    >
      {/* Editor Header Bar */}
      <div className="flex items-center justify-between border-b border-line bg-paper-2 px-3 sm:px-4 py-2 whitespace-nowrap">
        <span className="t-label">Markdown kaynağı</span>
        <span className="code text-[11px] text-muted">
          {lineCount} satır
        </span>
      </div>

      {/* Quick Formatting Toolbar (especially helpful on mobile keyboards) */}
      <div
        className="flex items-center gap-0.5 overflow-x-auto border-b border-line bg-paper px-2 py-1 scrollbar-none"
        role="toolbar"
        aria-label="Metin biçimlendirme araçları"
      >
        <button
          type="button"
          onClick={() => applyFormat('**', '**', 'kalın metin')}
          title="Kalın (Ctrl+B)"
          aria-label="Kalın metin ekle"
          className="t-rail-btn !h-7 !w-7 shrink-0 text-muted hover:text-ink hover:bg-paper-3 rounded-control"
        >
          <Bold size={14} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => applyFormat('*', '*', 'eğik metin')}
          title="Eğik (Ctrl+I)"
          aria-label="Eğik metin ekle"
          className="t-rail-btn !h-7 !w-7 shrink-0 text-muted hover:text-ink hover:bg-paper-3 rounded-control"
        >
          <Italic size={14} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => applyFormat('## ', '', 'Başlık 2')}
          title="Başlık (##)"
          aria-label="Başlık ekle"
          className="t-rail-btn !h-7 !w-7 shrink-0 text-muted hover:text-ink hover:bg-paper-3 rounded-control"
        >
          <Heading2 size={14} aria-hidden="true" />
        </button>

        <div className="h-4 w-px bg-line shrink-0 mx-1" aria-hidden="true" />

        <button
          type="button"
          onClick={() => applyFormat('- ', '', 'Liste maddesi')}
          title="Madde İşaretli Liste"
          aria-label="Madde işaretli liste ekle"
          className="t-rail-btn !h-7 !w-7 shrink-0 text-muted hover:text-ink hover:bg-paper-3 rounded-control"
        >
          <List size={14} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => applyFormat('1. ', '', 'Numaralı madde')}
          title="Numaralı Liste"
          aria-label="Numaralı liste ekle"
          className="t-rail-btn !h-7 !w-7 shrink-0 text-muted hover:text-ink hover:bg-paper-3 rounded-control"
        >
          <ListOrdered size={14} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => applyFormat('- [ ] ', '', 'Yapılacak görev')}
          title="Görev Listesi"
          aria-label="Görev kutusu ekle"
          className="t-rail-btn !h-7 !w-7 shrink-0 text-muted hover:text-ink hover:bg-paper-3 rounded-control"
        >
          <CheckSquare size={14} aria-hidden="true" />
        </button>

        <div className="h-4 w-px bg-line shrink-0 mx-1" aria-hidden="true" />

        <button
          type="button"
          onClick={() => applyFormat('`', '`', 'kod')}
          title="Satır içi kod"
          aria-label="Satır içi kod ekle"
          className="t-rail-btn !h-7 !w-7 shrink-0 text-muted hover:text-ink hover:bg-paper-3 rounded-control"
        >
          <Code size={14} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() =>
            applyFormat(
              '\n| Başlık 1 | Başlık 2 |\n| --- | --- |\n| Veri 1 | Veri 2 |\n',
              '',
              ''
            )
          }
          title="Tablo"
          aria-label="Tablo şablonu ekle"
          className="t-rail-btn !h-7 !w-7 shrink-0 text-muted hover:text-ink hover:bg-paper-3 rounded-control"
        >
          <Table size={14} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => applyFormat('> ', '', 'Alıntı metni')}
          title="Alıntı Blok"
          aria-label="Alıntı ekle"
          className="t-rail-btn !h-7 !w-7 shrink-0 text-muted hover:text-ink hover:bg-paper-3 rounded-control"
        >
          <Quote size={14} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => applyFormat('$$ ', ' $$', 'E = mc^2')}
          title="LaTeX Matematik Formülü"
          aria-label="Matematik formülü ekle"
          className="t-rail-btn !h-7 !w-7 shrink-0 text-muted hover:text-ink hover:bg-paper-3 rounded-control"
        >
          <Sigma size={14} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() =>
            applyFormat(
              '\n```mermaid\ngraph TD;\n    A[Başla] --> B[Süreç];\n    B --> C[Sonuç];\n```\n',
              '',
              ''
            )
          }
          title="Mermaid Diyagramı"
          aria-label="Mermaid diyagramı ekle"
          className="t-rail-btn !h-7 !w-7 shrink-0 text-muted hover:text-ink hover:bg-paper-3 rounded-control"
        >
          <GitBranch size={14} aria-hidden="true" />
        </button>
      </div>

      <textarea
        ref={textareaRef}
        aria-label="Markdown içerik düzenleyici"
        className="editor-font w-full min-w-0 flex-1 resize-none bg-plate p-4 sm:p-6 text-[13px] leading-[1.75] text-ink-2 outline-none focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
        placeholder="Yazmaya başlayın…"
        value={markdown}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
      />
    </div>
  );
};

export default Editor;
