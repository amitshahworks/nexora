import { useState } from "react";
import { CreditCard, Eye, Pencil } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { api } from "@/services/api";
import { getApiErrorMessage } from "@/utils/apiError";
import type {
  OrganizationSubscriptionSummary,
  SubscriptionAuditLogRecord,
  SubscriptionFeature,
  SubscriptionPaymentRecord,
  SubscriptionStatus,
} from "@/features/subscription/types/subscription.types";
import { ALL_SUBSCRIPTION_FEATURE_OPTIONS } from "@/features/subscription/types/subscription.types";
import { useUpdateOrganization } from "../hooks/useUpdateOrganization";
import { useUpdateOrganizationStatus } from "../hooks/useUpdateOrganizationStatus";
import type { Organization, Plan } from "../types/organization.types";

interface Props {
  organization: Organization;
}

interface OrganizationDetail extends Organization {
  users: Array<{
    id: string;
    name: string;
    email: string;
    role: string;
    isActive: boolean;
  }>;
  _count: {
    users: number;
    leads: number;
    followUps: number;
    notifications: number;
  };
}

interface OrganizationSubscriptionResponse {
  summary: OrganizationSubscriptionSummary;
  payments: SubscriptionPaymentRecord[];
  auditLogs: SubscriptionAuditLogRecord[];
}

export default function OrganizationActions({ organization }: Props) {
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [subOpen, setSubOpen] = useState(false);
  const [editName, setEditName] = useState(organization.name);
  const [editPlan, setEditPlan] = useState<Plan>(organization.plan);

  const [subPlan, setSubPlan] = useState<Plan>(organization.plan);
  const [isComplimentary, setIsComplimentary] = useState(
    organization.subscriptionStatus === "COMPLIMENTARY"
  );
  const [complimentaryExpiry, setComplimentaryExpiry] = useState(
    organization.complimentaryExpiresAt
      ? organization.complimentaryExpiresAt.slice(0, 10)
      : ""
  );
  const [customMaxLeads, setCustomMaxLeads] = useState(
    organization.customMaxLeads ? String(organization.customMaxLeads) : ""
  );
  const [customMaxUsers, setCustomMaxUsers] = useState(
    organization.customMaxUsers ? String(organization.customMaxUsers) : ""
  );
  const [customFeatures, setCustomFeatures] = useState<SubscriptionFeature[] | null>(
    organization.customFeatures ?? null
  );
  const [subReason, setSubReason] = useState("");

  const updateMutation = useUpdateOrganization();
  const statusMutation = useUpdateOrganizationStatus();

  const { data: detail, isLoading: detailLoading } = useQuery<OrganizationDetail>(
    {
      queryKey: ["organization", organization.id],
      enabled: detailOpen,
      queryFn: async () => {
        const res = await api.get(`/organizations/${organization.id}`);
        return res.data.data;
      },
    }
  );

  const { data: subDetail, isLoading: subLoading } =
    useQuery<OrganizationSubscriptionResponse>({
      queryKey: ["organization-subscription", organization.id],
      enabled: subOpen,
      queryFn: async () => {
        const res = await api.get(
          `/organizations/${organization.id}/subscription`
        );
        return res.data.data;
      },
    });

  const subMutation = useMutation({
    mutationFn: (payload: {
      plan: Plan;
      subscriptionStatus?: SubscriptionStatus;
      isComplimentary?: boolean;
      complimentaryExpiresAt?: string | null;
      customMaxLeads?: number | null;
      customMaxUsers?: number | null;
      customFeatures?: SubscriptionFeature[] | null;
      reason?: string;
    }) => api.patch(`/organizations/${organization.id}/subscription`, payload),
    onSuccess: async () => {
      toast.success("Organization subscription updated");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["organizations"] }),
        queryClient.invalidateQueries({
          queryKey: ["organization-subscription", organization.id],
        }),
        queryClient.invalidateQueries({
          queryKey: ["organization", organization.id],
        }),
      ]);
      setSubOpen(false);
    },
    onError: (err) => {
      toast.error(
        getApiErrorMessage(err, "Failed to update organization subscription")
      );
    },
  });

  async function handleEditSave() {
    const trimmed = editName.trim();
    if (trimmed.length < 2) return;
    try {
      await updateMutation.mutateAsync({
        organizationId: organization.id,
        data: { name: trimmed, plan: editPlan },
      });
      setEditOpen(false);
    } catch {
      // Error toast is handled by mutation hook.
    }
  }

  return (
    <div className="flex items-center justify-end gap-2">
      <Select
        value={organization.plan}
        onValueChange={(value) =>
          updateMutation.mutate({
            organizationId: organization.id,
            data: {
              name: organization.name,
              plan: value as Plan,
            },
          })
        }
      >
        <SelectTrigger className="w-32">
          <SelectValue />
        </SelectTrigger>

        <SelectContent>
          <SelectItem value="FREE">Free</SelectItem>
          <SelectItem value="PRO">Pro</SelectItem>
          <SelectItem value="ENTERPRISE">Enterprise</SelectItem>
        </SelectContent>
      </Select>

      <Button
        size="icon"
        variant="outline"
        aria-label="Manage subscription and billing"
        title="Subscription & Limits"
        onClick={() => {
          setSubPlan(organization.plan);
          setIsComplimentary(organization.subscriptionStatus === "COMPLIMENTARY");
          setComplimentaryExpiry(
            organization.complimentaryExpiresAt
              ? organization.complimentaryExpiresAt.slice(0, 10)
              : ""
          );
          setCustomMaxLeads(
            organization.customMaxLeads ? String(organization.customMaxLeads) : ""
          );
          setCustomMaxUsers(
            organization.customMaxUsers ? String(organization.customMaxUsers) : ""
          );
          setCustomFeatures(organization.customFeatures ?? null);
          setSubReason("");
          setSubOpen(true);
        }}
      >
        <CreditCard size={15} />
      </Button>

      <Button
        size="icon"
        variant="outline"
        aria-label="View organization details"
        onClick={() => setDetailOpen(true)}
      >
        <Eye size={15} />
      </Button>

      <Button
        size="icon"
        variant="outline"
        aria-label="Edit organization"
        onClick={() => {
          setEditName(organization.name);
          setEditPlan(organization.plan);
          setEditOpen(true);
        }}
      >
        <Pencil size={15} />
      </Button>

      <Button
        size="sm"
        variant={organization.isActive ? "destructive" : "default"}
        disabled={updateMutation.isPending || statusMutation.isPending}
        onClick={() =>
          statusMutation.mutate({
            organizationId: organization.id,
            isActive: !organization.isActive,
          })
        }
      >
        {organization.isActive ? "Suspend" : "Activate"}
      </Button>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Organization</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="text-sm font-medium">Organization Name</label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="mt-1.5"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Plan</label>
              <Select
                value={editPlan}
                onValueChange={(val) => setEditPlan(val as Plan)}
              >
                <SelectTrigger className="mt-1.5 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="FREE">Free</SelectItem>
                  <SelectItem value="PRO">Pro</SelectItem>
                  <SelectItem value="ENTERPRISE">Enterprise</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={editName.trim().length < 2 || updateMutation.isPending}
              onClick={handleEditSave}
            >
              {updateMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{organization.name}</DialogTitle>
          </DialogHeader>
          {detailLoading ? (
            <p className="py-4 text-sm text-muted-foreground">Loading...</p>
          ) : detail ? (
            <div className="space-y-4 text-sm">
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline">Slug: {detail.slug}</Badge>
                <Badge>{detail.plan}</Badge>
                <Badge variant={detail.isActive ? "default" : "destructive"}>
                  {detail.isActive ? "Active" : "Suspended"}
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border p-2.5 text-center">
                  <p className="text-xs text-muted-foreground">Users</p>
                  <p className="font-semibold">{detail._count.users}</p>
                </div>
                <div className="rounded-lg border p-2.5 text-center">
                  <p className="text-xs text-muted-foreground">Leads</p>
                  <p className="font-semibold">{detail._count.leads}</p>
                </div>
                <div className="rounded-lg border p-2.5 text-center">
                  <p className="text-xs text-muted-foreground">Follow-ups</p>
                  <p className="font-semibold">{detail._count.followUps}</p>
                </div>
                <div className="rounded-lg border p-2.5 text-center">
                  <p className="text-xs text-muted-foreground">Notifications</p>
                  <p className="font-semibold">{detail._count.notifications}</p>
                </div>
              </div>
              <div>
                <p className="mb-2 font-medium">Organization Users</p>
                <div className="max-h-48 space-y-2 overflow-y-auto">
                  {detail.users.map((u) => (
                    <div
                      key={u.id}
                      className="flex items-center justify-between rounded-lg border px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium">{u.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {u.email}
                        </p>
                      </div>
                      <Badge variant="secondary">{u.role}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={subOpen} onOpenChange={setSubOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Subscription & Entitlements — {organization.name}
            </DialogTitle>
          </DialogHeader>

          {subLoading ? (
            <p className="py-4 text-sm text-muted-foreground">
              Loading subscription details...
            </p>
          ) : subDetail ? (
            <div className="space-y-5 text-sm">
              <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/30 p-3 sm:grid-cols-4">
                <div>
                  <p className="text-xs text-muted-foreground">Effective Plan</p>
                  <p className="font-semibold">{subDetail.summary.effectivePlan}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Status</p>
                  <p className="font-semibold">
                    {subDetail.summary.subscriptionStatus}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Leads</p>
                  <p className="font-semibold">
                    {subDetail.summary.usage.leadsCount} /{" "}
                    {subDetail.summary.maxLeads ?? "∞"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Active Users</p>
                  <p className="font-semibold">
                    {subDetail.summary.usage.activeUsersCount} /{" "}
                    {subDetail.summary.maxActiveUsers ?? "∞"}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-medium">Assigned Plan</label>
                  <Select
                    value={subPlan}
                    onValueChange={(val) => setSubPlan(val as Plan)}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="FREE">Free</SelectItem>
                      <SelectItem value="PRO">Pro</SelectItem>
                      <SelectItem value="ENTERPRISE">Enterprise</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-xs font-medium">
                    Complimentary Expiry (optional)
                  </label>
                  <Input
                    type="date"
                    value={complimentaryExpiry}
                    disabled={!isComplimentary}
                    onChange={(e) => setComplimentaryExpiry(e.target.value)}
                    className="mt-1"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 font-medium">
                <input
                  type="checkbox"
                  checked={isComplimentary}
                  disabled={subPlan === "FREE"}
                  onChange={(e) => setIsComplimentary(e.target.checked)}
                />
                Grant Complimentary Access (requires no Razorpay payment)
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-medium">
                    Custom Max Leads (empty = plan default)
                  </label>
                  <Input
                    type="number"
                    min={1}
                    value={customMaxLeads}
                    onChange={(e) => setCustomMaxLeads(e.target.value)}
                    placeholder="Default limit"
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium">
                    Custom Max Active Users (empty = plan default)
                  </label>
                  <Input
                    type="number"
                    min={1}
                    value={customMaxUsers}
                    onChange={(e) => setCustomMaxUsers(e.target.value)}
                    placeholder="Default limit"
                    className="mt-1"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-medium">
                    Custom Feature Overrides (Super Admin / Enterprise)
                  </label>
                  {customFeatures && (
                    <button
                      type="button"
                      className="text-xs text-primary hover:underline"
                      onClick={() => setCustomFeatures(null)}
                    >
                      Reset to plan defaults
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1.5 rounded-lg border p-2.5 text-xs sm:grid-cols-3">
                  {ALL_SUBSCRIPTION_FEATURE_OPTIONS.map((opt) => {
                    const activeList =
                      customFeatures ?? subDetail.summary.features;
                    const checked = activeList.includes(opt.key);
                    return (
                      <label key={opt.key} className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const base =
                              customFeatures ?? [...subDetail.summary.features];
                            const next = e.target.checked
                              ? Array.from(new Set([...base, opt.key]))
                              : base.filter((f) => f !== opt.key);
                            setCustomFeatures(next);
                          }}
                        />
                        <span>{opt.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-xs font-medium">Audit Reason</label>
                <Input
                  value={subReason}
                  onChange={(e) => setSubReason(e.target.value)}
                  placeholder="Reason for plan/quota update"
                  className="mt-1"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="mb-1.5 text-xs font-semibold uppercase text-muted-foreground">
                    Recent Payments ({subDetail.payments.length})
                  </p>
                  <div className="max-h-32 space-y-1.5 overflow-y-auto text-xs">
                    {subDetail.payments.length === 0 ? (
                      <p className="text-muted-foreground">No payments recorded.</p>
                    ) : (
                      subDetail.payments.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between rounded border px-2 py-1.5"
                        >
                          <span>
                            {p.plan} · ₹{p.amount}
                          </span>
                          <Badge variant="outline">{p.status}</Badge>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 text-xs font-semibold uppercase text-muted-foreground">
                    Subscription Audit Trail ({subDetail.auditLogs.length})
                  </p>
                  <div className="max-h-32 space-y-1.5 overflow-y-auto text-xs">
                    {subDetail.auditLogs.length === 0 ? (
                      <p className="text-muted-foreground">No audit events yet.</p>
                    ) : (
                      subDetail.auditLogs.map((log) => (
                        <div key={log.id} className="rounded border px-2 py-1.5">
                          <p className="font-medium">
                            {log.action.replace(/_/g, " ")} ({log.previousPlan || "—"} →{" "}
                            {log.newPlan || "—"})
                          </p>
                          {log.reason && (
                            <p className="text-muted-foreground">{log.reason}</p>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setSubOpen(false)}
            >
              Close
            </Button>
            <Button
              type="button"
              disabled={subMutation.isPending || !subDetail}
              onClick={() =>
                subMutation.mutate({
                  plan: subPlan,
                  isComplimentary: subPlan === "FREE" ? false : isComplimentary,
                  complimentaryExpiresAt:
                    subPlan !== "FREE" && isComplimentary && complimentaryExpiry
                      ? new Date(`${complimentaryExpiry}T23:59:59.000Z`).toISOString()
                      : null,
                  customMaxLeads: customMaxLeads
                    ? Number(customMaxLeads)
                    : null,
                  customMaxUsers: customMaxUsers
                    ? Number(customMaxUsers)
                    : null,
                  customFeatures,
                  reason: subReason.trim() || undefined,
                })
              }
            >
              {subMutation.isPending ? "Saving..." : "Save Subscription"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
