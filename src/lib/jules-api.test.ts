import { describe, it, expect, vi, beforeEach } from 'vitest';
import { JulesClient } from './jules-api';

describe('JulesClient', () => {
    const apiKey = 'test-api-key';
    let client: JulesClient;

    beforeEach(() => {
        client = new JulesClient(apiKey);
        vi.stubGlobal('fetch', vi.fn());
    });

    it('should list sessions correctly', async () => {
        const mockSessions = { sessions: [{ id: '1', title: 'Test' }] };
        (fetch as any).mockResolvedValue({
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
        (fetch as any).mockResolvedValue({
            ok: false,
            status: 403,
            text: () => Promise.resolve('Forbidden'),
        });

        await expect(client.listSessions()).rejects.toThrow('Jules API Error: 403 - Forbidden');
    });

    it('should send a message correctly', async () => {
        (fetch as any).mockResolvedValue({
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
