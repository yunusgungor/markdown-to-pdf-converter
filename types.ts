export interface MarkdownContent {
  text: string;
  title: string;
}

export enum AppStatus {
  IDLE = 'IDLE',
  PROCESSING = 'PROCESSING',
  EXPORTING = 'EXPORTING',
  ERROR = 'ERROR'
}

export enum Theme {
  LIGHT = 'light',
  DARK = 'dark'
}

export interface ProcessingState {
  status: AppStatus;
  message?: string;
}

/** Which endpoint family the user's own key belongs to. */
export type AiProvider = 'gemini' | 'openai';

/**
 * BYOK configuration. Lives in the visitor's own localStorage and never in the
 * build: nothing is sent anywhere except the endpoint the user typed.
 */
export interface AiSettings {
  provider: AiProvider;
  apiKey: string;
  /** Chat-completions base URL, e.g. https://api.openai.com/v1 */
  baseUrl: string;
  /** Model id, free text — proxies and local servers name models differently. */
  model: string;
}

export type AiErrorCode =
  | 'missing_api_key'
  | 'invalid_api_key'
  | 'expired_api_key'
  | 'request_failed';

export class AiServiceError extends Error {
  code: AiErrorCode;

  constructor(code: AiErrorCode, message: string) {
    super(message);
    this.name = 'AiServiceError';
    this.code = code;
  }
}
