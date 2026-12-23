import type { TraderConfig } from './config.js';

type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

const REQUEST_TIMEOUT_MS = 20_000;

function defaultFetch(input: string, init?: RequestInit): Promise<Response> {
  return fetch(input, init);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function getErrorMessage(body: unknown): string | undefined {
  if (!isRecord(body)) {
    return undefined;
  }

  if (typeof body.message === 'string') {
    return body.message;
  }

  return typeof body.error === 'string' ? body.error : undefined;
}

function isTimeout(error: unknown): boolean {
  return error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
}

function parseJson(text: string): unknown {
  try {
    const parsed: unknown = JSON.parse(text);

    return parsed;
  } catch {
    return undefined;
  }
}

class RecallClient {
  private readonly config: TraderConfig;
  private readonly fetcher: Fetcher;

  constructor(config: TraderConfig, fetcher: Fetcher = defaultFetch) {
    this.config = config;
    this.fetcher = fetcher;
  }

  async getProfile(): Promise<unknown> {
    return this.request('/api/agent/profile');
  }

  async getPortfolio(): Promise<unknown> {
    return this.request('/api/agent/portfolio');
  }

  private async request(path: string): Promise<unknown> {
    const response = await this.send(path);
    const body = parseJson(await response.text());

    if (!response.ok) {
      const detail = getErrorMessage(body) ?? response.statusText;
      throw new Error(`Recall request failed (${String(response.status)}): ${detail}`);
    }

    if (body === undefined) {
      throw new Error('Recall returned a response that is not JSON');
    }

    return body;
  }

  private async send(path: string): Promise<Response> {
    try {
      return await this.fetcher(`${this.config.apiUrl}${path}`, {
        headers: {
          Authorization: `Bearer ${this.config.apiKey}`,
          'Content-Type': 'application/json',
        },
        method: 'GET',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error: unknown) {
      if (isTimeout(error)) {
        throw new Error(
          `Recall request timed out after ${String(REQUEST_TIMEOUT_MS / 1_000)} seconds`,
          { cause: error }
        );
      }

      throw error;
    }
  }
}

export { RecallClient };
export type { Fetcher };
