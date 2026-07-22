import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

import {
  Check,
  Trash2,
} from "lucide-react";

import {
  useCompleteFollowup,
} from "../hooks/useCompleteFollowup";

import {
  useDeleteFollowup,
} from "../hooks/useDeleteFollowup";

import type {
  FollowUp,
} from "../types/followup.types";

interface Props {
  followups: FollowUp[];
}

export default function FollowupTable({
  followups,
}: Props) {
  const completeMutation =
    useCompleteFollowup();

  const deleteMutation =
    useDeleteFollowup();

  const isOverdue = (
    dueDate: string,
    status: string
  ) => {
    return (
      status === "PENDING" &&
      new Date(dueDate) < new Date()
    );
  };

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
              className="border rounded-lg p-4 flex justify-between items-center"
            >
              <div>
                <p className="font-medium">
                  {f.title}
                </p>

                <p className="text-sm text-muted-foreground">
                  Lead: {f.lead.name}
                </p>

                <p className="text-sm text-muted-foreground">
                  Assigned: {f.user.name}
                </p>

                <p
                  className={`text-xs mt-2 ${
                    isOverdue(
                      f.dueDate,
                      f.status
                    )
                      ? "text-red-500"
                      : "text-muted-foreground"
                  }`}
                >
                  Due:
                  {" "}
                  {new Date(
                    f.dueDate
                  ).toLocaleDateString()}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <span
                  className={`text-xs px-3 py-1 rounded-full ${
                    f.status ===
                    "COMPLETED"
                      ? "bg-green-100 text-green-700"
                      : f.status ===
                        "MISSED"
                      ? "bg-red-100 text-red-700"
                      : isOverdue(
                          f.dueDate,
                          f.status
                        )
                      ? "bg-red-100 text-red-700"
                      : "bg-yellow-100 text-yellow-700"
                  }`}
                >
                  {f.status}
                </span>

                {f.status !== "COMPLETED" && (
                <Button
                  size="icon"
                  variant="outline"
                  disabled={
                    completeMutation.isPending ||
                    deleteMutation.isPending
                  }
                  onClick={() =>
                    completeMutation.mutate({
                      followupId: f.id,
                      leadId: f.lead.id,
                    })
                  }
                >
                  <Check
                    size={16}
                  />
                </Button>
              )}

              <Button
                size="icon"
                variant="destructive"
                disabled={
                  completeMutation.isPending ||
                  deleteMutation.isPending
                }
                onClick={() =>
                  deleteMutation.mutate({
                    followupId: f.id,
                    leadId: f.lead.id,
                  })
                }
              >
                <Trash2
                  size={16}
                />
              </Button>
              </div>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}