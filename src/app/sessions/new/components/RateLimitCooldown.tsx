"use client"

import * as React from "react"

interface RateLimitCooldownProps {
  resetTime: number
  onExpire: () => void
}

export function RateLimitCooldown({ resetTime, onExpire }: RateLimitCooldownProps) {
  const [now, setNow] = React.useState(() => Math.floor(Date.now() / 1000))

  React.useEffect(() => {
    const timer = setInterval(() => {
      const current = Math.floor(Date.now() / 1000)
      setNow(current)
      if (resetTime - current <= 0) {
        clearInterval(timer)
        onExpire()
      }
    }, 1000)
    return () => clearInterval(timer)
  }, [resetTime, onExpire])

  const remainingSecs = resetTime - now
  if (remainingSecs <= 0) return null

  return (
    <p className="text-xs text-destructive">
      Rate limit exceeded. Try again in {remainingSecs}s.
    </p>
  )
}
