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

  const fieldClass = 't-input';

  return (
    <div
      className="no-print fixed inset-0 z-[110] flex items-center justify-center bg-ink/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-settings-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="panel w-full max-w-lg bg-plate p-6">
        <div className="flex items-start justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-control bg-ink text-inverse">
              <KeyRound size={18} />
            </div>
            <div>
              <h2
                id="ai-settings-title"
                className="font-display text-[15px] font-semibold tracking-[-0.02em] text-ink"
              >
                AI Sağlayıcısı
              </h2>
              <p className="t-label mt-0.5 block">
                Anahtarınız yalnızca bu tarayıcıda saklanır, sunucumuza gitmez.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Ayarları kapat"
            className="t-btn t-icon border-transparent bg-transparent shadow-none"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <span className="t-label mb-1.5 block">
              Sağlayıcı
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(['gemini', 'openai'] as AiProvider[]).map((provider) => (
                <button
                  key={provider}
                  onClick={() => changeProvider(provider)}
                  aria-pressed={draft.provider === provider}
                  className={`t-btn flex-1 text-[13px] ${
                    draft.provider === provider ? 't-btn--primary' : ''
                  }`}
                >
                  {PROVIDER_DEFAULTS[provider].label}
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="t-label mb-1.5 block">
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
                className="absolute right-1 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-ink"
              >
                {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>

          <label className="block">
            <span className="t-label mb-1.5 block">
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
            <span className="t-label mb-1.5 block">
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
            className={`mt-4 flex items-start gap-2 border-l-2 bg-paper-2 px-3 py-2 text-[13px] font-medium ${
              feedback.ok
                ? 'border-[var(--color-success)] text-[var(--color-success)]'
                : 'border-danger text-danger'
            }`}
          >
            {feedback.ok && <Check size={14} className="mt-0.5 shrink-0" />}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="mt-6 flex items-center justify-between gap-3">
          <button
            onClick={handleTest}
            disabled={testing || Boolean(problem)}
            className="t-btn"
          >
            {testing ? <Loader2 size={16} className="animate-spin" /> : null}
            Test et
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="t-btn border-0 bg-transparent"
            >
              Vazgeç
            </button>
            <button
              onClick={handleSave}
              className="t-btn t-btn--primary"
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
