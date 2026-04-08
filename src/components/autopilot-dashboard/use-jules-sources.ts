"use client";

import { useEffect, useState } from "react";

import { getJulesClient, type Source } from "@/lib/jules-api";

export function useJulesSources(sourceId: string) {
  const [sources, setSources] = useState<Source[]>([]);
  const [loadingSources, setLoadingSources] = useState(false);
  const [manualSourceMode, setManualSourceMode] = useState(false);

  useEffect(() => {
    async function fetchSources() {
      const client = getJulesClient();
      if (!client) return;

      setLoadingSources(true);
      try {
        const { sources: list } = await client.listSources(50);
        setSources(list || []);
        if ((!list || list.length === 0) && !sourceId) {
          setManualSourceMode(true);
        }
      } catch (e) {
        console.error("Failed to fetch sources:", e);
        setManualSourceMode(true);
      } finally {
        setLoadingSources(false);
      }
    }
    fetchSources();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { sources, loadingSources, manualSourceMode, setManualSourceMode };
}
