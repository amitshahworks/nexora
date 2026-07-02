import AddFollowupDialog from "@/features/followups/components/AddFollowupDialog";
import AddLeadNoteDialog from "../components/AddLeadNoteDialog";
import LeadStageSelect from "../components/LeadStageSelect";
import LeadAssignSelect from "../components/LeadAssignSelect";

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
import LeadStatusSelect from "../components/LeadStatusSelect";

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

          <div className="space-y-2">
            <strong>Status:</strong>

            <LeadStatusSelect
            leadId={lead.id}
            status={lead.status}
            />
          </div>

          <div className="space-y-2">
          <strong>Stage</strong>

          <LeadStageSelect
            leadId={lead.id}
            stage={lead.stage}
          />
        </div>

          <div>
            <strong>Notes:</strong>{" "}
            {lead.notes}
          </div>

          <div className="space-y-2">
          <strong>
            Assigned Counselor
          </strong>

          <LeadAssignSelect
            leadId={lead.id}
            assignedToId={
              lead.assignedTo?.id ??
              null
            }
          />
        </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold">
              Followups
            </h2>

            <AddFollowupDialog
              leadId={lead.id}
            />
          </div>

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
                  className="border rounded-lg p-4 mb-3"
                >
                  <p className="font-medium">
                    {f.title}
                  </p>

                  <p className="text-sm text-muted-foreground">
                    Due:
                    {" "}
                    {new Date(
                      f.dueDate
                    ).toLocaleDateString()}
                  </p>

                  <p className="text-xs mt-2">
                    Status:
                    {" "}
                    {f.status}
                  </p>
                </div>
              )
            )
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold">
              Notes
            </h2>

            <AddLeadNoteDialog
              leadId={lead.id}
            />
          </div>

          {lead.LeadNotes
            ?.length === 0 ? (
            <p>No notes.</p>
          ) : (
            lead.LeadNotes?.map(
              (note: LeadNote) => (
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