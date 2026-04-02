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
    <div className="flex flex-col items-end gap-2">
      <div className="flex gap-3">
        <Button variant="outline" asChild>
          <Link href="/sessions">Cancel</Link>
        </Button>
        <Button
          onClick={onSubmit}
          disabled={isPending || (showErrors && !isFormValid) || isCooldownActive}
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
      {isCooldownActive && rateLimitReset !== null && (
        <RateLimitCooldown resetTime={rateLimitReset} onExpire={onRateLimitExpire} />
      )}
    </div>
  )
}
