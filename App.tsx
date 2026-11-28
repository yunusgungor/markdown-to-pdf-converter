import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Sparkles,
  Info,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

import Header from './components/Header';
import Preview from './components/Preview';
import ErrorBoundary from './components/ErrorBoundary';
import Sidebar from './components/Sidebar';
import Editor from './components/Editor';
import SettingsModal from './components/SettingsModal';
import ImportModal from './components/ImportModal';
import AnnotationToolbar from './components/AnnotationToolbar';
import { applyAnnotation, AnnotationKind } from './utils/annotations';
import { importFromFile, ImportResult } from './importService';
import {
  enhanceMarkdownContent,
  prepareMarkdownForPdfLayout,
  loadAiSettings,
  saveAiSettings,
} from './aiService';
import {
  AiServiceError,
  AiSettings,
  AppStatus,
  ProcessingState,
  Theme,
} from './types';
import { createMarkdownSections } from './utils/markdown';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { createPaginatedExportRoot, exportCanvasSlicesToPdf } from './hooks/usePdfExport';
import PresenceBar from './components/PresenceBar';
import {
  CollabSession,
  Peer,
  collabHost,
  joinRoom,
  newRoomId,
  readRoomFromHash,
  replaceText,
  writeRoomToHash,
} from './utils/collab';

const INITIAL_MD = ``;

const ZOOM_MIN = 0.2;
const ZOOM_MAX = 2;
const clampZoom = (value: number) =>
  Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(value * 100) / 100));

// localStorage throws in private mode / when the quota is full; persistence is a
// convenience here, never a reason to crash the editor.
const safeStorage = {
  get: (key: string): string | null => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set: (key: string, value: string): void => {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* ignore */
    }
  },
};

const App: React.FC = () => {
  const [markdown, setMarkdown] = useState(() => {
    // ?? not || — an intentionally cleared document must stay empty after reload.
    return safeStorage.get('mdupdf-content') ?? INITIAL_MD;
  });
  const [title, setTitle] = useState(() => {
    return safeStorage.get('mdupdf-title') || 'Döküman Analiz Raporu';
  });
  const [status, setStatus] = useState<ProcessingState>({
    status: AppStatus.IDLE,
  });
  const [editorWidth, setEditorWidth] = useState(() =>
    Math.max(300, Math.min(window.innerWidth * 0.4, window.innerWidth))
  );
  // Phones have no room for a split view: start on the preview, editor one tap away.
  const [isEditorVisible, setIsEditorVisible] = useState(
    () => window.innerWidth >= 768
  );
  const [isResizing, setIsResizing] = useState(false);
  const [exportMarkdown, setExportMarkdown] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [aiSettings, setAiSettings] = useState<AiSettings>(loadAiSettings);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [selection, setSelection] = useState<{
    text: string;
    sectionIndex: number;
    x: number;
    y: number;
  } | null>(null);
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = safeStorage.get('app-theme');
    return (saved as Theme) || Theme.LIGHT;
  });

  // --- Collaboration (E-003) ------------------------------------------------
  // A room exists only when the URL carries an unguessable id (`#d=<token>`);
  // no id means a private local document, exactly as before.
  const collabConfigured = Boolean(collabHost());
  const [room, setRoom] = useState<string | null>(() => readRoomFromHash());
  const [peers, setPeers] = useState<Peer[]>([]);
  const [collabStatus, setCollabStatus] = useState({
    connected: false,
    synced: false,
  });
  const collabRef = useRef<CollabSession | null>(null);
  // The last text this client knows about. The diff in replaceText needs it,
  // and reading it from state inside the effect would go stale on fast input.
  const lastTextRef = useRef(markdown);
  // Guards the ping-pong: a remote update sets state, which must NOT be pushed
  // back into Yjs as if it were a local edit.
  const applyingRemoteRef = useRef(false);

  const previewRef = useRef<HTMLDivElement>(null);
  const previewScrollRef = useRef<HTMLDivElement>(null);
  const exportPreviewRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const handleEnhanceRef = useRef<(() => Promise<void>) | null>(null);
  const exportToPdfRef = useRef<(() => Promise<void>) | null>(null);

  useEffect(() => {
    safeStorage.set('app-theme', theme);
    if (theme === Theme.DARK) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  // Save title to localStorage on change
  useEffect(() => {
    safeStorage.set('mdupdf-title', title);
    document.title = title.trim() ? `${title} — Markdown AI PDF Pro` : 'Markdown AI PDF Pro';
  }, [title]);

  // Debounced save for markdown content
  useEffect(() => {
    const timer = setTimeout(() => {
      safeStorage.set('mdupdf-content', markdown);
    }, 500);
    return () => clearTimeout(timer);
  }, [markdown]);

  // --- Collaboration session (E-003) ---------------------------------------
  // Only runs when the URL names a room. The seed is whatever this browser has
  // locally, and it is contributed only if the room is still empty, so joining
  // a shared link never overwrites the document already in the room.
  useEffect(() => {
    const host = collabHost();
    if (!host || !room) return;

    const session = joinRoom(host, room, lastTextRef.current, {
      onText: (text) => {
        lastTextRef.current = text;
        applyingRemoteRef.current = true;
        setMarkdown(text);
      },
      onPeers: setPeers,
      onStatus: (connected, synced) => setCollabStatus({ connected, synced }),
    });
    collabRef.current = session;

    return () => {
      session.destroy();
      collabRef.current = null;
      setPeers([]);
      setCollabStatus({ connected: false, synced: false });
    };
  }, [room]);

  // Push local edits into the shared document as a minimal diff. Skipped when
  // the change came from the room itself, or it would echo back forever.
  useEffect(() => {
    if (applyingRemoteRef.current) {
      applyingRemoteRef.current = false;
      return;
    }
    const session = collabRef.current;
    if (!session) {
      lastTextRef.current = markdown;
      return;
    }
    if (markdown === session.ytext.toString()) return;

    replaceText(session.ytext, lastTextRef.current, markdown);
    lastTextRef.current = markdown;
  }, [markdown]);

  const shareDocument = useCallback(() => {
    const host = collabHost();
    if (!host) return;
    const id = room ?? newRoomId();
    if (!room) {
      setRoom(id);
    }
    writeRoomToHash(id);
    void navigator.clipboard?.writeText(window.location.href).catch(() => {
      /* clipboard can be blocked; the URL is in the address bar either way */
    });
  }, [room]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === Theme.LIGHT ? Theme.DARK : Theme.LIGHT));
  };

  const zoomIn = () => setZoom((z) => clampZoom(z + 0.1));
  const zoomOut = () => setZoom((z) => clampZoom(z - 0.1));

  const fitToScreen = useCallback(() => {
    const scroller = previewScrollRef.current;
    if (!scroller) return;
    const isSmall = window.innerWidth < 768;
    const availableWidth = scroller.clientWidth - (isSmall ? 16 : 48);
    const targetZoom = clampZoom(availableWidth / 794);
    setZoom(targetZoom);
  }, []);

  // On mobile, auto-fit the A4 sheet whenever preview becomes visible or on mount
  useEffect(() => {
    if (!isEditorVisible && window.innerWidth < 768) {
      const timer = setTimeout(() => {
        fitToScreen();
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [isEditorVisible, fitToScreen]);

  // Ctrl/Cmd + scroll over the live preview zooms the paper instead of the page.
  // passive:false is mandatory — Chrome ignores preventDefault on passive wheel
  // listeners, and ctrl+wheel then falls through to the browser's own zoom.
  useEffect(() => {
    const el = previewScrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      setZoom((z) => clampZoom(z + (e.deltaY < 0 ? 0.1 : -0.1)));
    };
    el.addEventListener('wheel', onWheel, { passive: false, capture: true });
    return () => el.removeEventListener('wheel', onWheel, { capture: true });
  }, []);

  const resize = useCallback(
    (e: MouseEvent) => {
      if (isResizing && containerRef.current) {
        const sidebarWidth = 64;
        const newWidth =
          e.clientX - containerRef.current.offsetLeft - sidebarWidth;
        if (newWidth > 200 && newWidth < window.innerWidth - 300) {
          setEditorWidth(newWidth);
        }
      }
    },
    [isResizing]
  );

  useEffect(() => {
    if (isResizing) {
      window.addEventListener('mousemove', resize);
      const handleMouseUp = () => setIsResizing(false);
      window.addEventListener('mouseup', handleMouseUp);
      return () => {
        window.removeEventListener('mousemove', resize);
        window.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isResizing, resize]);

  // Keyboard shortcuts - use refs to avoid dependency issues
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isMod = e.ctrlKey || e.metaKey;
      // Chrome claims Ctrl+±/0 for page zoom and usually wins; Alt variants are
      // unclaimed. AltGr sets both ctrl and alt, so !isMod keeps Turkish AltGr
      // characters (e.g. AltGr+4) intact.
      const isAltZoom = e.altKey && !isMod;
      const isPlus =
        e.key === '+' || e.key === '=' || e.code === 'NumpadAdd';
      const isMinus =
        e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract';
      const isZero = e.key === '0' || e.code === 'Numpad0';

      if (isMod && e.key === 's') {
        e.preventDefault();
        if (exportToPdfRef.current) exportToPdfRef.current();
      } else if (isMod && e.key === 'Enter') {
        e.preventDefault();
        if (handleEnhanceRef.current) handleEnhanceRef.current();
      } else if (isMod && e.key === 'o') {
        e.preventDefault();
        fileInputRef.current?.click();
      } else if ((isMod || isAltZoom) && isPlus) {
        e.preventDefault();
        setZoom((z) => clampZoom(z + 0.1));
      } else if ((isMod || isAltZoom) && isMinus) {
        e.preventDefault();
        setZoom((z) => clampZoom(z - 0.1));
      } else if ((isMod || isAltZoom) && isZero) {
        e.preventDefault();
        setZoom(1);
      }
    };

    // Capture phase: the editor's own handlers must not swallow the shortcut first.
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () =>
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, []);

  const hasApiKey = Boolean(aiSettings.apiKey.trim());

  const handleEnhance = async () => {
    // BYOK: without a key the only useful next step is the settings dialog.
    if (!hasApiKey) {
      setIsSettingsOpen(true);
      setStatus({
        status: AppStatus.ERROR,
        message: 'AI için kendi API anahtarınızı tanımlayın.',
      });
      return;
    }

    setStatus({
      status: AppStatus.PROCESSING,
      message: 'AI içeriği optimize ediyor...',
    });
    try {
      const enhanced = await enhanceMarkdownContent(markdown, aiSettings);
      setMarkdown(enhanced);
      setStatus({
        status: AppStatus.IDLE,
        message: 'İçerik zenginleştirildi!',
      });
      setTimeout(() => setStatus({ status: AppStatus.IDLE }), 3000);
    } catch (err) {
      const message =
        err instanceof AiServiceError ? err.message : 'AI işlemi başarısız.';
      setStatus({ status: AppStatus.ERROR, message });
    }
  };

  const exportToPdf = async () => {
    setStatus({
      status: AppStatus.EXPORTING,
      message: 'PDF düzeni hazırlanıyor...',
    });
    let exportContainer: HTMLDivElement | null = null;

    try {
      let preparedMarkdown = markdown;
      // The local pagination path is fully functional on its own — AI layout is
      // an enhancement, never a prerequisite for getting a PDF.
      if (hasApiKey) {
        try {
          preparedMarkdown = await prepareMarkdownForPdfLayout(
            markdown,
            aiSettings
          );
        } catch (err) {
          const fallbackMessage =
            err instanceof AiServiceError
              ? `${err.message} Yerel PDF düzenine geçiliyor...`
              : 'AI düzeni hazırlanamadı. Yerel PDF düzenine geçiliyor...';
          setStatus({ status: AppStatus.EXPORTING, message: fallbackMessage });
        }
      }
      setExportMarkdown(preparedMarkdown);

      await new Promise((resolve) =>
        requestAnimationFrame(() => resolve(null))
      );
      await new Promise((resolve) =>
        requestAnimationFrame(() => resolve(null))
      );
      await new Promise((resolve) => setTimeout(resolve, 250));

      const sourceElement = exportPreviewRef.current;
      if (!sourceElement) {
        throw new Error('Export preview unavailable');
      }

      exportContainer = document.createElement('div');
      exportContainer.style.position = 'fixed';
      exportContainer.style.left = '-99999px';
      exportContainer.style.top = '0';
      exportContainer.style.width = '210mm';
      exportContainer.style.background = '#ffffff';
      exportContainer.style.padding = '0';
      exportContainer.style.margin = '0';
      exportContainer.style.zIndex = '-1';
      document.body.appendChild(exportContainer);

      const paginatedRoot = createPaginatedExportRoot(
        sourceElement,
        exportContainer
      );

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });

      const pages = Array.from(
        paginatedRoot.querySelectorAll('.pdf-page')
      ) as HTMLDivElement[];

      if (pages.length <= 1) {
        exportContainer.replaceChildren(
          sourceElement.cloneNode(true) as HTMLDivElement
        );
        const fallbackElement =
          exportContainer.firstElementChild as HTMLDivElement;
        await exportCanvasSlicesToPdf(fallbackElement, pdf, true);
      } else {
        for (let index = 0; index < pages.length; index += 1) {
          const page = pages[index];
          const canvas = await html2canvas(page, {
            scale: 2,
            useCORS: true,
            backgroundColor: '#ffffff',
            scrollX: 0,
            scrollY: 0,
            windowWidth: page.scrollWidth,
            windowHeight: page.scrollHeight,
          });

          const imageData = canvas.toDataURL('image/jpeg', 0.98);

          if (index > 0) {
            pdf.addPage('a4', 'portrait');
          }

          pdf.addImage(imageData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
        }
      }

      pdf.save(`${(title || 'document').trim() || 'document'}.pdf`);

      setStatus({ status: AppStatus.IDLE, message: 'PDF kaydedildi!' });
      setTimeout(() => setStatus({ status: AppStatus.IDLE }), 2500);
    } catch (err) {
      console.error('PDF Export Error:', err);
      setStatus({ status: AppStatus.ERROR, message: 'PDF oluşturma hatası' });
    } finally {
      exportContainer?.remove();
      setExportMarkdown(null);
    }
  };

  const handleImported = (result: ImportResult) => {
    setMarkdown(result.markdown);
    if (result.title) setTitle(result.title);
    setIsImportOpen(false);
    if (!isEditorVisible) setIsEditorVisible(true);
    setStatus({
      status: AppStatus.IDLE,
      message:
        result.via === 'reader'
          ? 'İçerik okuyucu servisi üzerinden alındı.'
          : 'İçerik içe aktarıldı!',
    });
    setTimeout(() => setStatus({ status: AppStatus.IDLE }), 3000);
  };

  const markdownSections = createMarkdownSections(markdown);
  const exportSections = createMarkdownSections(exportMarkdown ?? markdown);

  /**
   * Annotations are applied to the source Markdown, so the selection has to be
   * mapped back to the block it came from. `data-section-index` on each rendered
   * section is that link.
   */
  const handlePreviewMouseUp = () => {
    const active = window.getSelection();
    const text = active?.toString().trim() ?? '';
    if (!active || !text || active.rangeCount === 0) {
      setSelection(null);
      return;
    }

    const range = active.getRangeAt(0);
    const node =
      range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
        ? (range.commonAncestorContainer as Element)
        : range.commonAncestorContainer.parentElement;
    const sectionEl = node?.closest('[data-section-index]');
    if (!sectionEl || !previewRef.current?.contains(sectionEl)) {
      setSelection(null);
      return;
    }

    const rect = range.getBoundingClientRect();
    setSelection({
      text,
      sectionIndex: Number(sectionEl.getAttribute('data-section-index')),
      x: rect.left + rect.width / 2,
      y: rect.top,
    });
  };

  const handleApplyAnnotation = (kind: AnnotationKind, noteText?: string) => {
    if (!selection) return;
    const section = markdownSections[selection.sectionIndex];
    if (!section || section.type !== 'section') {
      setSelection(null);
      return;
    }

    try {
      setMarkdown(
        applyAnnotation({
          markdown,
          // `source`, not `content`: content has note references resolved to
          // <sup>, so it no longer matches the raw Markdown we write into.
          sectionContent: section.source,
          selectedText: selection.text,
          kind,
          noteText,
        })
      );
      setStatus({
        status: AppStatus.IDLE,
        message:
          kind === 'note'
            ? 'Not eklendi — belgenin sonundaki “Notlar” bölümünde.'
            : kind === 'highlight'
              ? 'Metin vurgulandı.'
              : 'Metnin altı çizildi.',
      });
      setTimeout(() => setStatus({ status: AppStatus.IDLE }), 2500);

      // A note lands in the trailing Notlar section, which may be far below the
      // selection; bring it into view so the note is visibly there.
      if (kind === 'note') {
        requestAnimationFrame(() => {
          const scroller = previewScrollRef.current;
          if (scroller) scroller.scrollTo({ top: scroller.scrollHeight, behavior: 'smooth' });
        });
      }
    } catch (error) {
      setStatus({
        status: AppStatus.ERROR,
        message:
          error instanceof Error ? error.message : 'Açıklama uygulanamadı.',
      });
    } finally {
      setSelection(null);
      window.getSelection()?.removeAllRanges();
    }
  };

  return (
    <ErrorBoundary>
      <div
        className={`flex h-screen h-[100dvh] min-h-screen min-h-[100dvh] flex-col overflow-hidden bg-paper transition-colors duration-300 ${isResizing ? 'is-resizing' : ''}`}
    >
      {/* Header Panel */}
      <Header
        title={title}
        onTitleChange={setTitle}
        theme={theme}
        onThemeToggle={toggleTheme}
        isEditorVisible={isEditorVisible}
        onToggleEditor={() => setIsEditorVisible(!isEditorVisible)}
        status={status}
        onEnhance={handleEnhance}
        onExportPdf={exportToPdf}
        onOpenSettings={() => setIsSettingsOpen(true)}
        hasApiKey={hasApiKey}
        canCollab={collabConfigured}
        onShare={shareDocument}
        isShared={Boolean(room)}
      />

      {/* Main Workspace */}
      <main ref={containerRef} className="flex-1 flex overflow-hidden relative pb-14 md:pb-0">
        {/* Navigation Sidebar / Mobile Bottom Dock */}
        <Sidebar
          isEditorVisible={isEditorVisible}
          setIsEditorVisible={setIsEditorVisible}
          setEditorWidth={setEditorWidth}
          onOpenImport={() => setIsImportOpen(true)}
          onClearContent={() => {
            if (confirm('Tüm içeriği temizlemek istiyor musunuz?'))
              setMarkdown('');
          }}
          onEnhance={handleEnhance}
          onExportPdf={exportToPdf}
          busy={status.status !== AppStatus.IDLE}
        />

        {/* Who else is in this room. Renders nothing for a local document. */}
        {collabConfigured && room && (
          <div className="no-print absolute bottom-16 md:bottom-4 left-1/2 z-20 -translate-x-1/2">
            <PresenceBar
              peers={peers}
              connected={collabStatus.connected}
              synced={collabStatus.synced}
            />
          </div>
        )}

        {/* Hidden file input for Ctrl+O shortcut */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".md,.markdown,.mdx,.txt,.pdf,application/pdf,text/markdown,text/plain"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              void importFromFile(file)
                .then(handleImported)
                .catch((err) =>
                  setStatus({
                    status: AppStatus.ERROR,
                    message:
                      err instanceof Error ? err.message : 'Dosya okunamadı.',
                  })
                );
            }
            e.target.value = '';
          }}
        />

        <Editor
          markdown={markdown}
          onChange={setMarkdown}
          isEditorVisible={isEditorVisible}
          editorWidth={editorWidth}
          isResizing={isResizing}
        />

        {/* Resizer Handle */}
        {isEditorVisible && (
          <div
            onMouseDown={() => setIsResizing(true)}
            className={`resize-handle hidden md:block ${isResizing ? 'resizing' : ''}`}
            role="separator"
            aria-orientation="vertical"
            aria-label="Editör genişliğini ayarla"
          >
            <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col gap-1 opacity-40">
              <div className="h-1 w-1 bg-muted" />
              <div className="h-1 w-1 bg-muted" />
              <div className="h-1 w-1 bg-muted" />
            </div>
          </div>
        )}

        {/* PDF Preview Area */}
        <div
          className={`preview-container relative flex-1 flex-col overflow-hidden transition-colors duration-300 ${
            isEditorVisible ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="z-10 flex items-center justify-between border-b border-line bg-paper-2 px-3 sm:px-4 py-2 transition-colors duration-300">
            <div className="flex items-center gap-2 sm:gap-3">
              <span className="t-label">A4 canlı render</span>
              <span className="code text-[11px] text-muted hidden xs:inline">210 × 297 mm</span>
            </div>
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <span className="t-label hidden sm:inline">300 DPI</span>
              <div className="flex items-center overflow-hidden rounded-control border border-line bg-plate">
                <button
                  onClick={fitToScreen}
                  title="Ekrana sığdır"
                  aria-label="Ekrana sığdır"
                  className="code text-[11px] px-2 py-1 border-r border-line text-muted hover:bg-paper-3 hover:text-ink transition-colors"
                >
                  Sığdır
                </button>
                <button
                  onClick={zoomOut}
                  disabled={zoom <= ZOOM_MIN}
                  title="Uzaklaştır (Ctrl/Alt + −, Ctrl + tekerlek)"
                  aria-label="Uzaklaştır"
                  className="flex h-7 w-7 items-center justify-center text-muted hover:bg-paper-3 hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ZoomOut size={13} aria-hidden="true" />
                </button>
                <button
                  onClick={() => setZoom(1)}
                  title="%100'e sıfırla (Ctrl/Alt + 0)"
                  aria-label="Yakınlaştırmayı sıfırla"
                  className="code tabular w-12 border-x border-line text-center text-[11px] text-ink-2 hover:bg-paper-3 py-1"
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  onClick={zoomIn}
                  disabled={zoom >= ZOOM_MAX}
                  title="Yakınlaştır (Ctrl/Alt + +, Ctrl + tekerlek)"
                  aria-label="Yakınlaştır"
                  className="flex h-7 w-7 items-center justify-center text-muted hover:bg-paper-3 hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ZoomIn size={13} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <div
            ref={previewScrollRef}
            className="flex-1 overflow-auto p-3 sm:p-6 md:p-12 scroll-smooth"
            onMouseUp={handlePreviewMouseUp}
          >
            <div className="mx-auto flex justify-center pb-20">
              <Preview
                ref={previewRef}
                sections={markdownSections}
                className="paper-shadow origin-top transition-shadow"
                zoom={zoom}
              />
            </div>
          </div>
        </div>
      </main>

      <div
        className="fixed left-[-99999px] top-0 pointer-events-none opacity-0"
        aria-hidden="true"
      >
        <Preview
          ref={exportPreviewRef}
          sections={exportSections}
          isExport={true}
        />
      </div>

      {/* Footer Info (Desktop) */}
      <footer className="z-30 hidden md:flex items-center justify-between border-t border-line bg-paper-2 px-4 py-2 transition-colors duration-300">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div
              className={`h-1.5 w-1.5 ${
                status.status === AppStatus.IDLE
                  ? 'bg-[var(--color-success)]'
                  : status.status === AppStatus.ERROR
                    ? 'bg-danger'
                    : 'bg-accent'
              }`}
              aria-hidden="true"
            ></div>
            <span
              className={`text-[12px] font-medium ${status.status === AppStatus.ERROR ? 'text-danger' : 'text-ink-2'}`}
              aria-live="polite"
            >
              {status.message || 'Hazır'}
            </span>
          </div>
          <div className="h-3 w-px bg-line" />
          <div className="code flex gap-4 text-[11px] text-muted">
            <span>{markdown.split('\n').length} satır</span>
            <span>
              {markdown.trim() ? markdown.trim().split(/\s+/).length : 0} kelime
            </span>
          </div>
        </div>
        <div className="flex items-center gap-4 text-muted">
          <span className="flex cursor-help items-center gap-1.5 text-[12px] hover:text-ink">
            <Info size={12} aria-hidden="true" /> Destek
          </span>
          <span className="h-3 w-px bg-line" />
          <span className="code text-[11px]">V5.2</span>
        </div>
      </footer>

      {isImportOpen && (
        <ImportModal
          onImported={handleImported}
          onClose={() => setIsImportOpen(false)}
        />
      )}

      {selection && (
        <AnnotationToolbar
          x={selection.x}
          y={selection.y}
          onApply={handleApplyAnnotation}
          onClose={() => {
            setSelection(null);
            window.getSelection()?.removeAllRanges();
          }}
        />
      )}

      {isSettingsOpen && (
        <SettingsModal
          settings={aiSettings}
          onSave={(next) => {
            setAiSettings(next);
            saveAiSettings(next);
            setIsSettingsOpen(false);
            setStatus({ status: AppStatus.IDLE, message: 'AI ayarları kaydedildi.' });
            setTimeout(() => setStatus({ status: AppStatus.IDLE }), 2500);
          }}
          onClose={() => setIsSettingsOpen(false)}
        />
      )}

      {/* Processing Overlay */}
      {(status.status === AppStatus.PROCESSING ||
        status.status === AppStatus.EXPORTING) && (
        <div
          className="no-print fixed inset-0 z-[100] flex items-center justify-center bg-ink/45"
          role="status"
          aria-live="polite"
        >
          <div className="panel flex max-w-sm flex-col items-center gap-5 p-8 text-center">
            <div className="relative h-16 w-16">
              <div className="h-14 w-14 animate-spin rounded-full border-2 border-line border-t-accent" />
              <div className="absolute inset-0 flex items-center justify-center">
                <Sparkles size={22} className="text-accent" aria-hidden="true" />
              </div>
            </div>
            <div>
              <h3 className="font-display text-[17px] font-bold tracking-[-0.02em] text-ink">
                {status.message}
              </h3>
              <p className="t-label mt-2 block">Lütfen bekleyin…</p>
            </div>
          </div>
        </div>
      )}
    </div>
    </ErrorBoundary>
  );
};

export default App;
