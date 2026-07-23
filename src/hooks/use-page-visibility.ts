"use client"

import { useEffect, useState } from "react"

/** Returns whether the document is currently visible (tab focused / not hidden). */
export function usePageVisibility(): boolean {
  const [isVisible, setIsVisible] = useState(() =>
    typeof document === "undefined" ? true : document.visibilityState !== "hidden",
  )

  useEffect(() => {
    const onVisibility = () => {
      setIsVisible(document.visibilityState !== "hidden")
    }
    document.addEventListener("visibilitychange", onVisibility)
    return () => document.removeEventListener("visibilitychange", onVisibility)
  }, [])

  return isVisible
}
