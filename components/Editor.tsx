import React from 'react';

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
  return (
    <div
      style={{ width: isEditorVisible ? `${editorWidth}px` : '0px' }}
      className="no-print relative flex flex-col overflow-hidden border-r-2 border-ink bg-paper transition-colors duration-300"
    >
      <div className="flex items-center justify-between border-b border-rule bg-paper-2 px-4 py-1.5 whitespace-nowrap">
        <span className="t-label">Markdown kaynağı</span>
        <span className="code text-[11px] text-muted">
          {markdown.split('\n').length} satır
        </span>
      </div>
      <textarea
        aria-label="Markdown içerik düzenleyici"
        className="editor-font min-w-[300px] flex-1 resize-none bg-plate p-6 text-[13.5px] leading-[1.7] text-[var(--color-on-plate)] outline-none focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
        placeholder="Yazmaya başlayın…"
        value={markdown}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
      />
    </div>
  );
};

export default Editor;
