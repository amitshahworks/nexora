/**
 * Displays the complete CRM workspace for a single lead.
 *
 * The page coordinates lead overview, lifecycle controls, follow-ups, notes,
 * activity history, and documents while remaining usable across mobile,
 * tablet, and desktop layouts.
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

import DocumentList
  from "@/features/documents/components/DocumentList";

import UploadDocumentDialog
  from "@/features/documents/components/UploadDocumentDialog";

import AddLeadNoteDialog
  from "../components/AddLeadNoteDialog";

import LeadManagementCard
  from "../components/LeadManagementCard";

import LeadOverviewCard
  from "../components/LeadOverviewCard";

import AdmissionPaymentsCard
  from "../components/AdmissionPaymentsCard";

import {
  useLead,
} from "../hooks/useLead";

import LeadCommunicationPanel
  from "@/features/communication/components/LeadCommunicationPanel";

import {
  useAuthStore,
} from "@/store/auth.store";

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

  const user = useAuthStore((state) => state.user);
  const canEditLead =
    user?.role === "ADMIN" || user?.role === "COUNSELOR";

  if (isLoading) {
    return (
      <div className="flex min-h-64 items-center justify-center text-sm text-muted-foreground sm:min-h-80">
        Loading lead details...
      </div>
    );
  }

  if (
    isError ||
    !lead
  ) {
    return (
      <div className="flex min-h-64 flex-col items-center justify-center gap-4 text-center sm:min-h-80">
        <p className="text-sm text-muted-foreground">
          Lead could not be loaded.
        </p>

        <Button
          type="button"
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
    <div className="space-y-5 sm:space-y-6">
      <div className="flex items-start gap-3 sm:items-center sm:gap-4">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="mt-0.5 shrink-0 sm:mt-0"
          aria-label="Back to leads"
          onClick={() =>
            navigate("/leads")
          }
        >
          <ArrowLeft
            size={18}
          />
        </Button>

        <div className="min-w-0">
          <h1 className="break-words text-2xl font-bold tracking-tight sm:text-3xl">
            {lead.name}
          </h1>

          <p className="mt-1 text-sm text-muted-foreground sm:text-base">
            View and manage this lead’s admission journey.
          </p>
        </div>
      </div>

      <div className="grid gap-5 sm:gap-6 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <LeadOverviewCard
            lead={lead}
          />
        </div>

        <div className="min-w-0">
          <LeadManagementCard
            lead={lead}
          />
        </div>
      </div>

      <LeadCommunicationPanel
        leadId={lead.id}
        leadName={lead.name}
        phone={lead.phone}
        leadStage={lead.stage}
        leadStatus={lead.status}
        organizationName={
          user?.organizationName ??
          ""
        }
        counselorName={
          lead.assignedTo?.name ??
          user?.name ??
          ""
        }
      />

      <AdmissionPaymentsCard leadId={lead.id} leadStage={lead.stage} />

      <Card>
        <CardContent className="p-4 sm:p-6">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="font-semibold">
                Follow-ups
              </h2>

              <p className="mt-1 text-sm text-muted-foreground">
                Scheduled actions and reminders for this lead.
              </p>
            </div>

            {canEditLead && (
              <div className="w-full sm:w-auto">
                <AddFollowupDialog
                  leadId={lead.id}
                />
              </div>
            )}
          </div>

          {lead.followUps.length === 0 ? (
            <p className="rounded-lg border border-dashed p-5 text-center text-sm text-muted-foreground sm:p-6">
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
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <p className="break-words font-medium">
                          {
                            followUp.title
                          }
                        </p>

                        <p className="mt-1 break-words text-sm text-muted-foreground">
                          Due{" "}
                          {new Date(
                            followUp.dueDate
                          ).toLocaleString()}
                        </p>
                      </div>

                      <span className="w-fit shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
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
        <CardContent className="p-4 sm:p-6">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="font-semibold">
                Notes
              </h2>

              <p className="mt-1 text-sm text-muted-foreground">
                Internal context recorded by the admissions team.
              </p>
            </div>

            {canEditLead && (
              <div className="w-full sm:w-auto">
                <AddLeadNoteDialog
                  leadId={lead.id}
                />
              </div>
            )}
          </div>

          {lead.LeadNotes.length === 0 ? (
            <p className="rounded-lg border border-dashed p-5 text-center text-sm text-muted-foreground sm:p-6">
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
                    <p className="break-words whitespace-pre-wrap text-sm sm:text-base">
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
        <CardContent className="p-4 sm:p-6">
          <div className="mb-4">
            <h2 className="font-semibold">
              Activities
            </h2>

            <p className="mt-1 text-sm text-muted-foreground">
              Audit history of important lead changes.
            </p>
          </div>

          {lead.activities.length === 0 ? (
            <p className="rounded-lg border border-dashed p-5 text-center text-sm text-muted-foreground sm:p-6">
              No activities recorded.
            </p>
          ) : (
            <div className="relative space-y-5 border-l pl-5 sm:pl-6">
              {lead.activities.map(
                (activity) => (
                  <div
                    key={
                      activity.id
                    }
                    className="relative min-w-0"
                  >
                    <span className="absolute -left-[25px] top-1.5 h-3 w-3 rounded-full border-2 border-background bg-primary sm:-left-[29px]" />

                    <p className="break-words text-sm font-medium sm:text-base">
                      {
                        activity.message
                      }
                    </p>

                    <div className="mt-1 flex flex-col gap-1 text-xs text-muted-foreground sm:flex-row sm:flex-wrap sm:gap-x-2">
                      {activity.user?.name && (
                        <span className="break-words">
                          {
                            activity.user.name
                          }
                        </span>
                      )}

                      <span className="break-words">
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
        <CardContent className="p-4 sm:p-6">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="font-semibold">
                Documents
              </h2>

              <p className="mt-1 text-sm text-muted-foreground">
                Upload and manage files related to this lead.
              </p>
            </div>

            {canEditLead && (
              <div className="w-full sm:w-auto">
                <UploadDocumentDialog
                  leadId={lead.id}
                />
              </div>
            )}
          </div>

          <div className="min-w-0">
            <DocumentList
              leadId={lead.id}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}