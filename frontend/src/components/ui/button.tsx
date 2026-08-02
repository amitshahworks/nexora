import * as React from "react";

import {
  cva,
  type VariantProps,
} from "class-variance-authority";

import {
  Slot,
} from "radix-ui";

import {
  cn,
} from "@/lib/utils";

const buttonVariants = cva(
  [
    "group/button",
    "inline-flex shrink-0",
    "items-center justify-center",
    "whitespace-nowrap",
    "rounded-xl",
    "border border-transparent",
    "bg-clip-padding",
    "text-sm font-medium",
    "outline-none select-none",
    "transition-[background-color,border-color,color,box-shadow,transform]",
    "duration-200",
    "focus-visible:border-ring",
    "focus-visible:ring-3",
    "focus-visible:ring-ring/30",
    "active:not-aria-[haspopup]:translate-y-px",
    "disabled:pointer-events-none",
    "disabled:opacity-50",
    "aria-invalid:border-destructive",
    "aria-invalid:ring-3",
    "aria-invalid:ring-destructive/20",
    "dark:aria-invalid:border-destructive/50",
    "dark:aria-invalid:ring-destructive/40",
    "[&_svg]:pointer-events-none",
    "[&_svg]:shrink-0",
    "[&_svg:not([class*='size-'])]:size-4",
  ].join(" "),
  {
    variants: {
      variant: {
        default: [
          "bg-primary",
          "text-primary-foreground",
          "shadow-[0_1px_2px_rgb(15_23_42/0.08),0_8px_20px_color-mix(in_oklab,var(--primary)_18%,transparent)]",
          "hover:bg-primary/90",
          "hover:shadow-[0_2px_4px_rgb(15_23_42/0.08),0_12px_24px_color-mix(in_oklab,var(--primary)_22%,transparent)]",
        ].join(" "),

        outline: [
          "border-border/90",
          "bg-background/85",
          "text-foreground",
          "shadow-sm",
          "backdrop-blur-sm",
          "hover:border-primary/25",
          "hover:bg-accent",
          "hover:text-accent-foreground",
          "aria-expanded:bg-accent",
          "aria-expanded:text-accent-foreground",
          "dark:border-input",
          "dark:bg-input/20",
          "dark:hover:bg-input/40",
        ].join(" "),

        secondary: [
          "bg-secondary",
          "text-secondary-foreground",
          "shadow-sm",
          "hover:bg-[color-mix(in_oklab,var(--secondary),var(--foreground)_6%)]",
          "aria-expanded:bg-secondary",
          "aria-expanded:text-secondary-foreground",
        ].join(" "),

        ghost: [
          "text-foreground",
          "hover:bg-accent",
          "hover:text-accent-foreground",
          "aria-expanded:bg-accent",
          "aria-expanded:text-accent-foreground",
          "dark:hover:bg-muted/60",
        ].join(" "),

        destructive: [
          "bg-destructive",
          "text-white",
          "shadow-sm",
          "hover:bg-destructive/90",
          "focus-visible:border-destructive/50",
          "focus-visible:ring-destructive/25",
          "dark:text-white",
        ].join(" "),

        link: [
          "h-auto",
          "rounded-none",
          "px-0",
          "text-primary",
          "underline-offset-4",
          "hover:underline",
        ].join(" "),
      },

      size: {
        default: [
          "h-10",
          "gap-2",
          "px-4",
          "has-data-[icon=inline-end]:pr-3",
          "has-data-[icon=inline-start]:pl-3",
        ].join(" "),

        xs: [
          "h-7",
          "gap-1",
          "rounded-lg",
          "px-2.5",
          "text-xs",
          "in-data-[slot=button-group]:rounded-lg",
          "has-data-[icon=inline-end]:pr-2",
          "has-data-[icon=inline-start]:pl-2",
          "[&_svg:not([class*='size-'])]:size-3",
        ].join(" "),

        sm: [
          "h-8",
          "gap-1.5",
          "rounded-lg",
          "px-3",
          "text-[0.8rem]",
          "in-data-[slot=button-group]:rounded-lg",
          "has-data-[icon=inline-end]:pr-2.5",
          "has-data-[icon=inline-start]:pl-2.5",
          "[&_svg:not([class*='size-'])]:size-3.5",
        ].join(" "),

        lg: [
          "h-11",
          "gap-2",
          "px-5",
          "text-sm",
          "has-data-[icon=inline-end]:pr-4",
          "has-data-[icon=inline-start]:pl-4",
        ].join(" "),

        icon: "size-10 rounded-xl",

        "icon-xs":
          "size-7 rounded-lg in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-3",

        "icon-sm":
          "size-8 rounded-lg in-data-[slot=button-group]:rounded-lg",

        "icon-lg":
          "size-11 rounded-xl",
      },
    },

    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<
    typeof buttonVariants
  > & {
    asChild?: boolean;
  }) {
  const Comp =
    asChild
      ? Slot.Root
      : "button";

  return (
    <Comp
      data-slot="button"
      data-variant={
        variant
      }
      data-size={
        size
      }
      className={cn(
        buttonVariants({
          variant,
          size,
          className,
        })
      )}
      {...props}
    />
  );
}

export {
  Button,
  buttonVariants,
};