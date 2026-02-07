import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useAutopilotStore, type AutopilotTask } from './autopilot';

// Mock dependencies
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

describe('Autopilot Queue Management', () => {
    beforeEach(() => {
        useAutopilotStore.setState({
            queue: [],
            isActive: false,
        });
    });

    const createMockTask = (id: string, title: string): AutopilotTask => ({
        id,
        title,
        prompt: `Prompt for ${title}`,
        priority: 'medium',
        status: 'pending',
        createdAt: new Date().toISOString()
    });

    it('should remove a task by ID', () => {
        const store = useAutopilotStore.getState();
        const task1 = createMockTask('1', 'Task 1');
        const task2 = createMockTask('2', 'Task 2');
        useAutopilotStore.setState({ queue: [task1, task2] });

        store.removeTask('1');

        const updatedQueue = useAutopilotStore.getState().queue;
        expect(updatedQueue).toHaveLength(1);
        expect(updatedQueue[0].id).toBe('2');
    });

    it('should do nothing if removing non-existent task', () => {
        const store = useAutopilotStore.getState();
        const task1 = createMockTask('1', 'Task 1');
        useAutopilotStore.setState({ queue: [task1] });

        store.removeTask('999');

        const updatedQueue = useAutopilotStore.getState().queue;
        expect(updatedQueue).toHaveLength(1);
    });

    it('should move a task up', () => {
        const store = useAutopilotStore.getState();
        const task1 = createMockTask('1', 'Task 1');
        const task2 = createMockTask('2', 'Task 2');
        const task3 = createMockTask('3', 'Task 3');
        useAutopilotStore.setState({ queue: [task1, task2, task3] });

        store.moveTask('2', 'up');

        const updatedQueue = useAutopilotStore.getState().queue;
        expect(updatedQueue[0].id).toBe('2');
        expect(updatedQueue[1].id).toBe('1');
        expect(updatedQueue[2].id).toBe('3');
    });

    it('should move a task down', () => {
        const store = useAutopilotStore.getState();
        const task1 = createMockTask('1', 'Task 1');
        const task2 = createMockTask('2', 'Task 2');
        const task3 = createMockTask('3', 'Task 3');
        useAutopilotStore.setState({ queue: [task1, task2, task3] });

        store.moveTask('2', 'down');

        const updatedQueue = useAutopilotStore.getState().queue;
        expect(updatedQueue[0].id).toBe('1');
        expect(updatedQueue[1].id).toBe('3');
        expect(updatedQueue[2].id).toBe('2');
    });

    it('should not move first task up', () => {
        const store = useAutopilotStore.getState();
        const task1 = createMockTask('1', 'Task 1');
        const task2 = createMockTask('2', 'Task 2');
        useAutopilotStore.setState({ queue: [task1, task2] });

        store.moveTask('1', 'up');

        const updatedQueue = useAutopilotStore.getState().queue;
        expect(updatedQueue[0].id).toBe('1');
        expect(updatedQueue[1].id).toBe('2');
    });

    it('should not move last task down', () => {
        const store = useAutopilotStore.getState();
        const task1 = createMockTask('1', 'Task 1');
        const task2 = createMockTask('2', 'Task 2');
        useAutopilotStore.setState({ queue: [task1, task2] });

        store.moveTask('2', 'down');

        const updatedQueue = useAutopilotStore.getState().queue;
        expect(updatedQueue[0].id).toBe('1');
        expect(updatedQueue[1].id).toBe('2');
    });
});
