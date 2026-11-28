import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  FileText,
  Globe,
  Link2,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import { ImportError, ImportResult, importFromFile, importFromUrl } from '../importService';

interface ImportModalProps {
  onImported: (result: ImportResult) => void;
  onClose: () => void;
}

const ImportModal: React.FC<ImportModalProps> = ({ onImported, onClose }) => {
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const urlInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    urlInputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, busy]);

  const run = async (label: string, task: () => Promise<ImportResult>) => {
    setBusy(label);
    setError(null);
    try {
      const result = await task();
      onImported(result);
    } catch (err) {
      setError(
        err instanceof ImportError || err instanceof Error
          ? err.message
          : 'İçe aktarma başarısız oldu.'
      );
    } finally {
      setBusy(null);
    }
  };

  const handleUrl = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!url.trim() || busy) return;
    run('Bağlantı okunuyor...', () => importFromUrl(url));
  };

  const handleFiles = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    await run(`${file.name} okunuyor...`, () => importFromFile(file));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (busy) return;
    void handleFiles(e.dataTransfer.files);
  };

  const fieldClass = 't-input pl-9';

  return (
    <div
      className="no-print fixed inset-0 z-[110] flex items-center justify-center bg-ink/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="panel w-full max-w-lg bg-plate p-6">
        <div className="flex items-start justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-control bg-ink text-inverse">
              <Upload size={18} />
            </div>
            <div>
              <h2 id="import-title" className="font-display text-[15px] font-semibold tracking-[-0.02em] text-ink">
                İçerik İçe Aktar
              </h2>
              <p className="t-label mt-0.5 block">
                Bağlantı ya da dosya olarak: blog yazısı, PDF veya Markdown.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={Boolean(busy)}
            aria-label="İçe aktarmayı kapat"
            className="t-btn t-icon border-transparent bg-transparent shadow-none"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleUrl} className="space-y-2">
          <label className="block">
            <span className="t-label mb-1.5 block">
              Bağlantıdan
            </span>
            <div className="relative">
              <Link2
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
              />
              <input
                ref={urlInputRef}
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://blog.com/yazi veya .../paper.pdf"
                spellCheck={false}
                className={fieldClass}
              />
            </div>
          </label>
          <button
            type="submit"
            disabled={!url.trim() || Boolean(busy)}
            className="t-btn t-btn--primary w-full"
          >
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Globe size={16} />}
            {busy ?? 'Bağlantıyı getir'}
          </button>
        </form>

        <div className="flex items-center gap-3 my-5">
          <div className="h-px flex-1 bg-line" />
          <span className="t-label">
            veya
          </span>
          <div className="h-px flex-1 bg-line" />
        </div>

        <div
          onDrop={handleDrop}
          onDragOver={(e) => e.preventDefault()}
          className="rounded-card border border-dashed border-line-strong bg-paper px-4 py-6 text-center"
        >
          <FileText size={22} className="mx-auto mb-2 text-muted" />
          <p className="mb-3 text-[13px] text-muted">
            PDF, Markdown veya metin dosyasını buraya bırakın
          </p>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={Boolean(busy)}
            className="t-btn"
          >
            {busy ?? 'Dosya seç'}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.markdown,.mdx,.txt,.pdf,application/pdf,text/markdown,text/plain"
            className="hidden"
            onChange={(e) => void handleFiles(e.target.files)}
          />
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-control border border-[color-mix(in_oklab,var(--color-error)_35%,transparent)] bg-[color-mix(in_oklab,var(--color-error)_8%,transparent)] px-3 py-2 text-[13px] font-medium text-danger"
          >
            <AlertCircle size={14} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <p className="mt-4 text-[12px] leading-relaxed text-muted">
          Bazı siteler tarayıcıdan okumayı engeller; bu durumda sayfa genel bir
          okuyucu servisi (r.jina.ai) üzerinden getirilir; yani bağlantı
          tarayıcınızdan çıkar. Taranmış (görsel) PDF’lerde metin çıkarılamaz.
        </p>
      </div>
    </div>
  );
};

export default ImportModal;
