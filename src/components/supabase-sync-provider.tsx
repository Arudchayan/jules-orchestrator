/**
 * Supabase Sync Provider
 * 
 * Wraps the app and automatically syncs data with Supabase
 * when the user is authenticated.
 * 
 * Sync strategy:
 * - On login: fetch all user data from Supabase
 * - Manual sync via window.__syncToSupabase() 
 */

"use client"

import { useEffect, useRef } from "react"
import { createSupabaseClient } from "@/lib/supabase/client"
import { useAppStore } from "@/lib/store"

interface SupabaseSyncProviderProps {
  children: React.ReactNode
}

export function SupabaseSyncProvider({ children }: SupabaseSyncProviderProps) {
  const supabase = createSupabaseClient()
  const isInitialized = useRef(false)

  // Initial sync on mount
  useEffect(() => {
    if (isInitialized.current) return
    isInitialized.current = true

    // Check for existing session
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      
      if (session?.user) {
        console.log("[SupabaseSyncProvider] Found existing session, syncing...")
        await syncUserData(session.user.id)
      }
    }

    checkSession()

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (event === "SIGNED_IN" && session?.user) {
          console.log("[SupabaseSyncProvider] User signed in, syncing...")
          await syncUserData(session.user.id)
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
  }, [])

  // Sync user data function
  const syncUserData = async (userId: string) => {
    const store = useAppStore.getState()
    
    try {
      // Fetch workflows
      const { data: workflows } = await supabase
        .from("workflows")
        .select("*")
        .eq("user_id", userId)
      
      if (workflows && workflows.length > 0) {
        const mapped = workflows.map((w: any) => ({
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
        const mapped = templates.map((t: any) => ({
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
        const mapped = skills.map((s: any) => ({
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
        const mapped = runbooks.map((r: any) => ({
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
  }

  return <>{children}</>
}
