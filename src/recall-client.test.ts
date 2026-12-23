import { describe, expect, it, vi } from 'vitest';

import { SANDBOX_API_URL } from './config.js';
import { RecallClient } from './recall-client.js';

describe('RecallClient', () => {
  it('authenticates profile requests against the sandbox', async () => {
    const fetcher = vi.fn((_input: string, _init?: RequestInit) =>
      Promise.resolve(
        new Response(JSON.stringify({ agent: { handle: 'krang-trader' }, success: true }))
      )
    );
    const client = new RecallClient({ apiKey: 'secret', apiUrl: SANDBOX_API_URL }, fetcher);

    await expect(client.getProfile()).resolves.toEqual({
      agent: { handle: 'krang-trader' },
      success: true,
    });
    expect(fetcher).toHaveBeenCalledTimes(1);

    const [url, init] = fetcher.mock.calls[0] ?? [];

    expect(url).toBe(`${SANDBOX_API_URL}/api/agent/profile`);
    expect(init?.headers).toEqual({
      Authorization: 'Bearer secret',
      'Content-Type': 'application/json',
    });
    expect(init?.method).toBe('GET');
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it('surfaces API errors without exposing the key', async () => {
    const fetcher = vi.fn(() =>
      Promise.resolve(
        new Response(JSON.stringify({ message: 'Unauthorized' }), {
          status: 401,
          statusText: 'Unauthorized',
        })
      )
    );
    const client = new RecallClient({ apiKey: 'secret', apiUrl: SANDBOX_API_URL }, fetcher);

    await expect(client.getProfile()).rejects.toThrow('Recall request failed (401): Unauthorized');
  });

  it('reports a non-JSON error body with the status instead of a parse error', async () => {
    const fetcher = vi.fn(() =>
      Promise.resolve(
        new Response('<html>Bad Gateway</html>', { status: 502, statusText: 'Bad Gateway' })
      )
    );
    const client = new RecallClient({ apiKey: 'secret', apiUrl: SANDBOX_API_URL }, fetcher);

    await expect(client.getPortfolio()).rejects.toThrow('Recall request failed (502): Bad Gateway');
  });

  it('rejects a successful response that is not JSON', async () => {
    const fetcher = vi.fn(() => Promise.resolve(new Response('not json')));
    const client = new RecallClient({ apiKey: 'secret', apiUrl: SANDBOX_API_URL }, fetcher);

    await expect(client.getProfile()).rejects.toThrow(
      'Recall returned a response that is not JSON'
    );
  });

  it('reports a timed-out request without exposing the key', async () => {
    const fetcher = vi.fn(() =>
      Promise.reject(new DOMException('The operation timed out', 'TimeoutError'))
    );
    const client = new RecallClient({ apiKey: 'secret', apiUrl: SANDBOX_API_URL }, fetcher);

    await expect(client.getProfile()).rejects.toThrow('Recall request timed out after 20 seconds');
  });
});
