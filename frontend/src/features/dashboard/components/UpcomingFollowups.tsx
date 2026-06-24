import { Card } from "@/components/ui/card";

interface Followup {
  _id?: string;
  title?: string;
  leadName?: string;
  scheduledAt?: string;
}

interface Props {
  followups: Followup[];
}

export default function UpcomingFollowups({
  followups,
}: Props) {
  return (
    <Card className="p-6">
      <h3 className="font-semibold mb-4">
        Upcoming Followups
      </h3>

      {followups.length === 0 ? (
        <p className="text-muted-foreground">
          No upcoming followups
        </p>
      ) : (
        <div className="space-y-3">
          {followups.map((item) => (
            <div
              key={item._id}
              className="p-3 rounded-lg bg-muted"
            >
              <p>
                {item.title ||
                  item.leadName}
              </p>

              {item.scheduledAt && (
                <p className="text-xs text-muted-foreground mt-1">
                  {
                    item.scheduledAt
                  }
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}