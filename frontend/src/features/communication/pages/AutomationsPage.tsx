import { useState } from "react";
import { Bot, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import PageHeader from "@/components/common/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/services/api";
import { useAuthStore } from "@/store/auth.store";
import { getApiErrorMessage } from "@/utils/apiError";
import {
  hasSubscriptionFeature,
  useCurrentSubscription,
} from "@/features/subscription/hooks/useSubscription";
import SubscriptionUpgradeBanner from "@/features/subscription/components/SubscriptionUpgradeBanner";
import { useMessageTemplates } from "../hooks/useMessageTemplates";

const TRIGGERS = [
  "LEAD_CREATED",
  "LEAD_ASSIGNED",
  "LEAD_STAGE_CHANGED",
  "LEAD_STATUS_CHANGED",
  "FOLLOWUP_CREATED",
  "FOLLOWUP_DUE",
  "FOLLOWUP_OVERDUE",
  "DOCUMENT_UPLOADED",
  "ADMISSION_COMPLETED",
] as const;

interface AutomationRule {
  id: string;
  name: string;
  description: string | null;
  trigger: (typeof TRIGGERS)[number];
  templateId: string | null;
  actionConfig: {
    leadStatus?: string;
    leadStage?: string;
    leadSource?: string;
  } | null;
  isActive: boolean;
  template: {
    id: string;
    name: string;
    isActive: boolean;
  } | null;
  _count: {
    executions: number;
  };
}

interface AutomationExecution {
  id: string;
  trigger: string;
  status: "PROCESSING" | "COMPLETED" | "SKIPPED" | "FAILED";
  errorMessage: string | null;
  output: Record<string, unknown> | null;
  createdAt: string;
  automationRule: { id: string; name: string };
  lead: { id: string; name: string; phone: string } | null;
}

export default function AutomationsPage() {
  const user = useAuthStore((state) => state.user);
  const { data: subscription } = useCurrentSubscription();
  const automationsEnabled = hasSubscriptionFeature(
    subscription,
    "AUTOMATED_FOLLOWUPS"
  );
  const isAdmin = user?.role === "ADMIN";
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<"RULES" | "EXECUTIONS">("RULES");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AutomationRule | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [trigger, setTrigger] =
    useState<(typeof TRIGGERS)[number]>("LEAD_CREATED");
  const [templateId, setTemplateId] = useState("");
  const [leadSourceCondition, setLeadSourceCondition] = useState("");

  const { data: templates = [] } = useMessageTemplates();

  const { data: rules = [], isLoading: rulesLoading } = useQuery<
    AutomationRule[]
  >({
    queryKey: ["automation-rules"],
    queryFn: async () => {
      const res = await api.get("/automations/rules");
      return res.data.data;
    },
  });

  const { data: executionsData, isLoading: executionsLoading } = useQuery<{
    executions: AutomationExecution[];
  }>({
    queryKey: ["automation-executions"],
    enabled: tab === "EXECUTIONS",
    queryFn: async () => {
      const res = await api.get("/automations/executions", {
        params: { limit: 30 },
      });
      return res.data.data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const actionConfig = leadSourceCondition.trim()
        ? { leadSource: leadSourceCondition.trim() }
        : undefined;
      const payload = {
        name: name.trim(),
        description: description.trim() || undefined,
        trigger,
        templateId,
        actionConfig: editing && !actionConfig ? null : actionConfig,
      };
      if (editing) {
        const res = await api.patch(`/automations/rules/${editing.id}`, payload);
        return res.data.data;
      }
      const res = await api.post("/automations/rules", payload);
      return res.data.data;
    },
    onSuccess: () => {
      toast.success(editing ? "Automation rule updated" : "Automation rule created");
      queryClient.invalidateQueries({ queryKey: ["automation-rules"] });
      setDialogOpen(false);
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to save automation rule"));
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      api.patch(`/automations/rules/${id}`, { isActive: active }),
    onSuccess: () => {
      toast.success("Rule status updated");
      queryClient.invalidateQueries({ queryKey: ["automation-rules"] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to update rule"));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/automations/rules/${id}`),
    onSuccess: () => {
      toast.success("Automation rule deleted");
      queryClient.invalidateQueries({ queryKey: ["automation-rules"] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to delete rule"));
    },
  });

  const defaultsMutation = useMutation({
    mutationFn: () => api.post("/automations/rules/defaults"),
    onSuccess: (res) => {
      const created = res.data?.data?.created ?? 0;
      toast.success(
        created > 0
          ? `Created ${created} default automation rules`
          : "Default rules already exist or matching templates are missing"
      );
      queryClient.invalidateQueries({ queryKey: ["automation-rules"] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to initialize defaults"));
    },
  });

  function openCreate() {
    setEditing(null);
    setName("");
    setDescription("");
    setTrigger("LEAD_CREATED");
    setTemplateId(templates[0]?.id ?? "");
    setLeadSourceCondition("");
    setDialogOpen(true);
  }

  function openEdit(rule: AutomationRule) {
    setEditing(rule);
    setName(rule.name);
    setDescription(rule.description ?? "");
    setTrigger(rule.trigger);
    setTemplateId(rule.templateId ?? templates[0]?.id ?? "");
    setLeadSourceCondition(rule.actionConfig?.leadSource ?? "");
    setDialogOpen(true);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader
          title="Automations"
          description="Configure CRM event triggers to send WhatsApp templates automatically."
        />

        {isAdmin && (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={defaultsMutation.isPending || !automationsEnabled}
              onClick={() => defaultsMutation.mutate()}
            >
              <Sparkles size={16} className="mr-2" />
              Initialize Defaults
            </Button>
            <Button
              type="button"
              disabled={!automationsEnabled}
              onClick={openCreate}
            >
              <Plus size={16} className="mr-2" />
              New Rule
            </Button>
          </div>
        )}
      </div>

      {!automationsEnabled && (
        <SubscriptionUpgradeBanner
          title="Automated Follow-ups Locked"
          description="Automation rules and background WhatsApp triggers require a PRO or ENTERPRISE plan."
        />
      )}

      <div className="flex gap-2">
        <Button
          size="sm"
          variant={tab === "RULES" ? "default" : "outline"}
          onClick={() => setTab("RULES")}
        >
          Rules ({rules.length})
        </Button>
        <Button
          size="sm"
          variant={tab === "EXECUTIONS" ? "default" : "outline"}
          onClick={() => setTab("EXECUTIONS")}
        >
          Execution History
        </Button>
      </div>

      {tab === "RULES" ? (
        rulesLoading ? (
          <div className="py-8 text-sm text-muted-foreground">
            Loading automation rules...
          </div>
        ) : rules.length === 0 ? (
          <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
            No automation rules configured yet.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {rules.map((rule) => (
              <Card key={rule.id}>
                <CardContent className="space-y-3 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Bot size={16} className="text-primary" />
                        <h3 className="truncate font-semibold">{rule.name}</h3>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Badge variant="outline">
                          {rule.trigger.replace(/_/g, " ")}
                        </Badge>
                        <Badge
                          variant={rule.isActive ? "default" : "secondary"}
                        >
                          {rule.isActive ? "Active" : "Paused"}
                        </Badge>
                        <Badge variant="secondary">
                          {rule._count.executions} runs
                        </Badge>
                      </div>
                    </div>

                    {isAdmin && (
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="icon"
                          variant="outline"
                          aria-label="Edit rule"
                          onClick={() => openEdit(rule)}
                        >
                          <Pencil size={14} />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={toggleMutation.isPending}
                          onClick={() =>
                            toggleMutation.mutate({
                              id: rule.id,
                              active: !rule.isActive,
                            })
                          }
                        >
                          {rule.isActive ? "Pause" : "Enable"}
                        </Button>
                        <Button
                          size="icon"
                          variant="destructive"
                          aria-label="Delete rule"
                          disabled={deleteMutation.isPending}
                          onClick={() => deleteMutation.mutate(rule.id)}
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    )}
                  </div>

                  {rule.description && (
                    <p className="text-sm text-muted-foreground">
                      {rule.description}
                    </p>
                  )}

                  <p className="text-xs text-muted-foreground">
                    Template: {rule.template?.name ?? "None attached"}
                    {rule.actionConfig?.leadSource
                      ? ` · Source = ${rule.actionConfig.leadSource}`
                      : ""}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )
      ) : executionsLoading ? (
        <div className="py-8 text-sm text-muted-foreground">
          Loading execution history...
        </div>
      ) : (executionsData?.executions ?? []).length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          No automation executions recorded yet.
        </div>
      ) : (
        <div className="space-y-3">
          {(executionsData?.executions ?? []).map((exec) => (
            <Card key={exec.id}>
              <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <p className="font-medium">{exec.automationRule.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Trigger: {exec.trigger.replace(/_/g, " ")}
                    {exec.lead ? ` · Lead: ${exec.lead.name}` : ""}
                    {" · "}
                    {new Date(exec.createdAt).toLocaleString()}
                  </p>
                  {exec.errorMessage && (
                    <p className="mt-1 text-xs text-destructive">
                      {exec.errorMessage}
                    </p>
                  )}
                </div>
                <Badge
                  variant={
                    exec.status === "COMPLETED"
                      ? "default"
                      : exec.status === "FAILED"
                        ? "destructive"
                        : "secondary"
                  }
                >
                  {exec.status}
                </Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Automation Rule" : "Create Automation Rule"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <label className="text-sm font-medium">Rule Name</label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Welcome new leads"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-sm font-medium">Trigger Event</label>
              <Select
                value={trigger}
                onValueChange={(val) =>
                  setTrigger(val as (typeof TRIGGERS)[number])
                }
              >
                <SelectTrigger className="mt-1.5 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TRIGGERS.map((item) => (
                    <SelectItem key={item} value={item}>
                      {item.replace(/_/g, " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium">WhatsApp Template</label>
              <Select value={templateId} onValueChange={setTemplateId}>
                <SelectTrigger className="mt-1.5 w-full">
                  <SelectValue placeholder="Select active template" />
                </SelectTrigger>
                <SelectContent>
                  {templates.map((tpl) => (
                    <SelectItem key={tpl.id} value={tpl.id}>
                      {tpl.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium">
                Optional Lead Source Condition
              </label>
              <Input
                value={leadSourceCondition}
                onChange={(e) => setLeadSourceCondition(e.target.value)}
                placeholder="e.g. Website (leave blank for all leads)"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-sm font-medium">Description</label>
              <Textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1.5"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={
                name.trim().length < 2 ||
                !templateId ||
                saveMutation.isPending
              }
              onClick={() => saveMutation.mutate()}
            >
              {saveMutation.isPending ? "Saving..." : "Save Rule"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
