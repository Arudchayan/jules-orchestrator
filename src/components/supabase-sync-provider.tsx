/**
 * Supabase Sync Provider
 * 
 * Wraps the app and automatically syncs data with Supabase
 * when the user is authenticated.
 * 
 * Sync strategy:
 * - On login: fetch all user data from Supabase
 */

"use client"

import { useEffect, useRef, useCallback } from "react"
import { createSupabaseClient } from "@/lib/supabase/client"
import { useAppStore } from "@/lib/store"
import { createSupabaseClient } from "@/lib/supabase/client"
import { useAppStore } from "@/lib/store"
import type { Session, User } from "@supabase/supabase-js"

interface SupabaseSyncProviderProps {
  children: React.ReactNode
}

// Define types for Supabase data
interface DbWorkflow {
  id: string
  user_id: string
  name: string
  description: string | null
  steps: string
  layout_json: string | null
  created_at: string
  updated_at: string
}

interface DbTemplate {
  id: string
  user_id: string | null
  name: string
  prompt: string
  category: string | null
  is_public: boolean
}

interface DbSkill {
  id: string
  user_id: string
  name: string
  description: string | null
  code: string
  is_enabled: boolean
  created_at: string
  updated_at: string
}

interface DbRunbook {
  id: string
  user_id: string
  name: string
  description: string | null
  steps: string
  alert_ids: string
  schedule_ids: string
  created_at: string
  updated_at: string
}

export function SupabaseSyncProvider({ children }: SupabaseSyncProviderProps) {
  const supabase = createSupabaseClient()
  const isInitialized = useRef(false)

  // Sync user data function - defined first
  const syncUserData = useCallback(async (userId: string) => {
    const store = useAppStore.getState()
    
    try {
      // Fetch workflows
      const { data: workflows } = await supabase
        .from("workflows")
        .select("*")
        .eq("user_id", userId)
      
      if (workflows && workflows.length > 0) {
        const mapped = workflows.map((w: DbWorkflow) => ({
          id: w.id,
          name: w.name,
          description: w.description || undefined,
          steps: JSON.parse(w.steps || "[]"),
          layoutJson: w.layout_json || undefined,
          createdAt: w.created_at,
          updatedAt: w.updated_at,
        }))
        store.setWorkflows(mapped)
        console.log("[Sync] Fetched workflows:", mapped.length)
      }

      // Fetch templates
      const { data: templates } = await supabase
        .from("templates")
        .select("*")
        .eq("user_id", userId)
      
      if (templates && templates.length > 0) {
        const mapped = templates.map((t: DbTemplate) => ({
          id: t.id,
          name: t.name,
          prompt: t.prompt,
          category: t.category || undefined,
        }))
        // Merge with default templates
        const defaultTemplates = store.templates.filter(t => 
          ["tpl-unit-test", "tpl-security", "tpl-refactor", "tpl-docs", "tpl-velocity", "tpl-palette", "tpl-execution", "tpl-innovator"].includes(t.id)
        )
        store.setTemplates([...defaultTemplates, ...mapped])
        console.log("[Sync] Fetched templates:", mapped.length)
      }

      // Fetch skills
      const { data: skills } = await supabase
        .from("skills")
        .select("*")
        .eq("user_id", userId)
      
      if (skills && skills.length > 0) {
        const mapped = skills.map((s: DbSkill) => ({
          id: s.id,
          name: s.name,
          description: s.description || "",
          code: s.code,
          isEnabled: s.is_enabled,
          createdAt: s.created_at,
          updatedAt: s.updated_at,
        }))
        store.setSkills(mapped)
        console.log("[Sync] Fetched skills:", mapped.length)
      }

      // Fetch runbooks
      const { data: runbooks } = await supabase
        .from("runbooks")
        .select("*")
        .eq("user_id", userId)
      
      if (runbooks && runbooks.length > 0) {
        const mapped = runbooks.map((r: DbRunbook) => ({
          id: r.id,
          name: r.name,
          description: r.description || undefined,
          steps: JSON.parse(r.steps || "[]"),
          alertIds: JSON.parse(r.alert_ids || "[]"),
          scheduleIds: JSON.parse(r.schedule_ids || "[]"),
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        }))
        store.setRunbooks(mapped)
        console.log("[Sync] Fetched runbooks:", mapped.length)
      }

      console.log("[Sync] ✅ Full sync complete!")
      
    } catch (error) {
      console.error("[Sync] ❌ Error syncing:", error)
    }
  }, [supabase])

  // Initial sync on mount
  useEffect(() => {
    if (isInitialized.current) return
    isInitialized.current = true

    // Check for existing session
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      
      if (session?.user) {
        console.log("[SupabaseSyncProvider] Found existing session, syncing...")
        syncUserData(session.user.id)
      }
    }

    checkSession()

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (event === "SIGNED_IN" && session?.user) {
          console.log("[SupabaseSyncProvider] User signed in, syncing...")
          syncUserData(session.user.id)
        }
        if (event === "SIGNED_OUT") {
          console.log("[SupabaseSyncProvider] User signed out")
          // Clear user data on logout
          useAppStore.getState().setWorkflows([])
          useAppStore.getState().setTemplates(
            useAppStore.getState().templates.filter(t => 
              ["tpl-unit-test", "tpl-security", "tpl-refactor", "tpl-docs", "tpl-velocity", "tpl-palette", "tpl-execution", "tpl-innovator"].includes(t.id)
            )
          )
          useAppStore.getState().setSkills([])
          useAppStore.getState().setRunbooks([])
        }
      }
    )

    return () => {
      subscription.unsubscribe()
    }
  }, [supabase, syncUserData])

  return <>{children}</>
}
