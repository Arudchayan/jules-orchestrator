import { render, screen } from "@testing-library/react"
import type React from "react"
import { describe, expect, it, vi } from "vitest"

import { SidebarProvider } from "@/components/ui/sidebar"

import { AppSidebar } from "./app-sidebar"

vi.mock("next/navigation", () => ({
  usePathname: () => "/analytics",
}))

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))

vi.mock("@/lib/supabase/auth-hooks", () => ({
  useSignOut: () => ({
    signOut: vi.fn(),
    isLoading: false,
  }),
  useUser: () => ({
    user: {
      email: "operator@example.com",
      name: "Operator",
      image: "",
    },
  }),
}))

describe("AppSidebar", () => {
  it("keeps analytics visible under the Dashboard section", () => {
    render(
      <SidebarProvider>
        <AppSidebar />
      </SidebarProvider>,
    )

    expect(screen.getAllByText("Dashboard").length).toBeGreaterThan(0)
    expect(screen.getByRole("link", { name: "Analytics" })).toHaveAttribute("href", "/analytics")
  })
})
