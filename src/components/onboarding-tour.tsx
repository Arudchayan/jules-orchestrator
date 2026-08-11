"use client"

import { useEffect, useMemo, useState } from "react"
import { ArrowRight, Sparkles, X } from "lucide-react"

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

const TOOLTIP_WIDTH = 340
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
  const [reduceMotion, setReduceMotion] = useState(false)

  const currentStep = steps[currentIndex]
  const isLastStep = currentIndex === steps.length - 1

  useEffect(() => {
    if (typeof window === "undefined") return
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)")
    const apply = () => setReduceMotion(mq.matches)
    apply()
    mq.addEventListener("change", apply)
    return () => mq.removeEventListener("change", apply)
  }, [])

  useEffect(() => {
    if (typeof window !== "undefined" && window.navigator.webdriver) {
      return
    }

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
      element.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" })
      setTargetRect(element.getBoundingClientRect())
    }

    updateRect()
    window.addEventListener("resize", updateRect)
    window.addEventListener("scroll", updateRect, { passive: true })
    return () => {
      window.removeEventListener("resize", updateRect)
      window.removeEventListener("scroll", updateRect)
    }
  }, [currentStep, isOpen, reduceMotion])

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
    <div className="fixed inset-0 z-50 pointer-events-none">
      {targetRect ? (
        <div
          className={`absolute rounded-2xl border border-primary/40 bg-primary/5 shadow-[0_0_0_9999px_hsl(var(--background)/0.22)] ring-1 ring-primary/50 ${reduceMotion ? "" : "transition-all duration-300"}`}
          style={{
            top: targetRect.top - 6,
            left: targetRect.left - 6,
            width: targetRect.width + 12,
            height: targetRect.height + 12,
          }}
        />
      ) : null}

      <Card
        className="pointer-events-auto absolute w-[340px] max-w-[calc(100vw-2rem)] rounded-3xl border border-border/80 bg-card/95 shadow-2xl shadow-black/15"
        style={{ top: tooltipPosition.top, left: tooltipPosition.left }}
      >
        <CardHeader className="space-y-3 pb-3">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2">
              <span className="ui-label-caps inline-flex items-center gap-1 rounded-full border border-border/70 bg-muted/55 px-2.5 py-1 tracking-[0.18em] text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5" />
                Quick tour
              </span>
              <CardTitle className="text-base leading-6">{currentStep.title}</CardTitle>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0 rounded-full"
              onClick={handleClose}
            >
              <X className="h-4 w-4" />
              <span className="sr-only">Close onboarding tour</span>
            </Button>
          </div>
          <p className="text-sm leading-6 text-muted-foreground">{currentStep.description}</p>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
            <span>
              Step {currentIndex + 1} of {steps.length}
            </span>
            <div className="flex items-center gap-1.5">
              {steps.map((step, index) => (
                <span
                  key={step.id}
                  className={index === currentIndex ? "h-1.5 w-5 rounded-full bg-primary" : "h-1.5 w-1.5 rounded-full bg-border"}
                />
              ))}
            </div>
          </div>
        </CardContent>
        <CardFooter className="flex items-center justify-between gap-2 border-t border-border/70 pt-4">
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
              className="gap-1.5"
              onClick={() => {
                if (isLastStep) {
                  handleClose()
                } else {
                  setCurrentIndex((index) => Math.min(index + 1, steps.length - 1))
                }
              }}
            >
              {isLastStep ? "Done" : "Next"}
              {!isLastStep && <ArrowRight className="h-3.5 w-3.5" />}
            </Button>
          </div>
        </CardFooter>
      </Card>
    </div>
  )
}
