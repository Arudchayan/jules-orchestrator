import type { CSSProperties } from "react";

export const WORKFLOW_START_NODE_STYLE: CSSProperties = {
    background: "linear-gradient(135deg, hsl(var(--primary)) 0%, hsl(var(--chart-2)) 100%)",
    color: "hsl(var(--primary-foreground))",
    border: "none",
    borderRadius: "16px",
    boxShadow: "0 8px 24px -8px hsl(0 0% 0% / 0.35), 0 2px 6px -2px hsl(0 0% 0% / 0.25)",
    fontWeight: 700,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    fontSize: "12px",
};

export const WORKFLOW_STEP_NODE_STYLE: CSSProperties = {
    background: "hsl(var(--card))",
    color: "hsl(var(--card-foreground))",
    border: "1px solid hsl(var(--border))",
    padding: "12px 14px",
    borderRadius: "14px",
    minWidth: "164px",
    textAlign: "center",
    boxShadow: "0 2px 8px -2px hsl(0 0% 0% / 0.14), 0 1px 2px 0 hsl(0 0% 0% / 0.08)",
    fontWeight: 500,
    fontSize: "13px",
};
