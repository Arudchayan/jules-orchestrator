import { useCallback, useState } from "react";
import type { Node, Edge } from "@xyflow/react";

interface HistoryState {
  nodes: Node[];
  edges: Edge[];
}

export function useFlowHistory(initialNodes: Node[] = [], initialEdges: Edge[] = []) {
  const [history, setHistory] = useState<HistoryState[]>([{ nodes: initialNodes, edges: initialEdges }]);
  const [index, setIndex] = useState(0);

  const takeSnapshot = useCallback((nodes: Node[], edges: Edge[]) => {
      // Use 'index' from closure since it's a dependency
      const newLength = index + 2;
      const willShift = newLength > 50;

      setHistory(prev => {
          const newHistory = prev.slice(0, index + 1);
          newHistory.push({
            nodes: JSON.parse(JSON.stringify(nodes)),
            edges: JSON.parse(JSON.stringify(edges))
          });
          if (willShift) {
             newHistory.shift();
          }
          return newHistory;
      });

      setIndex(willShift ? index : index + 1);
  }, [index]);

  const undo = useCallback(() => {
     if (index > 0) {
         setIndex(prev => prev - 1);
         return history[index - 1];
     }
     return null;
  }, [history, index]);

  const redo = useCallback(() => {
     if (index < history.length - 1) {
         setIndex(prev => prev + 1);
         return history[index + 1];
     }
     return null;
  }, [history, index]);

  const canUndo = index > 0;
  const canRedo = index < history.length - 1;

  const clearHistory = useCallback(() => {
      setHistory([]);
      setIndex(-1);
  }, []);

  const setHistoryState = useCallback((nodes: Node[], edges: Edge[]) => {
      setHistory([{
        nodes: JSON.parse(JSON.stringify(nodes)),
        edges: JSON.parse(JSON.stringify(edges))
      }]);
      setIndex(0);
  }, []);

  return {
      takeSnapshot,
      undo,
      redo,
      canUndo,
      canRedo,
      clearHistory,
      setHistoryState,
      history
  };
}
