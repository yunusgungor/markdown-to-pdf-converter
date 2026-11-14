import { AiProvider, AiServiceError, AiSettings } from './types';

const SETTINGS_KEY = 'mdupdf-ai-settings';

export const KEEP_WITH_NEXT_TOKEN = '<<<KEEP_WITH_NEXT>>>';
export const PAGE_BREAK_TOKEN = '<<<PAGE_BREAK>>>';

/**
 * Both providers speak the [OI] Chat Completions API, so one fetch path
 * covers Gemini's compatibility endpoint and any other compatible server.
 */
export const PROVIDER_DEFAULTS: Record<
  AiProvider,
  { baseUrl: string; model: string; label: string; keyHint: string }
> = {
  gemini: {
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-2.5-flash',
    label: 'Google Gemini',
    keyHint: 'AIza... (aistudio.google.com/apikey)',
  },
  openai: {
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    label: '[OI]-uyumlu',
    keyHint: 'sk-... (veya yerel sunucunuzun anahtarı)',
  },
};

export const DEFAULT_AI_SETTINGS: AiSettings = {
  provider: 'gemini',
  apiKey: '',
  baseUrl: PROVIDER_DEFAULTS.gemini.baseUrl,
  model: PROVIDER_DEFAULTS.gemini.model,
};

const PLACEHOLDER_PATTERNS = [
  /your[_-]?(api[_-]?)?key/i,
  /insert[_-]?(your[_-]?)?(api[_-]?)?key/i,
  /placeholder/i,
  /^x+$/i,
  /^sk-x+$/i,
];

/** Trim, drop trailing slashes, and accept a pasted ".../chat/completions" URL. */
export const normalizeBaseUrl = (raw: string): string =>
  raw
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/chat\/completions$/i, '');

export const isPlaceholderKey = (value: string): boolean => {
  const key = value.trim();
  if (!key) return true;
  return PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(key));
};

/** Returns a Turkish, user-facing reason the settings cannot be used yet. */
export const validateAiSettings = (settings: AiSettings): string | null => {
  const apiKey = settings.apiKey.trim();
  if (!apiKey) {
    return 'AI özellikleri için kendi API anahtarınızı girin.';
  }
  if (isPlaceholderKey(apiKey)) {
    return 'API anahtarı bir şablon değerine benziyor. Gerçek anahtarınızı girin.';
  }
  if (!settings.baseUrl.trim()) {
    return 'API adresi (base URL) boş olamaz.';
  }
  if (!/^https?:\/\//i.test(settings.baseUrl.trim())) {
    return 'API adresi http:// veya https:// ile başlamalı.';
  }
  if (!settings.model.trim()) {
    return 'Model adı boş olamaz.';
  }
  return null;
};

export const loadAiSettings = (): AiSettings => {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_AI_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AiSettings>;
    const provider: AiProvider =
      parsed.provider === 'openai' ? 'openai' : 'gemini';
    return {
      provider,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      baseUrl:
        typeof parsed.baseUrl === 'string' && parsed.baseUrl.trim()
          ? parsed.baseUrl
          : PROVIDER_DEFAULTS[provider].baseUrl,
      model:
        typeof parsed.model === 'string' && parsed.model.trim()
          ? parsed.model
          : PROVIDER_DEFAULTS[provider].model,
    };
  } catch {
    return DEFAULT_AI_SETTINGS;
  }
};

export const saveAiSettings = (settings: AiSettings): void => {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* private mode / full quota — the session still works, it just won't persist */
  }
};

export const clearAiSettings = (): void => {
  try {
    localStorage.removeItem(SETTINGS_KEY);
  } catch {
    /* ignore */
  }
};

const normalizeAiError = (error: unknown, status?: number): AiServiceError => {
  if (error instanceof AiServiceError) return error;

  const message = error instanceof Error ? error.message : String(error);

  if (status === 401 || status === 403 || /api key not valid|invalid api key|unauthorized/i.test(message)) {
    return new AiServiceError(
      'invalid_api_key',
      'API anahtarı reddedildi. Anahtarınızı kontrol edin.'
    );
  }
  if (/expired/i.test(message)) {
    return new AiServiceError(
      'expired_api_key',
      'API anahtarının süresi dolmuş. Yeni bir anahtar girin.'
    );
  }
  if (status === 429) {
    return new AiServiceError(
      'request_failed',
      'Sağlayıcı istek limiti aşıldı. Biraz sonra tekrar deneyin.'
    );
  }
  if (status === 404) {
    return new AiServiceError(
      'request_failed',
      'Model veya adres bulunamadı. Model adını ve base URL\'yi kontrol edin.'
    );
  }
  return new AiServiceError(
    'request_failed',
    'AI isteği başarısız oldu. Anahtarı, adresi ve ağ bağlantısını kontrol edin.'
  );
};

interface ChatMessage {
  role: 'system' | 'user';
  content: string;
}

/**
 * One Chat Completions call. The key goes in the Authorization header only —
 * never into a URL, so it cannot leak through history or proxy logs.
 */
export const chatComplete = async (
  settings: AiSettings,
  messages: ChatMessage[],
  temperature = 0.2
): Promise<string> => {
  const problem = validateAiSettings(settings);
  if (problem) {
    throw new AiServiceError('missing_api_key', problem);
  }

  const url = `${normalizeBaseUrl(settings.baseUrl)}/chat/completions`;
  let response: Response;

  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: settings.model.trim(),
        messages,
        temperature,
      }),
    });
  } catch {
    throw new AiServiceError(
      'request_failed',
      'Sağlayıcıya ulaşılamadı. Adresi ve ağ bağlantınızı kontrol edin.'
    );
  }

  if (!response.ok) {
    let detail = '';
    try {
      const body = await response.json();
      detail = body?.error?.message || body?.message || '';
    } catch {
      /* non-JSON error body */
    }
    throw normalizeAiError(
      detail ? new Error(detail) : new Error(`HTTP ${response.status}`),
      response.status
    );
  }

  const data = await response.json();
  const text: unknown =
    data?.choices?.[0]?.message?.content ?? data?.choices?.[0]?.text;

  if (typeof text !== 'string' || !text.trim()) {
    throw new AiServiceError(
      'request_failed',
      'Sağlayıcı boş bir yanıt döndü. Model adını kontrol edin.'
    );
  }

  return text;
};

/** Cheapest possible round trip, used by the settings dialog's "Test et". */
export const testAiConnection = async (settings: AiSettings): Promise<void> => {
  await chatComplete(
    settings,
    [{ role: 'user', content: 'Reply with the single word: OK' }],
    0
  );
};

export const enhanceMarkdownContent = async (
  content: string,
  settings: AiSettings
): Promise<string> => {
  const text = await chatComplete(
    settings,
    [
      {
        role: 'system',
        content:
          'You are a Markdown editor preparing documents for professional PDF export. ' +
          'Return only the final markdown, no commentary, no code fences around the whole document.',
      },
      {
        role: 'user',
        content: `Optimize the following Markdown for a professional PDF export.
Ensure tables are well-formatted, improve sentence structure, and maintain all Mermaid diagrams, LaTeX math, and links.
Preserve the original meaning and data exactly.
When a section should start on a new PDF page to preserve semantic continuity, insert a standalone line containing exactly ${PAGE_BREAK_TOKEN} before that section.
Use page-break markers sparingly and only before major headings or large blocks that should not be split awkwardly.
Never place ${PAGE_BREAK_TOKEN} inside tables, lists, code fences, Mermaid blocks, or LaTeX blocks.
Do not remove any existing diagrams.

Content:
${content}`,
      },
    ],
    0.2
  );

  return text || content;
};

export const prepareMarkdownForPdfLayout = async (
  content: string,
  settings: AiSettings
): Promise<string> => {
  const text = await chatComplete(
    settings,
    [
      {
        role: 'system',
        content:
          'You prepare Markdown for PDF pagination. You never rewrite content; ' +
          'you only add control lines. Return only the final markdown.',
      },
      {
        role: 'user',
        content: `Preserve the original wording, numbers, meaning, tables, Mermaid blocks, LaTeX, and links exactly.
You may only add standalone control lines when helpful:
- ${KEEP_WITH_NEXT_TOKEN}
- ${PAGE_BREAK_TOKEN}

Rules:
- Use ${KEEP_WITH_NEXT_TOKEN} before headings or short intro paragraphs that should stay with the next meaningful block.
- Use ${PAGE_BREAK_TOKEN} only before major sections when a clean new page is clearly better.
- Never place control lines inside tables, lists, blockquotes, code fences, Mermaid blocks, or LaTeX blocks.
- Do not rewrite the content unless absolutely necessary for preserving structure.

Content:
${content}`,
      },
    ],
    0.1
  );

  return text || content;
};
