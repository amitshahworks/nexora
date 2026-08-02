import * as React from "react";

import { cn } from "@/lib/utils";

function Input({
  className,
  type,
  ...props
}: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        [
          "flex",
          "h-10",
          "w-full",
          "min-w-0",
          "rounded-xl",
          "border",
          "border-input/90",
          "bg-background/80",
          "px-4",
          "text-sm",
          "text-foreground",
          "shadow-sm",
          "backdrop-blur-sm",
          "transition-[border-color,box-shadow,background-color]",
          "duration-200",

          "placeholder:text-muted-foreground",

          "focus-visible:border-primary/40",
          "focus-visible:ring-4",
          "focus-visible:ring-primary/10",
          "focus-visible:outline-none",

          "disabled:pointer-events-none",
          "disabled:cursor-not-allowed",
          "disabled:bg-muted/40",
          "disabled:text-muted-foreground",
          "disabled:opacity-70",

          "aria-invalid:border-destructive",
          "aria-invalid:ring-4",
          "aria-invalid:ring-destructive/10",

          "file:border-0",
          "file:bg-transparent",
          "file:text-sm",
          "file:font-medium",
          "file:text-foreground",

          "dark:bg-input/20",
          "dark:hover:bg-input/30",
        ].join(" "),
        className
      )}
      {...props}
    />
  );
}

export { Input };