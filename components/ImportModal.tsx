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

  const fieldClass =
    'w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500';

  return (
    <div
      className="no-print fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/40 dark:bg-slate-950/60 backdrop-blur-[3px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex items-start justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 p-2 rounded-xl text-white">
              <Upload size={18} />
            </div>
            <div>
              <h2 id="import-title" className="font-bold text-slate-900 dark:text-slate-100">
                İçerik İçe Aktar
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Blog yazısı, PDF veya Markdown — bağlantı ya da dosya olarak.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={Boolean(busy)}
            aria-label="İçe aktarmayı kapat"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleUrl} className="space-y-2">
          <label className="block">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Bağlantıdan
            </span>
            <div className="relative">
              <Link2
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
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
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-slate-900 dark:bg-indigo-600 text-white hover:bg-slate-800 dark:hover:bg-indigo-500 disabled:opacity-50"
          >
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Globe size={16} />}
            {busy ?? 'Bağlantıyı getir'}
          </button>
        </form>

        <div className="flex items-center gap-3 my-5">
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
            veya
          </span>
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
        </div>

        <div
          onDrop={handleDrop}
          onDragOver={(e) => e.preventDefault()}
          className="rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-700 px-4 py-6 text-center"
        >
          <FileText size={22} className="mx-auto text-slate-400 mb-2" />
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
            PDF, Markdown veya metin dosyasını buraya bırakın
          </p>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={Boolean(busy)}
            className="px-4 py-2 rounded-xl text-sm font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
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
            className="mt-4 flex items-start gap-2 text-xs font-semibold rounded-lg px-3 py-2 bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-400"
          >
            <AlertCircle size={14} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <p className="mt-4 text-[10px] leading-relaxed text-slate-400 dark:text-slate-500">
          Bazı siteler tarayıcıdan okumayı engeller; bu durumda sayfa genel bir
          okuyucu servisi (r.jina.ai) üzerinden getirilir — yani bağlantı tarayıcınızdan
          çıkar. Taranmış (görsel) PDF’lerde metin çıkarılamaz.
        </p>
      </div>
    </div>
  );
};

export default ImportModal;
