import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  DEFAULT_AI_SETTINGS,
  PROVIDER_DEFAULTS,
  chatComplete,
  enhanceMarkdownContent,
  isPlaceholderKey,
  loadAiSettings,
  normalizeBaseUrl,
  saveAiSettings,
  validateAiSettings,
} from '../aiService';
import { AiServiceError, AiSettings } from '../types';

const settings = (overrides: Partial<AiSettings> = {}): AiSettings => ({
  provider: 'openai',
  apiKey: 'sk-test-1234567890',
  baseUrl: 'https://api.example.com/v1',
  model: 'test-model',
  ...overrides,
});

const okResponse = (content: string) =>
  ({
    ok: true,
    status: 200,
    json: async () => ({ choices: [{ message: { content } }] }),
  }) as unknown as Response;

const errorResponse = (status: number, message: string) =>
  ({
    ok: false,
    status,
    json: async () => ({ error: { message } }),
  }) as unknown as Response;

describe('normalizeBaseUrl', () => {
  it('strips trailing slashes', () => {
    expect(normalizeBaseUrl('https://api.example.com/v1///')).toBe(
      'https://api.example.com/v1'
    );
  });

  it('accepts a pasted chat/completions URL', () => {
    expect(
      normalizeBaseUrl('https://api.example.com/v1/chat/completions')
    ).toBe('https://api.example.com/v1');
  });

  it('leaves a clean base untouched', () => {
    expect(normalizeBaseUrl('  https://x.dev/v1  ')).toBe('https://x.dev/v1');
  });
});

describe('isPlaceholderKey', () => {
  it.each(['', '   ', 'YOUR_API_KEY', 'insert_your_key', 'PLACEHOLDER', 'xxxxxx'])(
    'rejects %s',
    (value) => {
      expect(isPlaceholderKey(value)).toBe(true);
    }
  );

  it.each(['AIzaSyD-1234567890', 'sk-proj-abc123', 'local-llm'])(
    'accepts %s',
    (value) => {
      expect(isPlaceholderKey(value)).toBe(false);
    }
  );
});

describe('validateAiSettings', () => {
  it('passes a complete configuration', () => {
    expect(validateAiSettings(settings())).toBeNull();
  });

  it('requires a key', () => {
    expect(validateAiSettings(settings({ apiKey: '' }))).toContain('API anahtar');
  });

  it('rejects a placeholder key', () => {
    expect(validateAiSettings(settings({ apiKey: 'YOUR_API_KEY' }))).toContain(
      'şablon'
    );
  });

  it('requires an http(s) base URL', () => {
    expect(validateAiSettings(settings({ baseUrl: 'api.example.com' }))).toContain(
      'http'
    );
  });

  it('requires a model', () => {
    expect(validateAiSettings(settings({ model: '  ' }))).toContain('Model');
  });
});

describe('loadAiSettings / saveAiSettings', () => {
  beforeEach(() => localStorage.clear());

  it('returns provider defaults when nothing is stored', () => {
    expect(loadAiSettings()).toEqual(DEFAULT_AI_SETTINGS);
  });

  it('round-trips a saved configuration', () => {
    const saved = settings({ apiKey: 'sk-live-abcdef' });
    saveAiSettings(saved);
    expect(loadAiSettings()).toEqual(saved);
  });

  it('survives corrupt JSON', () => {
    localStorage.setItem('mdupdf-ai-settings', '{not json');
    expect(loadAiSettings()).toEqual(DEFAULT_AI_SETTINGS);
  });

  it('falls back to provider defaults for missing fields', () => {
    localStorage.setItem(
      'mdupdf-ai-settings',
      JSON.stringify({ provider: 'gemini', apiKey: 'AIza-test' })
    );
    const loaded = loadAiSettings();
    expect(loaded.baseUrl).toBe(PROVIDER_DEFAULTS.gemini.baseUrl);
    expect(loaded.model).toBe(PROVIDER_DEFAULTS.gemini.model);
    expect(loaded.apiKey).toBe('AIza-test');
  });
});

describe('chatComplete', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('posts to <baseUrl>/chat/completions with a bearer key', async () => {
    fetchMock.mockResolvedValue(okResponse('hello'));

    const text = await chatComplete(settings(), [
      { role: 'user', content: 'hi' },
    ]);

    expect(text).toBe('hello');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.example.com/v1/chat/completions');
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer sk-test-1234567890');
    const body = JSON.parse(init.body);
    expect(body.model).toBe('test-model');
    expect(body.messages).toEqual([{ role: 'user', content: 'hi' }]);
  });

  it('refuses to call the network without a key', async () => {
    await expect(
      chatComplete(settings({ apiKey: '' }), [{ role: 'user', content: 'hi' }])
    ).rejects.toBeInstanceOf(AiServiceError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('maps 401 to invalid_api_key', async () => {
    fetchMock.mockResolvedValue(errorResponse(401, 'Incorrect API key'));
    await expect(
      chatComplete(settings(), [{ role: 'user', content: 'hi' }])
    ).rejects.toMatchObject({ code: 'invalid_api_key' });
  });

  it('maps 429 to request_failed with a rate-limit message', async () => {
    fetchMock.mockResolvedValue(errorResponse(429, 'rate limited'));
    await expect(
      chatComplete(settings(), [{ role: 'user', content: 'hi' }])
    ).rejects.toMatchObject({ code: 'request_failed' });
  });

  it('maps a network failure to request_failed', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(
      chatComplete(settings(), [{ role: 'user', content: 'hi' }])
    ).rejects.toMatchObject({ code: 'request_failed' });
  });

  it('rejects an empty completion', async () => {
    fetchMock.mockResolvedValue(okResponse('   '));
    await expect(
      chatComplete(settings(), [{ role: 'user', content: 'hi' }])
    ).rejects.toMatchObject({ code: 'request_failed' });
  });

  it('accepts the legacy choices[0].text shape', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ choices: [{ text: 'legacy' }] }),
    } as unknown as Response);
    await expect(
      chatComplete(settings(), [{ role: 'user', content: 'hi' }])
    ).resolves.toBe('legacy');
  });
});

describe('enhanceMarkdownContent', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(okResponse('# Improved'))
    );
  });

  afterEach(() => vi.unstubAllGlobals());

  it('returns the model output', async () => {
    await expect(
      enhanceMarkdownContent('# raw', settings())
    ).resolves.toBe('# Improved');
  });

  it('passes the page-break token instruction to the model', async () => {
    await enhanceMarkdownContent('# raw', settings());
    const body = JSON.parse(
      (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0][1].body
    );
    expect(body.messages[1].content).toContain('<<<PAGE_BREAK>>>');
  });
});
