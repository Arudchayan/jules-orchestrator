import * as React from "react";

import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";

function getFieldIds(baseId: string) {
  return {
    inputId: baseId,
    descriptionId: `${baseId}-desc`,
    errorId: `${baseId}-err`,
    counterId: `${baseId}-count`,
  };
}

export function Field({
  id,
  label,
  required,
  description,
  error,
  counter,
  className,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  description?: string;
  error?: string;
  counter?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  const ids = getFieldIds(id);

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={ids.inputId} className="text-sm font-medium">
          {label}{" "}
          {required ? (
            <span className="text-destructive" aria-hidden="true">
              *
            </span>
          ) : null}
        </Label>
        {counter ? (
          <div id={ids.counterId} className="text-xs text-muted-foreground">
            {counter}
          </div>
        ) : null}
      </div>

      {description ? (
        <p id={ids.descriptionId} className="text-xs text-muted-foreground">
          {description}
        </p>
      ) : null}

      {children}

      {error ? (
        <p id={ids.errorId} className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

