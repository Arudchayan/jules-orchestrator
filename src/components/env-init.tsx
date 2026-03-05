"use client";

import { useEffect, useRef } from "react";
import { hasApiKey, setApiKey } from "@/lib/jules-api";
import { useAutopilotStore } from "@/lib/autopilot";

interface EnvInitProps {
  julesApi?: string;
  geminiApi?: string;
}

export function EnvInit({ julesApi, geminiApi }: EnvInitProps) {
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    if (julesApi && !hasApiKey()) {
      setApiKey(julesApi);
    }

    const currentGeminiKey = useAutopilotStore.getState().geminiKey;
    if (geminiApi && !currentGeminiKey) {
      useAutopilotStore.getState().setGeminiKey(geminiApi);
    }
  }, [julesApi, geminiApi]);

  return null;
}
