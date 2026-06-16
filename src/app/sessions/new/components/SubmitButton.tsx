"use client"

import { Play } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { RateLimitCooldown } from "./RateLimitCooldown"

interface SubmitButtonProps {
  onSubmit: () => void
  isPending: boolean
  isFormValid: boolean
  showErrors: boolean
  isCooldownActive: boolean
  rateLimitReset: number | null
  onRateLimitExpire: () => void
}

export function SubmitButton({
  onSubmit,
  isPending,
  isFormValid,
  showErrors,
  isCooldownActive,
  rateLimitReset,
  onRateLimitExpire,
}: SubmitButtonProps) {
  return (
    <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-30 flex flex-col items-end gap-2 rounded-2xl border border-border/60 bg-background/95 p-3 shadow-token-sm backdrop-blur-sm md:static md:z-auto md:rounded-none md:border-0 md:bg-transparent md:p-0 md:shadow-none md:backdrop-blur-none">
      <div className="flex gap-3">
        <Button variant="outline" asChild>
          <Link href="/sessions">Cancel</Link>
        </Button>
        <Button
          onClick={onSubmit}
          disabled={isPending || isCooldownActive}
          size="lg"
        >
          {isPending ? (
            <>
              <Spinner className="mr-2 h-4 w-4" />
              Creating...
            </>
          ) : (
            <>
              <Play className="mr-2 h-5 w-5" />
              Start Session
            </>
          )}
        </Button>
      </div>
      {showErrors && !isFormValid && !isPending && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-2 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/25 dark:text-amber-300">
          Please fill in all required fields before starting a session.
        </div>
      )}
      {isCooldownActive && rateLimitReset !== null && (
        <RateLimitCooldown resetTime={rateLimitReset} onExpire={onRateLimitExpire} />
      )}
    </div>
  )
}
