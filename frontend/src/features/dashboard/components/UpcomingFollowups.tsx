import { Link } from "react-router-dom";
import { Card } from "@/components/ui/card";
import type { DashboardFollowUp } from "../types/dashboard.types";

interface Props {
  followups: DashboardFollowUp[];
}

export default function UpcomingFollowups({ followups }: Props) {
  return (
    <Card className="p-6">
      <h3 className="mb-4 font-semibold">Today&apos;s Follow-ups</h3>

      {followups.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No follow-ups scheduled for today.
        </p>
      ) : (
        <div className="space-y-3">
          {followups.map((item) => (
            <Link
              key={item.id}
              to={`/leads/${item.lead.id}`}
              className="block rounded-lg bg-muted/60 p-3 transition-colors hover:bg-muted"
            >
              <p className="font-medium">{item.title}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {item.lead.name}
                {item.lead.phone ? ` · ${item.lead.phone}` : ""}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Due {new Date(item.dueDate).toLocaleString()}
              </p>
            </Link>
          ))}
        </div>
      )}
    </Card>
  );
}
