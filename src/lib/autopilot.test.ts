import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useAutopilotStore } from './autopilot';
import * as julesApi from './jules-api';
import * as gemini from './gemini';

// Mock Dependencies
vi.mock('./jules-api');
vi.mock('./gemini');

// Mock LocalStorage
const localStorageMock = (function() {
  let store: Record<string, string> = {};
  return {
    getItem: function(key: string) {
      return store[key] || null;
    },
    setItem: function(key: string, value: string) {
      store[key] = value.toString();
    },
    clear: function() {
      store = {};
    },
    removeItem: function(key: string) {
      delete store[key];
    }
  };
})();
Object.defineProperty(window, 'localStorage', { value: localStorageMock });

describe('Autopilot Store Logic', () => {
    beforeEach(() => {
        useAutopilotStore.setState({
            isActive: false,
            queue: [],
            history: [],
            repoSummary: null,
            analysisSessionId: null,
            sourceId: '',
            goal: 'Test Goal',
            geminiKey: 'test-key'
        });
        vi.clearAllMocks();
    });

    it('should start analysis if queue is empty and no summary', async () => {
        const store = useAutopilotStore.getState();
        store.setIsActive(true);
        store.setSourceId('test-repo');

        // Mock Jules Client
        const mockJulesClient = {
            listSessions: vi.fn().mockResolvedValue({ sessions: [] }),
            createSession: vi.fn().mockResolvedValue({ id: 'analysis-session-123', name: 'projects/p/sessions/analysis-session-123' }),
            getSession: vi.fn(),
            listActivities: vi.fn()
        };
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        vi.spyOn(julesApi, 'getJulesClient').mockReturnValue(mockJulesClient as any);

        // Run tick
        await store.tick();

        // Check if Analysis Session was created
        expect(mockJulesClient.createSession).toHaveBeenCalledWith(expect.objectContaining({
            title: '[Auto-Analysis] Repository Context'
        }));

        // Check state update
        expect(useAutopilotStore.getState().analysisSessionId).toBe('projects/p/sessions/analysis-session-123');
    });

    it('should poll analysis and update summary on completion', async () => {
        const store = useAutopilotStore.getState();
        store.setIsActive(true);
        store.setSourceId('test-repo');
        useAutopilotStore.setState({ analysisSessionId: 'analysis-session-123' });

        const mockJulesClient = {
            listSessions: vi.fn().mockResolvedValue({ sessions: [] }),
            getSession: vi.fn().mockResolvedValue({ state: 'COMPLETED' }),
            listActivities: vi.fn().mockResolvedValue({
                activities: [
                    {
                        agentMessaged: { agentMessage: 'This is the repo summary.' },
                        createTime: new Date().toISOString()
                    }
                ]
            })
        };
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        vi.spyOn(julesApi, 'getJulesClient').mockReturnValue(mockJulesClient as any);

        await store.tick();

        expect(mockJulesClient.getSession).toHaveBeenCalledWith('sessions/analysis-session-123');
        expect(mockJulesClient.listActivities).toHaveBeenCalledWith('sessions/analysis-session-123');
        expect(useAutopilotStore.getState().repoSummary).toBe('This is the repo summary.');
        expect(useAutopilotStore.getState().analysisSessionId).toBeNull();
    });

    it('should brainstorm tasks using repo summary', async () => {
        const store = useAutopilotStore.getState();
        store.setIsActive(true);
        store.setSourceId('test-repo');
        useAutopilotStore.setState({ repoSummary: 'Summary exists.' });

        const mockJulesClient = {
            listSessions: vi.fn().mockResolvedValue({ sessions: [] }),
        };
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        vi.spyOn(julesApi, 'getJulesClient').mockReturnValue(mockJulesClient as any);

        // Mock Gemini
        const mockGenerateTasks = vi.fn().mockResolvedValue([
            { title: 'New Task', prompt: 'Do it', priority: 'high' }
        ]);
        // @ts-expect-error Mocking class
        vi.spyOn(gemini, 'GeminiClient').mockImplementation(() => ({
            generateTasks: mockGenerateTasks
        }));

        await store.tick();

        expect(mockGenerateTasks).toHaveBeenCalledWith(
            'Test Goal',
            expect.any(Array),
            expect.any(Array),
            'Summary exists.', 5
        );
        expect(useAutopilotStore.getState().queue).toHaveLength(1);
    });
});
