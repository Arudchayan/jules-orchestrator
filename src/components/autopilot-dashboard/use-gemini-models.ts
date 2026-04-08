"use client";

import { useEffect, useState } from "react";

import { GeminiClient } from "@/lib/gemini";

import type { GeminiModelOption } from "./types";

export function useGeminiModels(geminiKey: string) {
  const [availableModels, setAvailableModels] = useState<GeminiModelOption[]>([]);

  useEffect(() => {
    async function fetchModels() {
      if (!geminiKey) return;
      const client = new GeminiClient(geminiKey);
      const models = await client.listModels();
      if (models.length > 0) {
        setAvailableModels(models);
      }
    }
    fetchModels();
  }, [geminiKey]);

  return { availableModels };
}
