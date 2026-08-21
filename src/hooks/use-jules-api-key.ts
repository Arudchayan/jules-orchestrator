"use client"

import { useSyncExternalStore } from "react"

import {
  hasApiKey,
  JULES_API_KEY_CHANGED_EVENT,
} from "@/modules/jules-bridge"

function subscribe(onStoreChange: () => void) {
  if (typeof window === "undefined") {
    return () => {}
  }
  const onStorage = () => {
    onStoreChange()
  }
  const onJulesKey = () => {
    onStoreChange()
  }
  window.addEventListener("storage", onStorage)
  window.addEventListener(JULES_API_KEY_CHANGED_EVENT, onJulesKey as EventListener)
  return () => {
    window.removeEventListener("storage", onStorage)
    window.removeEventListener(JULES_API_KEY_CHANGED_EVENT, onJulesKey as EventListener)
  }
}

function getSnapshot() {
  return hasApiKey()
}

function getServerSnapshot() {
  return false
}

/** Reactive Jules API key presence (localStorage/cookie + same-tab updates). */
export function useJulesApiKeyConfigured() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
