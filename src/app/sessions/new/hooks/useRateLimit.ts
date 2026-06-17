"use client"

import { useEffect, useState, useRef } from "react"
import { useAppStore } from "@/lib/store"

export function useRateLimit() {
  const rateLimitRemaining = useAppStore((s) => s.rateLimitRemaining)
  const rateLimitReset = useAppStore((s) => s.rateLimitReset)
  const setRateLimit = useAppStore((s) => s.setRateLimit)
  const [cooldownExpired, setCooldownExpired] = useState(false)
  const [initialTime] = useState(() => Math.floor(Date.now() / 1000))
  const lastResetRef = useRef(rateLimitReset)

  useEffect(() => {
    if (rateLimitReset === lastResetRef.current) return
    lastResetRef.current = rateLimitReset
    setCooldownExpired(false)
  }, [rateLimitReset])

  const isRateLimitedData = rateLimitRemaining === 0 && rateLimitReset !== null && initialTime < rateLimitReset
  const isCooldownActive = isRateLimitedData && !cooldownExpired

  const handleExpire = () => {
    setCooldownExpired(true)
    setRateLimit(1, 0)
  }

  return {
    rateLimitReset,
    isCooldownActive,
    handleExpire,
  }
}
