/**
 * Shared dashboard hero used by platform and organization dashboards.
 *
 * The component presents role-specific context, a greeting, supporting
 * description, and an optional primary action without containing dashboard
 * business logic.
 */

import type {
  LucideIcon,
} from "lucide-react";

import {
  CalendarDays,
} from "lucide-react";

import {
  Button,
} from "@/components/ui/button";

interface Props {
  eyebrow: string;
  title: string;
  description: string;
  actionLabel?: string;
  actionIcon?: LucideIcon;
  onAction?: () => void;
}

function getGreeting() {
  const hour =
    new Date().getHours();

  if (hour < 12) {
    return "Good morning";
  }

  if (hour < 17) {
    return "Good afternoon";
  }

  return "Good evening";
}

export default function DashboardHero({
  eyebrow,
  title,
  description,
  actionLabel,
  actionIcon: ActionIcon,
  onAction,
}: Props) {
  const today =
    new Date().toLocaleDateString(
      "en-IN",
      {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }
    );

  return (
    <section className="relative overflow-hidden rounded-3xl border border-border/70 bg-card/95 px-5 py-6 shadow-sm backdrop-blur-sm sm:px-6 lg:px-8 lg:py-8">
      <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-primary/10 blur-3xl" />

      <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-cyan-500/5 blur-3xl" />

      <div className="relative flex flex-col gap-6 xl:flex-row xl:items-center xl:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-primary">
            {eyebrow}
          </p>

          <p className="mt-3 text-sm font-medium text-muted-foreground">
            {getGreeting()} 👋
          </p>

          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl lg:text-4xl">
            {title}
          </h1>

          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
            {description}
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch xl:items-center">
          <div className="flex items-center gap-3 rounded-2xl border border-border/70 bg-background/70 px-4 py-3 shadow-sm backdrop-blur-sm">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <CalendarDays
                size={19}
              />
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Today
              </p>

              <p className="mt-0.5 text-sm font-semibold">
                {today}
              </p>
            </div>
          </div>

          {actionLabel &&
            onAction && (
              <Button
                type="button"
                size="lg"
                className="w-full sm:w-auto"
                onClick={onAction}
              >
                {ActionIcon && (
                  <ActionIcon
                    size={17}
                  />
                )}

                {actionLabel}
              </Button>
            )}
        </div>
      </div>
    </section>
  );
}