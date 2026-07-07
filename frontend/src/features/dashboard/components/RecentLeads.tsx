import { Card } from "@/components/ui/card";

interface RecentActivity {
  id: string;
  message: string;
  createdAt: string;

  lead: {
    id: string;
    name: string;
  };

  user?: {
    id: string;
    name: string;
  } | null;
}

interface Props {
  leads: RecentActivity[];
}

export default function RecentLeads({
  leads,
}: Props) {
  return (
    <Card className="p-6">
      <h3 className="font-semibold mb-4">
        Recent Activities
      </h3>

      {leads.length === 0 ? (
        <p className="text-muted-foreground">
          No recent activities
        </p>
      ) : (
        <div className="space-y-4">
          {leads.map((activity) => (
            <div
              key={activity.id}
              className="flex justify-between border-b pb-3"
            >
              <div>
                <p className="font-medium">
                  {activity.lead.name}
                </p>

                <p className="text-sm text-muted-foreground">
                  {activity.message}
                </p>
              </div>

              <span className="text-xs text-muted-foreground">
                {new Date(
                  activity.createdAt
                ).toLocaleDateString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}