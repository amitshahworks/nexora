import { useState } from "react";
import PageHeader from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import FollowupTable from "../components/FollowupTable";
import {
  useFollowups,
  type FollowupFilterTab,
} from "../hooks/useFollowups";

const TABS: Array<{ value: FollowupFilterTab; label: string }> = [
  { value: "ALL", label: "All" },
  { value: "TODAY", label: "Today" },
  { value: "UPCOMING", label: "Upcoming" },
  { value: "OVERDUE", label: "Overdue" },
];

export default function FollowupsPage() {
  const [tab, setTab] = useState<FollowupFilterTab>("ALL");
  const { data = [], isLoading, isError } = useFollowups(tab);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Follow-ups"
        description="Track scheduled, upcoming, and overdue lead follow-ups."
      />

      <div className="flex flex-wrap gap-2">
        {TABS.map((item) => (
          <Button
            key={item.value}
            type="button"
            size="sm"
            variant={tab === item.value ? "default" : "outline"}
            onClick={() => setTab(item.value)}
          >
            {item.label}
          </Button>
        ))}
      </div>

      {isLoading ? (
        <div className="py-8 text-sm text-muted-foreground">
          Loading follow-ups...
        </div>
      ) : isError ? (
        <div className="py-8 text-sm text-destructive">
          Failed to load follow-ups.
        </div>
      ) : (
        <FollowupTable followups={data} />
      )}
    </div>
  );
}
