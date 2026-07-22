/**
 * Displays the complete CRM workspace for a single lead.
 *
 * The page coordinates lead overview, lifecycle controls, follow-ups, notes,
 * and activity history while keeping each major section independently
 * maintainable.
 */

import {
  ArrowLeft,
} from "lucide-react";

import {
  useNavigate,
  useParams,
} from "react-router-dom";

import {
  Button,
} from "@/components/ui/button";

import {
  Card,
  CardContent,
} from "@/components/ui/card";

import AddFollowupDialog
  from "@/features/followups/components/AddFollowupDialog";

import AddLeadNoteDialog
  from "../components/AddLeadNoteDialog";

import LeadManagementCard
  from "../components/LeadManagementCard";

import LeadOverviewCard
  from "../components/LeadOverviewCard";

import {
  useLead,
} from "../hooks/useLead";

import UploadDocumentDialog
  from "@/features/documents/components/UploadDocumentDialog";

import DocumentList
  from "@/features/documents/components/DocumentList";

export default function LeadDetailsPage() {
  const navigate =
    useNavigate();

  const {
    id,
  } = useParams<{
    id: string;
  }>();

  const {
    data: lead,
    isLoading,
    isError,
  } = useLead(id);

  if (isLoading) {
    return (
      <div className="flex min-h-80 items-center justify-center p-6 text-muted-foreground">
        Loading lead details...
      </div>
    );
  }

  if (
    isError ||
    !lead
  ) {
    return (
      <div className="flex min-h-80 flex-col items-center justify-center gap-4 p-6">
        <p className="text-muted-foreground">
          Lead could not be loaded.
        </p>

        <Button
          variant="outline"
          onClick={() =>
            navigate("/leads")
          }
        >
          Back to Leads
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center gap-4">
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Back to leads"
          onClick={() =>
            navigate("/leads")
          }
        >
          <ArrowLeft
            size={18}
          />
        </Button>

        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {lead.name}
          </h1>

          <p className="text-muted-foreground">
            View and manage this lead’s admission journey.
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <LeadOverviewCard
            lead={lead}
          />
        </div>

        <LeadManagementCard
          lead={lead}
        />
      </div>

      <Card>
        <CardContent className="p-6">
          <div className="mb-4 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-semibold">
                Follow-ups
              </h2>

              <p className="text-sm text-muted-foreground">
                Scheduled actions and reminders for this lead.
              </p>
            </div>

            <AddFollowupDialog
              leadId={lead.id}
            />
          </div>

          {lead.followUps.length === 0 ? (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No follow-ups scheduled.
            </p>
          ) : (
            <div className="space-y-3">
              {lead.followUps.map(
                (followUp) => (
                  <div
                    key={
                      followUp.id
                    }
                    className="rounded-lg border p-4"
                  >
                    <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                      <div>
                        <p className="font-medium">
                          {
                            followUp.title
                          }
                        </p>

                        <p className="mt-1 text-sm text-muted-foreground">
                          Due{" "}
                          {new Date(
                            followUp.dueDate
                          ).toLocaleString()}
                        </p>
                      </div>

                      <span className="text-xs font-medium text-muted-foreground">
                        {
                          followUp.status
                        }
                      </span>
                    </div>
                  </div>
                )
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6">
          <div className="mb-4 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-semibold">
                Notes
              </h2>

              <p className="text-sm text-muted-foreground">
                Internal context recorded by the admissions team.
              </p>
            </div>

            <AddLeadNoteDialog
              leadId={lead.id}
            />
          </div>

          {lead.LeadNotes.length === 0 ? (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No notes added.
            </p>
          ) : (
            <div className="divide-y">
              {lead.LeadNotes.map(
                (note) => (
                  <div
                    key={note.id}
                    className="py-4 first:pt-0 last:pb-0"
                  >
                    <p className="whitespace-pre-wrap">
                      {note.note}
                    </p>

                    <p className="mt-2 text-xs text-muted-foreground">
                      Added by{" "}
                      {
                        note.user
                          ?.name ??
                        "Unknown user"
                      }
                    </p>
                  </div>
                )
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6">
          <div className="mb-4">
            <h2 className="font-semibold">
              Activities
            </h2>

            <p className="text-sm text-muted-foreground">
              Audit history of important lead changes.
            </p>
          </div>

          {lead.activities.length === 0 ? (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No activities recorded.
            </p>
          ) : (
            <div className="relative space-y-5 border-l pl-6">
              {lead.activities.map(
                (activity) => (
                  <div
                    key={
                      activity.id
                    }
                    className="relative"
                  >
                    <span className="absolute -left-[29px] top-1.5 h-3 w-3 rounded-full border-2 border-background bg-primary" />

                    <p className="font-medium">
                      {
                        activity.message
                      }
                    </p>

                    <div className="mt-1 flex flex-wrap gap-x-2 text-xs text-muted-foreground">
                      {activity.user?.name && (
                        <span>
                          {
                            activity.user.name
                          }
                        </span>
                      )}

                      <span>
                        {new Date(
                          activity.createdAt
                        ).toLocaleString()}
                      </span>
                    </div>
                  </div>
                )
              )}
            </div>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-6">
          <div className="mb-4 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-semibold">
                Documents
              </h2>

              <p className="text-sm text-muted-foreground">
                Upload and manage files related to this lead.
              </p>
            </div>

            <UploadDocumentDialog
              leadId={lead.id}
            />
          </div>

          <DocumentList
            leadId={lead.id}
          />
        </CardContent>
      </Card>
    </div>
  );
}