"use client"

import { useEffect, useMemo, useState } from "react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"

export type OnboardingStep = {
  id: string
  title: string
  description: string
  targetSelector?: string
}

type OnboardingTourProps = {
  steps: OnboardingStep[]
  storageKey: string
}

type TooltipPosition = {
  top: number
  left: number
}

const TOOLTIP_WIDTH = 320
const TOOLTIP_PADDING = 16

const getStorageValue = (key: string) => {
  if (typeof window === "undefined") return null
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

const setStorageValue = (key: string, value: string) => {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // ignore storage failures
  }
}

export function OnboardingTour({ steps, storageKey }: OnboardingTourProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null)

  const currentStep = steps[currentIndex]
  const isLastStep = currentIndex === steps.length - 1

  useEffect(() => {
    const hasCompleted = getStorageValue(storageKey) === "completed"
    if (!hasCompleted && steps.length > 0) {
      // Use setTimeout to avoid synchronous state updates during render
      const timer = setTimeout(() => setIsOpen(true), 0)
      return () => clearTimeout(timer)
    }
  }, [storageKey, steps.length])

  useEffect(() => {
    if (!isOpen) return

    const updateRect = () => {
      if (!currentStep?.targetSelector) {
        setTargetRect(null)
        return
      }
      const element = document.querySelector(currentStep.targetSelector)
      if (!element) {
        setTargetRect(null)
        return
      }
      element.scrollIntoView({ behavior: "smooth", block: "center" })
      setTargetRect(element.getBoundingClientRect())
    }

    updateRect()
    window.addEventListener("resize", updateRect)
    window.addEventListener("scroll", updateRect, { passive: true })
    return () => {
      window.removeEventListener("resize", updateRect)
      window.removeEventListener("scroll", updateRect)
    }
  }, [currentStep, isOpen])

  useEffect(() => {
    if (!isOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [isOpen])

  const tooltipPosition = useMemo<TooltipPosition>(() => {
    if (typeof window === "undefined") {
      return { top: 0, left: 0 }
    }
    if (!targetRect) {
      return {
        top: window.innerHeight / 2 - 120,
        left: window.innerWidth / 2 - TOOLTIP_WIDTH / 2,
      }
    }

    const topCandidate = targetRect.bottom + TOOLTIP_PADDING
    const fitsBelow = topCandidate + 220 < window.innerHeight
    const top = fitsBelow
      ? topCandidate
      : Math.max(targetRect.top - 220 - TOOLTIP_PADDING, TOOLTIP_PADDING)

    const left = Math.min(
      Math.max(targetRect.left, TOOLTIP_PADDING),
      window.innerWidth - TOOLTIP_WIDTH - TOOLTIP_PADDING
    )

    return { top, left }
  }, [targetRect])

  const handleClose = () => {
    setStorageValue(storageKey, "completed")
    setIsOpen(false)
  }

  if (!isOpen || steps.length === 0) return null

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" />
      {targetRect ? (
        <div
          className="absolute rounded-lg ring-2 ring-primary shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]"
          style={{
            top: targetRect.top - 6,
            left: targetRect.left - 6,
            width: targetRect.width + 12,
            height: targetRect.height + 12,
          }}
        />
      ) : (
        <div className="absolute inset-0 bg-black/40" />
      )}

      <Card
        className="absolute w-[320px] shadow-xl"
        style={{ top: tooltipPosition.top, left: tooltipPosition.left }}
      >
        <CardHeader className="space-y-1">
          <CardTitle className="text-base">{currentStep.title}</CardTitle>
          <p className="text-sm text-muted-foreground">{currentStep.description}</p>
        </CardHeader>
        <CardContent>
          <div className="text-xs text-muted-foreground">
            Step {currentIndex + 1} of {steps.length}
          </div>
        </CardContent>
        <CardFooter className="flex items-center justify-between gap-2">
          <Button variant="ghost" size="sm" onClick={handleClose}>
            Skip tour
          </Button>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentIndex((index) => Math.max(index - 1, 0))}
              disabled={currentIndex === 0}
            >
              Back
            </Button>
            <Button
              size="sm"
              onClick={() => {
                if (isLastStep) {
                  handleClose()
                } else {
                  setCurrentIndex((index) => Math.min(index + 1, steps.length - 1))
                }
              }}
            >
              {isLastStep ? "Done" : "Next"}
            </Button>
          </div>
        </CardFooter>
      </Card>
    </div>
  )
}
