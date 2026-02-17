import * as React from "react";

import { cn } from "@/lib/utils";

function _PageContainer({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("mx-auto w-full max-w-[1200px]", className)}
      {...props}
    />
  );
}

