"use client"

import * as React from "react"
import { useEffect, useCallback } from "react"
import { useGlobalNow } from "@/hooks/use-global-now"

interface RateLimitCooldownProps {
  resetTime: number
  onExpire: () => void
}

export function RateLimitCooldown({ resetTime, onExpire }: RateLimitCooldownProps) {
  const now = useGlobalNow()
  const remainingSecs = resetTime - now

  const handleExpire = useCallback(() => {
    onExpire();
  }, [onExpire]);

  useEffect(() => {
    if (remainingSecs <= 0) {
      handleExpire();
    }
  }, [remainingSecs, handleExpire])

  if (remainingSecs <= 0) return null

  return (
    <p className="text-xs text-destructive">
      Rate limit exceeded. Try again in {remainingSecs}s.
    </p>
  )
}
