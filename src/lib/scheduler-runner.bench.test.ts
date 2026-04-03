import { describe, bench, vi } from 'vitest';
import { useAppStore } from './store';

describe('Workflow Lookups', () => {
    // Setup state
    const workflows = Array.from({ length: 1000 }, (_, i) => ({
        id: `wf-${i}`,
        name: `Workflow ${i}`,
        steps: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    }));

    useAppStore.setState({ workflows } as any);

    bench('O(N) Find Array', () => {
        const state = useAppStore.getState();
        for (let i = 0; i < 1000; i++) {
            const id = `wf-${i}`;
            const workflow = state.workflows.find((w) => w.id === id);
        }
    });

    bench('O(1) Map Lookup', () => {
        const state = useAppStore.getState();
        const map = new Map(state.workflows.map(w => [w.id, w]));
        for (let i = 0; i < 1000; i++) {
            const id = `wf-${i}`;
            const workflow = map.get(id);
        }
    });
});
