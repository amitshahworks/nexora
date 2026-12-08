import { Check, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuthStore } from "@/store/auth.store";
import { useCompleteFollowup } from "../hooks/useCompleteFollowup";
import { useDeleteFollowup } from "../hooks/useDeleteFollowup";
import { useUpdateFollowupStatus } from "../hooks/useUpdateFollowupStatus";
import type { FollowUp, FollowUpStatus } from "../types/followup.types";

interface Props {
  followups: FollowUp[];
}

export default function FollowupTable({ followups }: Props) {
  const user = useAuthStore((state) => state.user);
  const canMutate = user?.role === "ADMIN" || user?.role === "COUNSELOR";

  const completeMutation = useCompleteFollowup();
  const statusMutation = useUpdateFollowupStatus();
  const deleteMutation = useDeleteFollowup();

  const isOverdue = (dueDate: string, status: string) =>
    status === "PENDING" && new Date(dueDate) < new Date();

  const isBusy =
    completeMutation.isPending ||
    statusMutation.isPending ||
    deleteMutation.isPending;

  return (
    <Card className="p-6">
      <h3 className="mb-6 font-semibold">Follow-ups ({followups.length})</h3>

      <div className="space-y-4">
        {followups.length === 0 ? (
          <p className="text-muted-foreground">No follow-ups found.</p>
        ) : (
          followups.map((f) => (
            <div
              key={f.id}
              className="flex flex-col justify-between gap-4 rounded-lg border p-4 sm:flex-row sm:items-center"
            >
              <div className="min-w-0">
                <p className="font-medium">{f.title}</p>

                <p className="text-sm text-muted-foreground">
                  Lead:{" "}
                  <Link
                    to={`/leads/${f.lead.id}`}
                    className="font-medium text-primary hover:underline"
                  >
                    {f.lead.name}
                  </Link>
                </p>

                <p className="text-sm text-muted-foreground">
                  Created by: {f.user.name}
                </p>

                <p
                  className={`mt-2 text-xs ${
                    isOverdue(f.dueDate, f.status)
                      ? "text-red-500"
                      : "text-muted-foreground"
                  }`}
                >
                  Due: {new Date(f.dueDate).toLocaleString()}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <span
                  className={`rounded-full px-3 py-1 text-xs ${
                    f.status === "COMPLETED"
                      ? "bg-green-100 text-green-700"
                      : f.status === "MISSED"
                        ? "bg-red-100 text-red-700"
                        : isOverdue(f.dueDate, f.status)
                          ? "bg-red-100 text-red-700"
                          : "bg-yellow-100 text-yellow-700"
                  }`}
                >
                  {f.status}
                </span>

                {canMutate && (
                  <>
                    <Select
                      value={f.status}
                      disabled={isBusy}
                      onValueChange={(value) =>
                        statusMutation.mutate({
                          followupId: f.id,
                          status: value as FollowUpStatus,
                          leadId: f.lead.id,
                        })
                      }
                    >
                      <SelectTrigger className="h-8 w-32 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="PENDING">Pending</SelectItem>
                        <SelectItem value="COMPLETED">Completed</SelectItem>
                        <SelectItem value="MISSED">Missed</SelectItem>
                      </SelectContent>
                    </Select>

                    {f.status !== "COMPLETED" && (
                      <Button
                        size="icon"
                        variant="outline"
                        aria-label="Mark completed"
                        disabled={isBusy}
                        onClick={() =>
                          completeMutation.mutate({
                            followupId: f.id,
                            leadId: f.lead.id,
                          })
                        }
                      >
                        <Check size={16} />
                      </Button>
                    )}

                    <Button
                      size="icon"
                      variant="destructive"
                      aria-label="Delete follow-up"
                      disabled={isBusy}
                      onClick={() =>
                        deleteMutation.mutate({
                          followupId: f.id,
                          leadId: f.lead.id,
                        })
                      }
                    >
                      <Trash2 size={16} />
                    </Button>
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
