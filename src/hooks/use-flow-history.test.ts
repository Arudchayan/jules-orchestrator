import { renderHook, act } from '@testing-library/react';
import { useFlowHistory } from './use-flow-history';
import { describe, it, expect } from 'vitest';

describe('useFlowHistory', () => {
  it('initializes correctly', () => {
    const { result } = renderHook(() => useFlowHistory([], []));
    expect(result.current.canUndo).toBe(false);
    expect(result.current.canRedo).toBe(false);
    expect(result.current.history).toHaveLength(1);
  });

  it('snapshots state', () => {
    const { result } = renderHook(() => useFlowHistory([], []));

    act(() => {
      result.current.takeSnapshot([{ id: '1', position: { x: 0, y: 0 }, data: {} }], []);
    });

    expect(result.current.canUndo).toBe(true);
    expect(result.current.canRedo).toBe(false);
    expect(result.current.history).toHaveLength(2);
  });

  it('undoes state', () => {
    const { result } = renderHook(() => useFlowHistory([], []));

    act(() => {
      result.current.takeSnapshot([{ id: '1', position: { x: 0, y: 0 }, data: {} }], []);
    });

    let state;
    act(() => {
      state = result.current.undo();
    });

    expect(state?.nodes).toEqual([]);
    expect(result.current.canUndo).toBe(false);
    expect(result.current.canRedo).toBe(true);
  });

  it('redoes state', () => {
    const { result } = renderHook(() => useFlowHistory([], []));

    act(() => {
      result.current.takeSnapshot([{ id: '1', position: { x: 0, y: 0 }, data: {} }], []);
    });

    act(() => {
      result.current.undo();
    });

    let state;
    act(() => {
      state = result.current.redo();
    });

    expect(state?.nodes).toHaveLength(1);
    expect(result.current.canUndo).toBe(true);
    expect(result.current.canRedo).toBe(false);
  });

  it('limits history size', () => {
    const { result } = renderHook(() => useFlowHistory([], []));

    // Fill up history > 50
    for (let i = 0; i < 60; i++) {
        act(() => {
            result.current.takeSnapshot([{ id: `${i}`, position: { x: 0, y: 0 }, data: {} }], []);
        });
    }

    expect(result.current.history.length).toBeLessThanOrEqual(51); // 50 items + initial? No, logic says shift if > 50. So max 50.
    // Wait, my logic:
    // newHistory.push(...) -> length + 1.
    // if length > 50 -> shift. -> length 50.
    // So max length is 50.

    expect(result.current.history).toHaveLength(50);
    // Check if the last item is "59"
    const lastState = result.current.history[49];
    expect(lastState.nodes[0].id).toBe('59');
  });
});
