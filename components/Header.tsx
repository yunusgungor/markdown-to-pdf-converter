import React from 'react';
import {
  Layers,
  PanelLeftClose,
  PanelLeft,
  Moon,
  Sun,
  Sparkles,
  Download,
  Loader2,
  KeyRound,
  Share2,
  CheckCheck,
} from 'lucide-react';
import { Theme, AppStatus } from '../types';

interface HeaderProps {
  title: string;
  onTitleChange: (value: string) => void;
  theme: Theme;
  onThemeToggle: () => void;
  isEditorVisible: boolean;
  onToggleEditor: () => void;
  status: {
    status: AppStatus;
    message?: string;
  };
  onEnhance: () => void;
  onExportPdf: () => void;
  onOpenSettings: () => void;
  hasApiKey: boolean;
  /** True when a collaboration worker is configured for this build. */
  canCollab: boolean;
  /** Create or copy this document's secret link. */
  onShare: () => void;
  /** True once the URL carries a room id. */
  isShared: boolean;
}

const Header: React.FC<HeaderProps> = ({
  title,
  onTitleChange,
  theme,
  onThemeToggle,
  isEditorVisible,
  onToggleEditor,
  status,
  onEnhance,
  onExportPdf,
  onOpenSettings,
  hasApiKey,
  canCollab,
  onShare,
  isShared,
}) => {
  const busy = status.status !== AppStatus.IDLE;

  return (
    <header className="no-print flex min-h-[3.5rem] shrink-0 items-center justify-between gap-2 border-b border-line bg-paper-2 px-3 sm:px-4 transition-colors duration-300 safe-top">
      <div className="flex min-w-0 items-center gap-2 sm:gap-4 flex-1">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-ink text-inverse">
            <Layers size={18} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <input
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              aria-label="Döküman başlığı"
              className="w-full max-w-[120px] xs:max-w-[180px] sm:max-w-xs md:max-w-sm truncate rounded-[4px] border-0 bg-transparent px-0 font-display text-[14px] sm:text-[15px] font-semibold leading-tight tracking-[-0.02em] text-ink focus:outline-none focus-visible:underline focus-visible:decoration-accent focus-visible:underline-offset-4"
            />
            <span className="code mt-0.5 block text-[10px] sm:text-[10.5px] leading-none text-muted">
              A4 · 300 DPI
            </span>
          </div>
        </div>

        {/* Desktop Editor/Focus Mode Toggle */}
        <div className="hidden md:flex shrink-0">
          <button
            onClick={onToggleEditor}
            aria-pressed={isEditorVisible}
            aria-label={
              isEditorVisible
                ? 'Editörü kapat, tam önizleme moduna geç'
                : 'Editörü aç, bölünmüş görünüm moduna geç'
            }
            className="t-btn text-[13px]"
          >
            {isEditorVisible ? (
              <PanelLeftClose size={15} aria-hidden="true" />
            ) : (
              <PanelLeft size={15} aria-hidden="true" />
            )}
            {isEditorVisible ? 'Odak modu' : 'Editör'}
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {canCollab && (
          <button
            onClick={onShare}
            aria-label={
              isShared
                ? 'Paylaşım bağlantısını kopyala'
                : 'Belgeyi paylaş, canlı ortak düzenleme aç'
            }
            title={
              isShared
                ? 'Canlı düzenleme açık, bağlantıyı kopyala'
                : 'Belgeyi paylaş (canlı ortak düzenleme)'
            }
            className={`t-btn t-icon ${isShared ? 'text-accent' : ''}`}
            style={
              isShared
                ? {
                    borderColor: 'var(--color-accent)',
                    background: 'var(--color-accent-soft)',
                  }
                : undefined
            }
          >
            {isShared ? (
              <CheckCheck size={17} aria-hidden="true" />
            ) : (
              <Share2 size={17} aria-hidden="true" />
            )}
          </button>
        )}

        <button
          onClick={onOpenSettings}
          aria-label="AI sağlayıcı ayarları"
          title={
            hasApiKey
              ? 'AI sağlayıcısı (anahtar tanımlı)'
              : 'AI sağlayıcısı, anahtar gerekli'
          }
          className="t-btn t-icon relative"
        >
          <KeyRound size={17} aria-hidden="true" />
          <span
            className="absolute right-1 top-1 h-1.5 w-1.5"
            style={{
              background: hasApiKey
                ? 'var(--color-success)'
                : 'var(--color-accent)',
            }}
            aria-hidden="true"
          />
        </button>

        <button
          onClick={onThemeToggle}
          title={theme === Theme.LIGHT ? 'Karanlık moda geç' : 'Aydınlık moda geç'}
          aria-label={
            theme === Theme.LIGHT ? 'Karanlık moda geç' : 'Aydınlık moda geç'
          }
          className="t-btn t-icon"
        >
          {theme === Theme.LIGHT ? (
            <Moon size={17} aria-hidden="true" />
          ) : (
            <Sun size={17} aria-hidden="true" />
          )}
        </button>

        {/* Desktop-only AI Enhance button (on mobile, accessed via bottom dock) */}
        <div className="hidden md:flex shrink-0">
          <button
            onClick={onEnhance}
            disabled={busy}
            aria-label="AI ile içeriği iyileştir"
            className="t-btn text-[13px]"
          >
            <Sparkles size={15} aria-hidden="true" />
            AI iyileştir
          </button>
        </div>

        <button
          onClick={onExportPdf}
          disabled={busy}
          aria-label={
            status.status === AppStatus.EXPORTING
              ? 'PDF dışa aktarılıyor, lütfen bekleyin'
              : 'PDF olarak kaydet'
          }
          className="t-btn t-btn--primary text-[12px] sm:text-[13px] px-2.5 sm:px-3 shrink-0"
        >
          {status.status === AppStatus.EXPORTING ? (
            <Loader2 className="animate-spin" size={15} aria-hidden="true" />
          ) : (
            <Download size={15} aria-hidden="true" />
          )}
          <span className="hidden xs:inline">PDF kaydet</span>
          <span className="xs:hidden">PDF</span>
        </button>
      </div>
    </header>
  );
};

export default Header;
