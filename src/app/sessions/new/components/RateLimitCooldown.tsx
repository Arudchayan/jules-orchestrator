"use client"

import * as React from "react"
import { useState, useEffect, useCallback } from "react"

interface RateLimitCooldownProps {
  resetTime: number
  onExpire: () => void
}

export function RateLimitCooldown({ resetTime, onExpire }: RateLimitCooldownProps) {
  const [remainingSecs, setRemainingSecs] = useState<number>(() => resetTime - Math.floor(Date.now() / 1000))

  const handleExpire = useCallback(() => {
    onExpire();
  }, [onExpire]);

  useEffect(() => {
    const calculateRemaining = () => resetTime - Math.floor(Date.now() / 1000);

    let isMounted = true;

    if (calculateRemaining() <= 0) {
      handleExpire();
      return;
    }

    const interval = setInterval(() => {
      if (!isMounted) return;
      const remaining = calculateRemaining();
      setRemainingSecs(remaining);
      if (remaining <= 0) {
        clearInterval(interval);
        handleExpire();
      }
    }, 1000)

    return () => {
      isMounted = false;
      clearInterval(interval)
    }
  }, [resetTime, handleExpire])

  if (remainingSecs <= 0) return null

  return (
    <p className="text-xs text-destructive">
      Rate limit exceeded. Try again in {remainingSecs}s.
    </p>
  )
}
