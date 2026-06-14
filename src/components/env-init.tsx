"use client";

import { useEffect, useRef } from "react";
import { hasApiKey, setApiKey } from "@/lib/jules-api";

interface EnvInitProps {
  julesApi?: string;
}

export function EnvInit({ julesApi }: EnvInitProps) {
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    if (julesApi && !hasApiKey()) {
      setApiKey(julesApi);
    }
  }, [julesApi]);

  return null;
}
