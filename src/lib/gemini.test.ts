import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GeminiClient } from './gemini';

// Mock fetch globally
const fetchMock = vi.fn();
global.fetch = fetchMock;

describe('GeminiClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should use x-goog-api-key header for authentication in generateTasks', async () => {
    const client = new GeminiClient('test-api-key');
    const mockResponse = {
      candidates: [{
        content: {
          parts: [{ text: JSON.stringify({ tasks: [] }) }]
        }
      }]
    };

    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => mockResponse,
    });

    await client.generateTasks('Test Goal');

    expect(fetchMock).toHaveBeenCalledWith(
      expect.not.stringContaining('key=test-api-key'),
      expect.objectContaining({
        headers: expect.objectContaining({
          'x-goog-api-key': 'test-api-key'
        })
      })
    );
  });

  it('should use x-goog-api-key header for authentication in listModels', async () => {
    const client = new GeminiClient('test-api-key');
    const mockResponse = {
      models: [
        { name: 'models/gemini-1.5-flash', displayName: 'Flash', supportedGenerationMethods: ['generateContent'] }
      ]
    };

    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => mockResponse,
    });

    await client.listModels();

    expect(fetchMock).toHaveBeenCalledWith(
      expect.not.stringContaining('key=test-api-key'),
      expect.objectContaining({
        headers: expect.objectContaining({
          'x-goog-api-key': 'test-api-key'
        })
      })
    );
  });
});
