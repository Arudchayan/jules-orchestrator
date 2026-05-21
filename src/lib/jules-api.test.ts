import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
    JulesClient,
    setApiKey,
    clearApiKey,
    hasApiKey,
    JULES_API_KEY_CHANGED_EVENT,
} from './jules-api';

describe('JulesClient', () => {
    const apiKey = 'test-api-key';
    let client: JulesClient;
    let fetchMock: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        client = new JulesClient(apiKey);
        fetchMock = vi.fn();
        vi.stubGlobal('fetch', fetchMock as unknown as typeof fetch);
    });

    it('should list sessions correctly', async () => {
        const mockSessions = { sessions: [{ id: '1', title: 'Test' }] };
        fetchMock.mockResolvedValue({
            ok: true,
            json: () => Promise.resolve(mockSessions),
        });

        const result = await client.listSessions();
        expect(result).toEqual(mockSessions);
        expect(fetch).toHaveBeenCalledWith(
            expect.stringContaining('/sessions?pageSize=30'),
            expect.objectContaining({
                headers: expect.objectContaining({
                    'x-goog-api-key': apiKey,
                }),
            })
        );
    });

    it('should handle API errors', async () => {
        fetchMock.mockResolvedValue({
            ok: false,
            status: 403,
            text: () => Promise.resolve('Forbidden'),
        });

        await expect(client.listSessions()).rejects.toThrow('Jules API Error: 403 - Forbidden');
    });

    it('should include pageToken when provided', async () => {
        const mockSessions = { sessions: [{ id: '2', title: 'Next' }], nextPageToken: 'next' };
        fetchMock.mockResolvedValue({
            ok: true,
            json: () => Promise.resolve(mockSessions),
        });

        const result = await client.listSessions(30, 'token-123');
        expect(result).toEqual(mockSessions);
        expect(fetch).toHaveBeenCalledWith(
            expect.stringContaining('/sessions?pageSize=30&pageToken=token-123'),
            expect.objectContaining({
                headers: expect.objectContaining({
                    'x-goog-api-key': apiKey,
                }),
            })
        );
    });

    it('should send a message correctly', async () => {
        fetchMock.mockResolvedValue({
            ok: true,
            json: () => Promise.resolve({}),
        });

        await client.sendMessage('sessions/123', 'Hello Jules');
        expect(fetch).toHaveBeenCalledWith(
            expect.stringContaining('/sessions/123:sendMessage'),
            expect.objectContaining({
                method: 'POST',
                body: JSON.stringify({ prompt: 'Hello Jules' }),
            })
        );
    });
});

describe('Jules API key change events', () => {
    const listeners = new Map<string, Set<EventListener>>();

    beforeEach(() => {
        listeners.clear();
        vi.stubGlobal(
            'window',
            {
                dispatchEvent: vi.fn((event: Event) => {
                    const set = listeners.get(event.type);
                    if (!set) return true;
                    for (const fn of set) {
                        fn(event);
                    }
                    return true;
                }),
                addEventListener: vi.fn((type: string, fn: EventListener) => {
                    let set = listeners.get(type);
                    if (!set) {
                        set = new Set();
                        listeners.set(type, set);
                    }
                    set.add(fn);
                }),
                removeEventListener: vi.fn((type: string, fn: EventListener) => {
                    listeners.get(type)?.delete(fn);
                }),
                localStorage: {
                    setItem: vi.fn(),
                    getItem: vi.fn(() => null),
                    removeItem: vi.fn(),
                },
                location: { protocol: 'https:' },
            } as unknown as Window & typeof globalThis,
        );
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('dispatches JULES_API_KEY_CHANGED_EVENT after setApiKey', () => {
        const spy = vi.fn();
        window.addEventListener(JULES_API_KEY_CHANGED_EVENT, spy);
        setApiKey('k1');
        expect(spy).toHaveBeenCalledTimes(1);
        expect(spy.mock.calls[0][0]).toBeInstanceOf(CustomEvent);
        expect(hasApiKey()).toBe(true);
    });

    it('dispatches JULES_API_KEY_CHANGED_EVENT after clearApiKey', () => {
        setApiKey('k2');
        const spy = vi.fn();
        window.addEventListener(JULES_API_KEY_CHANGED_EVENT, spy);
        clearApiKey();
        expect(spy).toHaveBeenCalledTimes(1);
        expect(hasApiKey()).toBe(false);
    });
});
