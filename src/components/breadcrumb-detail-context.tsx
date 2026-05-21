"use client"

import * as React from "react"

type BreadcrumbDetailContextValue = {
  sessionDetailTitle: string | null
  setSessionDetailTitle: (value: string | null) => void
}

const BreadcrumbDetailContext = React.createContext<BreadcrumbDetailContextValue | null>(null)

export function BreadcrumbDetailProvider({ children }: { children: React.ReactNode }) {
  const [sessionDetailTitle, setSessionDetailTitle] = React.useState<string | null>(null)
  const value = React.useMemo(
    () => ({ sessionDetailTitle, setSessionDetailTitle }),
    [sessionDetailTitle],
  )
  return (
    <BreadcrumbDetailContext.Provider value={value}>
      {children}
    </BreadcrumbDetailContext.Provider>
  )
}

export function useBreadcrumbSessionDetailTitle() {
  const ctx = React.useContext(BreadcrumbDetailContext)
  if (!ctx) {
    return {
      sessionDetailTitle: null as string | null,
      setSessionDetailTitle: (_value: string | null) => {},
    }
  }
  return ctx
}
