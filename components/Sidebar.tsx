import React from 'react';
import { Columns, Eye, Trash2, Upload } from 'lucide-react';

export interface SidebarProps {
  isEditorVisible: boolean;
  setIsEditorVisible: (visible: boolean) => void;
  setEditorWidth: (width: number) => void;
  onOpenImport: () => void;
  onClearContent: () => void;
}

/**
 * The tool rail: view mode, then document actions. Square targets that ink
 * themselves when held, so the current mode is legible without a coloured chip.
 */
const Sidebar: React.FC<SidebarProps> = ({
  isEditorVisible,
  setIsEditorVisible,
  setEditorWidth,
  onOpenImport,
  onClearContent,
}) => {
  return (
    <div className="no-print z-20 flex w-14 shrink-0 flex-col items-center gap-4 border-r border-line bg-paper-2 py-4 transition-colors duration-300">
      <div className="flex flex-col gap-2">
        <button
          onClick={() => {
            setIsEditorVisible(true);
            setEditorWidth(window.innerWidth * 0.4);
          }}
          aria-label="Bölünmüş görünüm moduna geç"
          aria-pressed={isEditorVisible}
          title="Bölünmüş görünüm"
          className="t-rail-btn"
        >
          <Columns size={18} aria-hidden="true" />
        </button>
        <button
          onClick={() => setIsEditorVisible(false)}
          aria-label="Tam önizleme moduna geç"
          aria-pressed={!isEditorVisible}
          title="Tam önizleme"
          className="t-rail-btn"
        >
          <Eye size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="h-px w-6 bg-line" />

      <div className="flex flex-col gap-2">
        <button
          onClick={onOpenImport}
          aria-label="İçerik içe aktar: bağlantı, PDF veya Markdown"
          title="İçerik içe aktar (URL / PDF / Markdown)"
          className="t-rail-btn"
        >
          <Upload size={18} aria-hidden="true" />
        </button>

        <button
          onClick={onClearContent}
          aria-label="İçeriği temizle"
          title="İçeriği temizle"
          className="t-rail-btn hover:!bg-[color-mix(in_oklab,var(--color-error)_10%,transparent)] hover:!text-danger"
        >
          <Trash2 size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

export default Sidebar;
