/**
 * Displays communication actions and history for a single lead.
 *
 * Admins and counselors may send WhatsApp messages, initiate calls, and log
 * voice outcomes. Mock provider operations are clearly distinguished from live
 * deliveries.
 */

import {
  CheckCircle2,
  CircleAlert,
  MessageCircle,
  PhoneCall,
  Send,
} from "lucide-react";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuthStore } from "@/store/auth.store";
import { getApiErrorMessage } from "@/utils/apiError";
import { updateVoiceCallOutcome } from "../api/providers";
import { useInitiateVoiceCall } from "../hooks/useInitiateVoiceCall";
import { useLeadCommunicationLogs } from "../hooks/useLeadCommunicationLogs";
import { useMessageTemplates } from "../hooks/useMessageTemplates";
import { useSendWhatsAppMessage } from "../hooks/useSendWhatsAppMessage";
import type {
  CommunicationLog,
  CommunicationStatus,
} from "../types/communication.types";
import { resolveTemplateVariables } from "../utils/templateVariableResolver";

interface Props {
  leadId: string;
  leadName: string;
  phone: string;
  leadStage?: string;
  leadStatus?: string;
  organizationName: string;
  counselorName: string;
}

export default function LeadCommunicationPanel({
  leadId,
  leadName,
  phone,
  leadStage,
  leadStatus,
  organizationName,
  counselorName,
}: Props) {
  const [message, setMessage] = useState("");
  const [callPurpose, setCallPurpose] = useState(
    "Admission enquiry follow-up"
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState("");

  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();

  const {
    data: logs = [],
    isLoading,
    isError,
    refetch,
  } = useLeadCommunicationLogs(leadId);

  const {
    data: templates = [],
    isLoading: templatesLoading,
    isError: templatesError,
  } = useMessageTemplates();

  const sendMessageMutation = useSendWhatsAppMessage(leadId);
  const callMutation = useInitiateVoiceCall(leadId);

  const outcomeMutation = useMutation({
    mutationFn: ({
      logId,
      outcome,
      notes,
      scheduleFollowUp,
      sendWhatsAppFollowUp,
    }: {
      logId: string;
      outcome:
        | "ANSWERED"
        | "NO_ANSWER"
        | "BUSY"
        | "CALLBACK_REQUESTED"
        | "INTERESTED"
        | "NOT_INTERESTED"
        | "COMPLETED";
      notes?: string;
      scheduleFollowUp?: boolean;
      sendWhatsAppFollowUp?: boolean;
    }) =>
      updateVoiceCallOutcome(logId, {
        outcome,
        ...(notes ? { notes } : {}),
        ...(scheduleFollowUp ? { scheduleFollowUp: true } : {}),
        ...(sendWhatsAppFollowUp ? { sendWhatsAppFollowUp: true } : {}),
      }),
    onSuccess: (_data, variables) => {
      toast.success(
        variables.scheduleFollowUp
          ? "Call outcome saved and follow-up scheduled"
          : "Call outcome updated"
      );
      queryClient.invalidateQueries({
        queryKey: ["lead-communication-logs", leadId],
      });
      queryClient.invalidateQueries({ queryKey: ["lead", leadId] });
      queryClient.invalidateQueries({ queryKey: ["lead-timeline", leadId] });
      queryClient.invalidateQueries({ queryKey: ["lead-activities", leadId] });
      queryClient.invalidateQueries({ queryKey: ["followups"] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to update call outcome"));
    },
  });

  const canCommunicate =
    user?.role === "ADMIN" || user?.role === "COUNSELOR";

  function handleTemplateChange(templateId: string) {
    setSelectedTemplateId(templateId);
    const template = templates.find((item) => item.id === templateId);
    if (!template) return;

    setMessage(
      resolveTemplateVariables(template.content, {
        leadName,
        leadPhone: phone,
        organizationName,
        counselorName,
      })
    );
  }

  async function handleSendMessage() {
    const trimmedMessage = message.trim();
    if (!trimmedMessage || sendMessageMutation.isPending) return;

    try {
      await sendMessageMutation.mutateAsync({
        leadId,
        content: trimmedMessage,
      });
      setMessage("");
      setSelectedTemplateId("");
    } catch {
      // Displayed inline via mutation error state.
    }
  }

  async function handleInitiateCall() {
    if (callMutation.isPending) return;

    try {
      await callMutation.mutateAsync({
        leadId,
        purpose: callPurpose.trim() || undefined,
      });
    } catch {
      // Displayed inline via mutation error state.
    }
  }

  const lastWhatsAppWasMock =
    sendMessageMutation.data?.provider === "MOCK" ||
    sendMessageMutation.data?.metadata?.simulated === true;

  const lastCallWasMock =
    callMutation.data?.provider === "MOCK" ||
    callMutation.data?.metadata?.simulated === true;
  const lastCallAiSimulated =
    callMutation.data?.metadata?.aiSimulated === true;
  const lastCallAiProvider =
    typeof callMutation.data?.metadata?.aiProvider === "string"
      ? callMutation.data.metadata.aiProvider
      : undefined;
  const lastCallAiScript =
    typeof callMutation.data?.metadata?.aiScript === "string"
      ? callMutation.data.metadata.aiScript
      : undefined;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MessageCircle size={18} />
          Communication
        </CardTitle>
        <CardDescription>
          Send WhatsApp messages, initiate calls, and review communication
          history for {leadName}.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {canCommunicate && (
          <div className="grid gap-4 xl:grid-cols-2">
            <div className="rounded-2xl border border-border/70 bg-muted/20 p-4 sm:p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <MessageCircle size={18} />
                </div>
                <div className="min-w-0">
                  <p className="font-medium">Send WhatsApp</p>
                  <p className="truncate text-xs text-muted-foreground">
                    Recipient: {phone}
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-2">
                <label className="text-sm font-medium">
                  Message template
                </label>

                <Select
                  value={selectedTemplateId}
                  onValueChange={handleTemplateChange}
                  disabled={
                    templatesLoading ||
                    templatesError ||
                    templates.length === 0
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue
                      placeholder={
                        templatesLoading
                          ? "Loading templates..."
                          : templatesError
                            ? "Unable to load templates"
                            : templates.length === 0
                              ? "No active templates"
                              : "Select a template"
                      }
                    />
                  </SelectTrigger>

                  <SelectContent>
                    {templates.map((template) => (
                      <SelectItem key={template.id} value={template.id}>
                        {template.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <label className="mt-4 block text-sm font-medium">Message</label>
              <textarea
                value={message}
                rows={6}
                maxLength={4096}
                placeholder="Write a message for this lead..."
                className="mt-2 w-full resize-y rounded-xl border border-input bg-background px-3 py-2.5 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
                onChange={(event) => setMessage(event.target.value)}
              />

              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-muted-foreground">
                  {message.length}/4096
                </p>

                <Button
                  type="button"
                  className="w-full sm:w-auto"
                  disabled={!message.trim() || sendMessageMutation.isPending}
                  onClick={handleSendMessage}
                >
                  <Send size={16} />
                  {sendMessageMutation.isPending
                    ? "Sending..."
                    : "Send WhatsApp"}
                </Button>
              </div>

              {sendMessageMutation.isError && (
                <ActionError
                  message={getApiErrorMessage(
                    sendMessageMutation.error,
                    "Unable to send the WhatsApp message."
                  )}
                />
              )}

              {sendMessageMutation.isSuccess && (
                <ActionSuccess
                  message={
                    lastWhatsAppWasMock
                      ? "WhatsApp message simulated via Mock provider (no live message delivered)."
                      : "WhatsApp message sent via live provider."
                  }
                />
              )}
            </div>

            <div className="rounded-2xl border border-border/70 bg-muted/20 p-4 sm:p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <PhoneCall size={18} />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium">AI Admission Call</p>
                    <Badge variant="outline" className="text-[10px]">
                      AI Scripted
                    </Badge>
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    Recipient: {phone}
                    {leadStage ? ` • Stage: ${leadStage.replace(/_/g, " ")}` : ""}
                    {leadStatus ? ` • Status: ${leadStatus}` : ""}
                  </p>
                </div>
              </div>

              <label className="mt-4 block text-sm font-medium">
                Call purpose
              </label>
              <textarea
                value={callPurpose}
                rows={4}
                maxLength={500}
                placeholder="Reason for calling this lead..."
                className="mt-2 w-full resize-y rounded-xl border border-input bg-background px-3 py-2.5 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
                onChange={(event) => setCallPurpose(event.target.value)}
              />

              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-muted-foreground">
                  {callPurpose.length}/500
                </p>

                <Button
                  type="button"
                  variant="outline"
                  className="w-full sm:w-auto"
                  disabled={callMutation.isPending}
                  onClick={handleInitiateCall}
                >
                  <PhoneCall size={16} />
                  {callMutation.isPending
                    ? "Generating AI Call..."
                    : "Start AI Admission Call"}
                </Button>
              </div>

              {callMutation.isError && (
                <ActionError
                  message={getApiErrorMessage(
                    callMutation.error,
                    "Unable to initiate the AI admission call."
                  )}
                />
              )}

              {callMutation.isSuccess && (
                <div className="space-y-2">
                  <ActionSuccess
                    message={
                      lastCallWasMock || lastCallAiSimulated
                        ? `AI admission call prepared (${lastCallAiProvider ?? "SIMULATED_AI"}) & call simulated via Mock provider.`
                        : `Live AI admission call initiated (${lastCallAiProvider ?? "AI"}).`
                    }
                  />
                  {lastCallAiScript && (
                    <div className="rounded-xl border border-border/70 bg-background/80 p-3 text-xs text-muted-foreground">
                      <p className="font-medium text-foreground">
                        AI Admission Script:
                      </p>
                      <p className="mt-1 whitespace-pre-wrap">{lastCallAiScript}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {!canCommunicate && (
          <div className="rounded-xl border border-border/70 bg-muted/20 px-4 py-3 text-sm text-muted-foreground">
            You have read-only access to this lead’s communication history.
          </div>
        )}

        <div>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-semibold">Communication History</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                WhatsApp messages and voice-call events are shown newest first.
              </p>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isLoading}
              onClick={() => refetch()}
            >
              {isLoading ? "Refreshing..." : "Refresh"}
            </Button>
          </div>

          {isLoading && <CommunicationTimelineSkeleton />}

          {isError && (
            <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-5 text-center">
              <p className="font-medium text-destructive">
                Unable to load communication history.
              </p>
            </div>
          )}

          {!isLoading && !isError && logs.length === 0 && (
            <div className="rounded-2xl border border-dashed border-border/80 px-5 py-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <MessageCircle size={22} />
              </div>
              <p className="mt-4 font-medium">No communication yet</p>
              <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted-foreground">
                Messages and calls involving this lead will appear here.
              </p>
            </div>
          )}

          {!isLoading && !isError && logs.length > 0 && (
            <div className="relative space-y-1">
              {logs.map((log) => (
                <CommunicationTimelineItem
                  key={log.id}
                  log={log}
                  canRecordOutcome={canCommunicate}
                  outcomePending={outcomeMutation.isPending}
                  onRecordOutcome={(outcome, notes, scheduleFollowUp, sendWhatsAppFollowUp) =>
                    outcomeMutation.mutate({
                      logId: log.id,
                      outcome,
                      notes,
                      scheduleFollowUp,
                      sendWhatsAppFollowUp,
                    })
                  }
                />
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

interface TimelineItemProps {
  log: CommunicationLog;
  canRecordOutcome: boolean;
  outcomePending: boolean;
  onRecordOutcome: (
    outcome:
      | "ANSWERED"
      | "NO_ANSWER"
      | "BUSY"
      | "CALLBACK_REQUESTED"
      | "INTERESTED"
      | "NOT_INTERESTED"
      | "COMPLETED",
    notes?: string,
    scheduleFollowUp?: boolean,
    sendWhatsAppFollowUp?: boolean
  ) => void;
}

function CommunicationTimelineItem({
  log,
  canRecordOutcome,
  outcomePending,
  onRecordOutcome,
}: TimelineItemProps) {
  const isWhatsApp = log.channel === "WHATSAPP";
  const isSimulated =
    log.provider === "MOCK" || log.metadata?.simulated === true;
  const isAiCall = !isWhatsApp && log.metadata?.aiPowered === true;
  const twoWayVoiceConfigured = log.metadata?.twoWayVoiceConfigured === true;
  const aiProvider =
    typeof log.metadata?.aiProvider === "string"
      ? log.metadata.aiProvider
      : undefined;
  const aiScript =
    typeof log.metadata?.aiScript === "string"
      ? log.metadata.aiScript
      : undefined;
  const aiSummary =
    typeof log.metadata?.aiSummary === "string"
      ? log.metadata.aiSummary
      : undefined;
  const conversationHistory = Array.isArray(log.metadata?.conversationHistory)
    ? log.metadata.conversationHistory.filter(
        (turn): turn is { speaker: string; text: string } =>
          Boolean(
            turn &&
              typeof turn === "object" &&
              typeof (turn as Record<string, unknown>).speaker === "string" &&
              typeof (turn as Record<string, unknown>).text === "string"
          )
      )
    : [];
  const aiTalkingPoints = Array.isArray(log.metadata?.aiTalkingPoints)
    ? log.metadata.aiTalkingPoints.filter(
        (point): point is string => typeof point === "string"
      )
    : [];
  const recordedOutcome =
    typeof log.metadata?.outcome === "string"
      ? log.metadata.outcome
      : undefined;
  const [followUpOnOutcome, setFollowUpOnOutcome] = useState(false);
  const [whatsAppOnOutcome, setWhatsAppOnOutcome] = useState(false);
  const [outcomeNotes, setOutcomeNotes] = useState("");

  return (
    <div className="flex gap-3 rounded-xl px-2 py-4 transition-colors hover:bg-muted/30">
      <div
        className={[
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
          isWhatsApp
            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
            : "bg-primary/10 text-primary",
        ].join(" ")}
      >
        {isWhatsApp ? <MessageCircle size={18} /> : <PhoneCall size={18} />}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium">
                {isWhatsApp
                  ? "WhatsApp message"
                  : isAiCall
                    ? "AI Admission Call"
                    : "Voice call"}
              </p>
              {isAiCall && (
                <Badge variant="outline" className="text-[10px]">
                  {aiProvider ?? "AI"}
                </Badge>
              )}
              {twoWayVoiceConfigured && (
                <Badge variant="outline" className="text-[10px]">
                  Two-way AI Voice
                </Badge>
              )}
              {isSimulated && (
                <Badge variant="outline" className="text-[10px]">
                  Simulated (Mock)
                </Badge>
              )}
              {recordedOutcome && (
                <Badge variant="secondary" className="text-[10px]">
                  Outcome: {recordedOutcome.replace(/_/g, " ")}
                </Badge>
              )}
            </div>

            <p className="mt-1 break-words whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
              {log.content || "No communication details available."}
            </p>
            {aiSummary && (
              <p className="mt-1.5 rounded-lg border border-primary/20 bg-primary/5 px-2.5 py-1.5 text-xs text-foreground">
                <span className="font-medium">AI Call Summary: </span>
                {aiSummary}
              </p>
            )}
            {aiScript && (
              <p className="mt-1.5 rounded-lg border border-border/60 bg-muted/30 px-2.5 py-1.5 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">AI Script: </span>
                {aiScript}
              </p>
            )}
            {conversationHistory.length > 0 && (
              <div className="mt-1.5 space-y-1 rounded-lg border border-border/60 bg-background/80 px-2.5 py-2 text-xs">
                <p className="font-medium text-foreground">Conversation Transcript</p>
                {conversationHistory.map((turn, idx) => (
                  <p key={idx} className="text-muted-foreground">
                    <span className="font-medium text-foreground">
                      {turn.speaker}:{" "}
                    </span>
                    {turn.text}
                  </p>
                ))}
              </div>
            )}
            {aiTalkingPoints.length > 0 && (
              <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-xs text-muted-foreground">
                {aiTalkingPoints.map((point, index) => (
                  <li key={index}>{point}</li>
                ))}
              </ul>
            )}
          </div>

          <CommunicationStatusBadge status={log.status} />
        </div>

        <div className="mt-3 flex flex-col gap-2 text-xs text-muted-foreground sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>{new Date(log.createdAt).toLocaleString()}</span>
            {log.user?.name && <span>By {log.user.name}</span>}
            {log.communicationProvider?.name && (
              <span>{log.communicationProvider.name}</span>
            )}
          </div>

          {!isWhatsApp && canRecordOutcome && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="text"
                value={outcomeNotes}
                onChange={(e) => setOutcomeNotes(e.target.value)}
                placeholder="Call summary notes (optional)"
                aria-label="Call summary notes"
                className="h-7 w-48 rounded-md border border-input bg-background px-2 text-xs outline-none focus-visible:border-ring"
              />
              <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={followUpOnOutcome}
                  onChange={(e) => setFollowUpOnOutcome(e.target.checked)}
                />
                Create follow-up
              </label>
              <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={whatsAppOnOutcome}
                  onChange={(e) => setWhatsAppOnOutcome(e.target.checked)}
                />
                Send WhatsApp follow-up
              </label>
              <Select
                value={recordedOutcome ?? ""}
                disabled={outcomePending}
                onValueChange={(value) =>
                  onRecordOutcome(
                    value as
                      | "ANSWERED"
                      | "NO_ANSWER"
                      | "BUSY"
                      | "CALLBACK_REQUESTED"
                      | "INTERESTED"
                      | "NOT_INTERESTED"
                      | "COMPLETED",
                    outcomeNotes.trim() || undefined,
                    followUpOnOutcome,
                    whatsAppOnOutcome
                  )
                }
              >
                <SelectTrigger className="h-7 w-44 text-xs">
                  <SelectValue placeholder="Log call outcome..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ANSWERED">Answered</SelectItem>
                  <SelectItem value="INTERESTED">Interested</SelectItem>
                  <SelectItem value="CALLBACK_REQUESTED">
                    Callback Requested
                  </SelectItem>
                  <SelectItem value="NO_ANSWER">No Answer</SelectItem>
                  <SelectItem value="BUSY">Busy</SelectItem>
                  <SelectItem value="NOT_INTERESTED">Not Interested</SelectItem>
                  <SelectItem value="COMPLETED">Completed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {log.errorMessage && (
          <p className="mt-2 text-xs text-destructive">{log.errorMessage}</p>
        )}
      </div>
    </div>
  );
}

function CommunicationStatusBadge({
  status,
}: {
  status: CommunicationStatus;
}) {
  if (status === "FAILED") {
    return <Badge variant="destructive">Failed</Badge>;
  }
  if (status === "SENT" || status === "DELIVERED") {
    return <Badge>{status === "DELIVERED" ? "Delivered" : "Sent"}</Badge>;
  }
  return <Badge variant="secondary">{formatStatus(status)}</Badge>;
}

function formatStatus(status: CommunicationStatus) {
  return status
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/^\w/, (c) => c.toUpperCase());
}

function ActionError({ message }: { message: string }) {
  return (
    <div className="mt-3 flex gap-2 rounded-xl border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm text-destructive">
      <CircleAlert size={16} className="mt-0.5 shrink-0" />
      <p>{message}</p>
    </div>
  );
}

function ActionSuccess({ message }: { message: string }) {
  return (
    <div className="mt-3 flex gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-400">
      <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
      <p>{message}</p>
    </div>
  );
}

function CommunicationTimelineSkeleton() {
  return (
    <div className="space-y-4">
      {Array.from({ length: 3 }).map((_, index) => (
        <div key={index} className="flex gap-3">
          <div className="h-10 w-10 shrink-0 animate-pulse rounded-xl bg-muted" />
          <div className="flex-1 space-y-2 py-1">
            <div className="h-4 w-40 animate-pulse rounded bg-muted" />
            <div className="h-3 w-full max-w-xl animate-pulse rounded bg-muted/70" />
            <div className="h-3 w-32 animate-pulse rounded bg-muted/60" />
          </div>
        </div>
      ))}
    </div>
  );
}
