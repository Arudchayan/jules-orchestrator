import type { CSSProperties } from "react";

export const WORKFLOW_START_NODE_STYLE: CSSProperties = {
    background: "hsl(var(--primary))",
    color: "hsl(var(--primary-foreground))",
    border: "none",
    borderRadius: "20px",
};

export const WORKFLOW_STEP_NODE_STYLE: CSSProperties = {
    background: "hsl(var(--card))",
    color: "hsl(var(--card-foreground))",
    border: "1px solid hsl(var(--border))",
    padding: "10px",
    borderRadius: "5px",
    minWidth: "150px",
    textAlign: "center",
};
