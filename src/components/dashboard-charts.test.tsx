
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { SessionsOverTimeChart } from "./dashboard-charts";
import type { Session } from "@/lib/jules-api";

// Mock ResizeObserver
class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
global.ResizeObserver = ResizeObserver;

// Mock Recharts
vi.mock("recharts", async (importOriginal) => {
    const actual: any = await importOriginal();
    return {
        ...actual,
        ResponsiveContainer: ({ children }: any) => <div data-testid="responsive-container">{children}</div>,
        AreaChart: ({ data, children }: any) => (
            <div data-testid="area-chart">
                <script type="application/json" data-testid="chart-data">
                    {JSON.stringify(data)}
                </script>
                {children}
            </div>
        ),
        Area: () => null,
        XAxis: () => null,
        YAxis: () => null,
        Tooltip: () => null,
    };
});

// Fixed date: Monday Oct 16 2023 12:00:00 GMT
// This means the last 7 days are:
// Tue Oct 10, Wed Oct 11, Thu Oct 12, Fri Oct 13, Sat Oct 14, Sun Oct 15, Mon Oct 16
const FIXED_DATE = new Date("2023-10-16T12:00:00Z");

describe("SessionsOverTimeChart", () => {
    beforeEach(() => {
        vi.setSystemTime(FIXED_DATE);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("renders empty state when no data", () => {
        render(<SessionsOverTimeChart sessions={[]} />);
        expect(screen.getByText("No session data for the last 7 days")).toBeDefined();
    });

    it("renders chart and processes data correctly", () => {
        const sessions: Session[] = [
            {
                name: "sessions/1",
                createTime: "2023-10-16T10:00:00Z", // Mon Oct 16 (Today)
                state: "COMPLETED",
                url: "",
                updateTime: "",
                prompt: "",
            },
            {
                name: "sessions/2",
                createTime: "2023-10-16T11:00:00Z", // Mon Oct 16 (Today)
                state: "FAILED",
                url: "",
                updateTime: "",
                prompt: "",
            },
            {
                name: "sessions/3",
                createTime: "2023-10-15T10:00:00Z", // Sun Oct 15 (Yesterday)
                state: "COMPLETED",
                url: "",
                updateTime: "",
                prompt: "",
            },
            {
                name: "sessions/4",
                createTime: "2023-10-01T10:00:00Z", // Old date (should be ignored)
                state: "COMPLETED",
                url: "",
                updateTime: "",
                prompt: "",
            }
        ];

        render(<SessionsOverTimeChart sessions={sessions} />);

        expect(screen.getByText("Sessions This Week")).toBeDefined();

        // Get the data passed to the chart
        const scriptTag = screen.getByTestId("chart-data");
        const chartData = JSON.parse(scriptTag.textContent || "[]");

        expect(chartData).toHaveLength(7);

        // Check last element (Today, Mon Oct 16)
        const todayData = chartData[6];
        expect(todayData.date).toBe("Mon");
        expect(todayData.sessions).toBe(2);
        expect(todayData.completed).toBe(1);
        expect(todayData.failed).toBe(1);

        // Check second to last element (Yesterday, Sun Oct 15)
        const yesterdayData = chartData[5];
        expect(yesterdayData.date).toBe("Sun");
        expect(yesterdayData.sessions).toBe(1);
        expect(yesterdayData.completed).toBe(1);

        // Check other days are 0
        const oldData = chartData[0]; // Tue Oct 10
        expect(oldData.sessions).toBe(0);
    });
});
