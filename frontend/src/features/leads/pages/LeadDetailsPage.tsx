import {
  useParams,
} from "react-router-dom";

import {
  Card,
  CardContent,
} from "@/components/ui/card";

import {
  useLead,
} from "../hooks/useLead";

import type {
  FollowUp,
  LeadNote,
  LeadActivity,
} from "../types/lead.types";

export default function LeadDetailsPage() {
  const { id } =
    useParams();

  const {
    data: lead,
    isLoading,
  } = useLead(id!);

  if (isLoading) {
    return (
      <div className="p-6">
        Loading...
      </div>
    );
  }

  if (!lead) {
    return (
      <div className="p-6">
        Lead not found
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">
          {lead.name}
        </h1>

        <p className="text-muted-foreground">
          Lead Details
        </p>
      </div>

      <Card>
        <CardContent className="p-6 space-y-4">
          <div>
            <strong>Email:</strong>{" "}
            {lead.email}
          </div>

          <div>
            <strong>Phone:</strong>{" "}
            {lead.phone}
          </div>

          <div>
            <strong>Source:</strong>{" "}
            {lead.source}
          </div>

          <div>
            <strong>Status:</strong>{" "}
            {lead.status}
          </div>

          <div>
            <strong>Stage:</strong>{" "}
            {lead.stage}
          </div>

          <div>
            <strong>Notes:</strong>{" "}
            {lead.notes}
          </div>

          <div>
            <strong>
              Assigned To:
            </strong>{" "}
            {lead.assignedTo
              ?.name ??
              "Unassigned"}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6">
          <h2 className="font-bold mb-4">
            Followups
          </h2>

          {lead.followUps
            ?.length === 0 ? (
            <p>
              No followups.
            </p>
          ) : (
            lead.followUps?.map(
              (
                f: FollowUp
              ) => (
                <div
                  key={f.id}
                  className="border-b py-3"
                >
                  <p className="font-medium">
                    {f.title}
                  </p>

                  <p className="text-sm text-muted-foreground">
                    {new Date(
                      f.dueDate
                    ).toLocaleDateString()}
                  </p>
                </div>
              )
            )
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6">
          <h2 className="font-bold mb-4">
            Notes
          </h2>

          {lead.LeadNotes
            ?.length === 0 ? (
            <p>
              No notes.
            </p>
          ) : (
            lead.LeadNotes?.map(
              (
                note: LeadNote
              ) => (
                <div
                  key={note.id}
                  className="border-b py-3"
                >
                  <p>
                    {note.note}
                  </p>

                  <p className="text-xs text-muted-foreground">
                    {
                      note.user
                        ?.name
                    }
                  </p>
                </div>
              )
            )
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6">
          <h2 className="font-bold mb-4">
            Activities
          </h2>

          {lead.activities
            ?.length === 0 ? (
            <p>
              No activities.
            </p>
          ) : (
            lead.activities?.map(
              (
                activity: LeadActivity
              ) => (
                <div
                  key={
                    activity.id
                  }
                  className="border-b py-3"
                >
                  <p>
                    {
                      activity.message
                    }
                  </p>

                  <p className="text-xs text-muted-foreground">
                    {new Date(
                      activity.createdAt
                    ).toLocaleString()}
                  </p>
                </div>
              )
            )
          )}
        </CardContent>
      </Card>
    </div>
  );
}