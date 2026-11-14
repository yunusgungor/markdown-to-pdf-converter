import React, { useEffect, useState } from 'react';
import { Check, Eye, EyeOff, KeyRound, Loader2, X } from 'lucide-react';
import {
  AiSettings,
  AiProvider,
} from '../types';
import {
  PROVIDER_DEFAULTS,
  testAiConnection,
  validateAiSettings,
} from '../aiService';

interface SettingsModalProps {
  settings: AiSettings;
  onSave: (settings: AiSettings) => void;
  onClose: () => void;
}

const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<AiSettings>(settings);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const changeProvider = (provider: AiProvider) => {
    setFeedback(null);
    // Switching provider replaces the endpoint/model defaults, but keeps the key
    // the user already typed — they may have pasted it before picking a provider.
    setDraft((prev) => ({
      ...prev,
      provider,
      baseUrl: PROVIDER_DEFAULTS[provider].baseUrl,
      model: PROVIDER_DEFAULTS[provider].model,
    }));
  };

  const problem = validateAiSettings(draft);

  const handleTest = async () => {
    setTesting(true);
    setFeedback(null);
    try {
      await testAiConnection(draft);
      setFeedback({ ok: true, text: 'Bağlantı başarılı. Anahtar çalışıyor.' });
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Bağlantı kurulamadı.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = () => {
    if (problem) {
      setFeedback({ ok: false, text: problem });
      return;
    }
    onSave({
      ...draft,
      apiKey: draft.apiKey.trim(),
      baseUrl: draft.baseUrl.trim(),
      model: draft.model.trim(),
    });
  };

  const fieldClass =
    'w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500';

  return (
    <div
      className="no-print fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/40 dark:bg-slate-950/60 backdrop-blur-[3px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-settings-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex items-start justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 p-2 rounded-xl text-white">
              <KeyRound size={18} />
            </div>
            <div>
              <h2
                id="ai-settings-title"
                className="font-bold text-slate-900 dark:text-slate-100"
              >
                AI Sağlayıcısı
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Anahtarınız yalnızca bu tarayıcıda saklanır, sunucumuza gitmez.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Ayarları kapat"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Sağlayıcı
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(['gemini', 'openai'] as AiProvider[]).map((provider) => (
                <button
                  key={provider}
                  onClick={() => changeProvider(provider)}
                  className={`px-3 py-2 rounded-lg text-sm font-bold border transition-all ${
                    draft.provider === provider
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-300'
                  }`}
                >
                  {PROVIDER_DEFAULTS[provider].label}
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              API Anahtarı
            </span>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={draft.apiKey}
                onChange={(e) => {
                  setFeedback(null);
                  setDraft((prev) => ({ ...prev, apiKey: e.target.value }));
                }}
                placeholder={PROVIDER_DEFAULTS[draft.provider].keyHint}
                autoComplete="off"
                spellCheck={false}
                className={`${fieldClass} pr-10`}
              />
              <button
                onClick={() => setShowKey((v) => !v)}
                aria-label={showKey ? 'Anahtarı gizle' : 'Anahtarı göster'}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>

          <label className="block">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Base URL
            </span>
            <input
              value={draft.baseUrl}
              onChange={(e) => {
                setFeedback(null);
                setDraft((prev) => ({ ...prev, baseUrl: e.target.value }));
              }}
              spellCheck={false}
              className={fieldClass}
            />
          </label>

          <label className="block">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Model
            </span>
            <input
              value={draft.model}
              onChange={(e) => {
                setFeedback(null);
                setDraft((prev) => ({ ...prev, model: e.target.value }));
              }}
              spellCheck={false}
              className={fieldClass}
            />
          </label>
        </div>

        {feedback && (
          <div
            role="status"
            className={`mt-4 flex items-start gap-2 text-xs font-semibold rounded-lg px-3 py-2 ${
              feedback.ok
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400'
                : 'bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-400'
            }`}
          >
            {feedback.ok && <Check size={14} className="mt-0.5 shrink-0" />}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 mt-6">
          <button
            onClick={handleTest}
            disabled={testing || Boolean(problem)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            {testing ? <Loader2 size={16} className="animate-spin" /> : null}
            Test et
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-bold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
            >
              Vazgeç
            </button>
            <button
              onClick={handleSave}
              className="px-5 py-2 rounded-xl text-sm font-bold bg-slate-900 dark:bg-indigo-600 text-white hover:bg-slate-800 dark:hover:bg-indigo-500"
            >
              Kaydet
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsModal;
