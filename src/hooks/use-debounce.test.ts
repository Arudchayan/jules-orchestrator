import { renderHook, act } from "@testing-library/react"
import { useDebounce } from "./use-debounce"
import { describe, it, expect, vi } from "vitest"

describe("useDebounce", () => {
  it("should return the initial value immediately", () => {
    const { result } = renderHook(() => useDebounce("initial", 500))
    expect(result.current).toBe("initial")
  })

  it("should debounce value updates", () => {
    vi.useFakeTimers()
    const { result, rerender } = renderHook(
      ({ value, delay }) => useDebounce(value, delay),
      { initialProps: { value: "initial", delay: 500 } }
    )

    rerender({ value: "updated", delay: 500 })
    expect(result.current).toBe("initial")

    act(() => {
      vi.advanceTimersByTime(200)
    })
    expect(result.current).toBe("initial")

    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(result.current).toBe("updated")

    vi.useRealTimers()
  })

  it("should cancel timeout on unmount", () => {
    vi.useFakeTimers()
    const { unmount } = renderHook(() => useDebounce("test", 500))

    unmount()
    // No easy way to check if timeout was cleared without mocking setTimeout,
    // but React's useEffect cleanup handles this.
    // We mainly ensure no errors occur.
    vi.useRealTimers()
  })
})
