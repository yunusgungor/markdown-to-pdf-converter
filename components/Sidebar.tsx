import React from 'react';
import { Columns, Eye, Trash2, Upload, Sparkles, Download } from 'lucide-react';

export interface SidebarProps {
  isEditorVisible: boolean;
  setIsEditorVisible: (visible: boolean) => void;
  setEditorWidth: (width: number) => void;
  onOpenImport: () => void;
  onClearContent: () => void;
  onEnhance?: () => void;
  onExportPdf?: () => void;
  busy?: boolean;
}

/**
 * The tool rail: view mode, then document actions.
 * On desktop (md:), renders as a clean vertical left rail.
 * On mobile (< md), renders as an ergonomic thumb-friendly bottom action dock.
 */
const Sidebar: React.FC<SidebarProps> = ({
  isEditorVisible,
  setIsEditorVisible,
  setEditorWidth,
  onOpenImport,
  onClearContent,
  onEnhance,
  onExportPdf,
  busy = false,
}) => {
  return (
    <>
      {/* Desktop Tool Rail (visible on md and up) */}
      <aside className="no-print z-20 hidden md:flex w-14 shrink-0 flex-col items-center gap-4 border-r border-line bg-paper-2 py-4 transition-colors duration-300" aria-label="Araç çubuğu">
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
      </aside>

      {/* Mobile Bottom Action Bar (< md) */}
      <nav
        aria-label="Mobil araç çubuğu"
        className="no-print fixed bottom-0 left-0 right-0 z-40 flex md:hidden items-center justify-around border-t border-line bg-paper-2/95 px-2 py-1 backdrop-blur-md shadow-e3 safe-bottom h-14"
      >
        <button
          onClick={() => {
            setIsEditorVisible(true);
            setEditorWidth(window.innerWidth);
          }}
          aria-label="Bölünmüş görünüm moduna geç"
          aria-pressed={isEditorVisible}
          className={`flex flex-col items-center justify-center gap-0.5 min-w-[56px] h-11 rounded-control text-[11px] font-medium transition-colors ${
            isEditorVisible
              ? 'text-accent bg-accent-soft/50'
              : 'text-muted hover:text-ink'
          }`}
        >
          <Columns size={18} aria-hidden="true" />
          <span>Düzenle</span>
        </button>

        <button
          onClick={() => setIsEditorVisible(false)}
          aria-label="Tam önizleme moduna geç"
          aria-pressed={!isEditorVisible}
          className={`flex flex-col items-center justify-center gap-0.5 min-w-[56px] h-11 rounded-control text-[11px] font-medium transition-colors ${
            !isEditorVisible
              ? 'text-accent bg-accent-soft/50'
              : 'text-muted hover:text-ink'
          }`}
        >
          <Eye size={18} aria-hidden="true" />
          <span>Önizle</span>
        </button>

        <button
          onClick={onOpenImport}
          aria-label="İçerik içe aktar: bağlantı, PDF veya Markdown"
          title="İçerik içe aktar"
          className="flex flex-col items-center justify-center gap-0.5 min-w-[56px] h-11 rounded-control text-[11px] font-medium text-muted hover:text-ink transition-colors"
        >
          <Upload size={18} aria-hidden="true" />
          <span>İçe Aktar</span>
        </button>

        {onEnhance && (
          <button
            onClick={onEnhance}
            disabled={busy}
            aria-label="AI ile içeriği iyileştir"
            className="flex flex-col items-center justify-center gap-0.5 min-w-[56px] h-11 rounded-control text-[11px] font-medium text-muted hover:text-ink disabled:opacity-40 transition-colors"
          >
            <Sparkles size={18} aria-hidden="true" />
            <span>AI</span>
          </button>
        )}

        <button
          onClick={onClearContent}
          aria-label="İçeriği temizle"
          title="İçeriği temizle"
          className="flex flex-col items-center justify-center gap-0.5 min-w-[56px] h-11 rounded-control text-[11px] font-medium text-muted hover:text-danger transition-colors"
        >
          <Trash2 size={18} aria-hidden="true" />
          <span>Temizle</span>
        </button>
      </nav>
    </>
  );
};

export default Sidebar;
