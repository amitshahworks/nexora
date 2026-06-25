import { Card } from "@/components/ui/card";

import type {  FollowUp, } from "../types/followup.types";

interface Props { followups: FollowUp[]; }

export default function FollowupTable({
  followups,
}: Props) {
  return (
    <Card className="p-6">
      <h3 className="font-semibold mb-6">
        Followups
      </h3>

      <div className="space-y-4">
        {followups.length === 0 ? (
          <p className="text-muted-foreground">
            No followups found.
          </p>
        ) : (
          followups.map((f) => (
            <div
              key={f.id}
              className="border rounded-lg p-4 flex justify-between"
            >
              <div>
                <p className="font-medium">
                  {f.title}
                </p>

                <p className="text-sm text-muted-foreground">
                  Lead:
                  {" "}
                  {f.lead.name}
                </p>

                <p className="text-sm text-muted-foreground">
                  Assigned:
                  {" "}
                  {f.user.name}
                </p>
              </div>

              <div className="text-right">
                <p className="font-medium">
                  {f.status}
                </p>

                <p className="text-xs text-muted-foreground">
                  {new Date(
                    f.dueDate
                  ).toLocaleDateString()}
                </p>
              </div>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}