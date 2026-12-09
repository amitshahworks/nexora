import { Lock, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/store/auth.store";

interface Props {
  title: string;
  description: string;
  compact?: boolean;
}

export default function SubscriptionUpgradeBanner({
  title,
  description,
  compact = false,
}: Props) {
  const role = useAuthStore((state) => state.user?.role);
  const isAdmin = role === "ADMIN";

  return (
    <div
      className={
        compact
          ? "flex flex-col gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm sm:flex-row sm:items-center sm:justify-between"
          : "flex flex-col gap-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 sm:flex-row sm:items-center sm:justify-between"
      }
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400">
          <Lock size={18} />
        </div>
        <div>
          <p className="font-semibold text-foreground">{title}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
        </div>
      </div>

      {isAdmin ? (
        <Button asChild size="sm" className="shrink-0 gap-1.5">
          <Link to="/billing">
            <Sparkles size={15} />
            Upgrade Plan
          </Link>
        </Button>
      ) : (
        <Button asChild size="sm" variant="outline" className="shrink-0">
          <Link to="/pricing">View Plans</Link>
        </Button>
      )}
    </div>
  );
}
