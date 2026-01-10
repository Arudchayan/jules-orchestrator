import { describe, it, expect, vi, beforeEach } from 'vitest';
import { JulesClient } from './jules-api';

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
