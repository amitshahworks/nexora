import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Check,
  CreditCard,
  FileText,
  Receipt,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import PageHeader from "@/components/common/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getApiErrorMessage } from "@/utils/apiError";
import {
  useCurrentSubscription,
  usePublicPlans,
} from "../hooks/useSubscription";
import { subscriptionService } from "../services/subscription.service";
import type {
  CheckoutOrderResponse,
  SubscriptionPaymentRecord,
} from "../types/subscription.types";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  if (window.Razorpay) {
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function formatInr(amount: number | string) {
  const num = Number(amount);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number.isFinite(num) ? num : 0);
}

function UsageBar({
  label,
  current,
  limit,
}: {
  label: string;
  current: number;
  limit: number | null;
}) {
  const pct =
    limit && limit > 0 ? Math.min(100, Math.round((current / limit) * 100)) : 0;
  const overLimit = limit !== null && current > limit;

  return (
    <div className="space-y-2 rounded-xl border bg-background/50 p-4">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className={overLimit ? "font-semibold text-destructive" : "text-muted-foreground"}>
          {current.toLocaleString("en-IN")} /{" "}
          {limit === null ? "Unlimited" : limit.toLocaleString("en-IN")}
        </span>
      </div>
      {limit !== null && (
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={
              overLimit
                ? "h-full bg-destructive transition-all"
                : pct >= 85
                  ? "h-full bg-amber-500 transition-all"
                  : "h-full bg-primary transition-all"
            }
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
    </div>
  );
}

export default function BillingPage() {
  const queryClient = useQueryClient();
  const { data: summary, isLoading: summaryLoading } = useCurrentSubscription();
  const { data: catalog } = usePublicPlans();
  const { data: payments = [], isLoading: paymentsLoading } = useQuery({
    queryKey: ["subscription-payments"],
    queryFn: subscriptionService.getPaymentHistory,
    retry: false,
  });

  const [downgradeOpen, setDowngradeOpen] = useState(false);
  const [selectedReceipt, setSelectedReceipt] =
    useState<SubscriptionPaymentRecord | null>(null);
  const [checkoutBusyPlan, setCheckoutBusyPlan] = useState<string | null>(null);

  const refreshSubscriptionData = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["current-subscription"] }),
      queryClient.invalidateQueries({ queryKey: ["subscription-payments"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard-sources"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard-counselors"] }),
    ]);
  };

  const cancelMutation = useMutation({
    mutationFn: (immediate: boolean) =>
      subscriptionService.cancelSubscription(immediate),
    onSuccess: async (_data, immediate) => {
      toast.success(
        immediate
          ? "Downgraded to FREE plan. Existing leads and data were preserved."
          : "Subscription cancellation scheduled for end of billing period."
      );
      setDowngradeOpen(false);
      await refreshSubscriptionData();
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "Failed to update subscription"));
    },
  });

  async function handleStartCheckout(plan: "PRO" | "ENTERPRISE") {
    setCheckoutBusyPlan(plan);
    try {
      const order: CheckoutOrderResponse =
        await subscriptionService.createCheckoutOrder(plan);

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        toast.error(
          "Unable to load Razorpay Checkout script. Check your network connection."
        );
        return;
      }

      const rzp = new window.Razorpay({
        key: order.razorpayKeyId,
        amount: order.amountInPaise,
        currency: order.currency,
        name: "NEXORA CRM",
        description: `${order.plan} Plan (Monthly)`,
        order_id: order.orderId,
        prefill: order.prefill,
        theme: { color: "#2563eb" },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            await subscriptionService.verifyCheckoutPayment({
              orderId: response.razorpay_order_id,
              paymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
            });
            toast.success(`${order.plan} subscription activated!`);
            await refreshSubscriptionData();
          } catch (verifyErr) {
            toast.error(
              getApiErrorMessage(verifyErr, "Payment verification failed")
            );
          }
        },
      });

      rzp.open();
    } catch (err) {
      toast.error(
        getApiErrorMessage(err, "Unable to initiate subscription checkout")
      );
    } finally {
      setCheckoutBusyPlan(null);
    }
  }

  if (summaryLoading) {
    return (
      <div className="p-6 text-sm text-muted-foreground">
        Loading subscription and billing details...
      </div>
    );
  }

  if (!summary) {
    return (
      <Card className="p-6 text-sm text-destructive">
        Unable to load organization billing summary.
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageHeader
          title="Subscription & Billing"
          description="Manage your NEXORA plan, seat and lead quotas, and payment receipts"
        />

        <Button asChild variant="outline" size="sm">
          <Link to="/pricing">View Public Pricing</Link>
        </Button>
      </div>

      {summary.notifications.map((note) => (
        <div
          key={note.type}
          className={
            note.severity === "error"
              ? "flex items-start gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm"
              : "flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm"
          }
        >
          <AlertTriangle
            size={18}
            className={
              note.severity === "error"
                ? "mt-0.5 shrink-0 text-destructive"
                : "mt-0.5 shrink-0 text-amber-600"
            }
          />
          <div>
            <p className="font-semibold">{note.title}</p>
            <p className="mt-0.5 text-muted-foreground">{note.message}</p>
          </div>
        </div>
      ))}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="space-y-4 p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Current Organization Plan
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-bold">{summary.planDefinition.name}</h2>
                <Badge>{summary.effectivePlan}</Badge>
                <Badge variant="outline">
                  {summary.subscriptionStatus.replace(/_/g, " ")}
                </Badge>
                <Badge variant="secondary">
                  {summary.subscriptionManagement.replace(/_/g, " ")}
                </Badge>
              </div>
            </div>

            {summary.effectivePlan !== "FREE" && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDowngradeOpen(true)}
              >
                Cancel / Downgrade
              </Button>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <UsageBar
              label="CRM Leads Used"
              current={summary.usage.leadsCount}
              limit={summary.maxLeads}
            />
            <UsageBar
              label="Active Team Members"
              current={summary.usage.activeUsersCount}
              limit={summary.maxActiveUsers}
            />
          </div>

          <div className="grid gap-3 rounded-xl border bg-muted/30 p-4 text-xs text-muted-foreground sm:grid-cols-3">
            <div>
              <p className="font-medium text-foreground">Current Period Start</p>
              <p className="mt-0.5">
                {summary.currentPeriodStart
                  ? new Date(summary.currentPeriodStart).toLocaleDateString()
                  : "—"}
              </p>
            </div>
            <div>
              <p className="font-medium text-foreground">
                {summary.subscriptionStatus === "COMPLIMENTARY"
                  ? "Complimentary Expiry"
                  : "Current Period End"}
              </p>
              <p className="mt-0.5">
                {summary.subscriptionStatus === "COMPLIMENTARY"
                  ? summary.complimentaryExpiresAt
                    ? new Date(summary.complimentaryExpiresAt).toLocaleDateString()
                    : "No expiry set"
                  : summary.currentPeriodEnd
                    ? new Date(summary.currentPeriodEnd).toLocaleDateString()
                    : "Ongoing"}
              </p>
            </div>
            <div>
              <p className="font-medium text-foreground">Gateway Mode</p>
              <p className="mt-0.5">
                {summary.billingConfigured
                  ? `Razorpay ${summary.billingMode}`
                  : "Gateway Not Configured"}
              </p>
            </div>
          </div>
        </Card>

        <Card className="space-y-3 p-6">
          <div className="flex items-center gap-2 font-semibold">
            <CreditCard size={18} className="text-primary" />
            <span>Billing Policy</span>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {summary.recurringLimitationNote}
          </p>
          {!summary.billingConfigured && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
              <strong>Online subscription payments are currently unavailable.</strong>{" "}
              Online checkout is disabled until payment gateway credentials are configured.
              Free, Pro, and Enterprise plans remain active, and Super Admin can assign or
              grant complimentary plans manually.
            </div>
          )}
          {summary.billingConfigured && !summary.commercialSelfServeAllowedInEnv && (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
              <ShieldAlert size={16} className="mt-0.5 shrink-0" />
              <span>
                Test-mode Razorpay keys are blocked from activating commercial
                subscriptions in production. Live Razorpay keys are required.
              </span>
            </div>
          )}
        </Card>
      </div>

      {catalog && (
        <div className="grid gap-6 md:grid-cols-3">
          {catalog.plans.map((plan) => {
            const isCurrent = summary.effectivePlan === plan.plan;
            const canCheckout =
              plan.selfServeUpgradeable &&
              !isCurrent &&
              summary.billingConfigured &&
              summary.commercialSelfServeAllowedInEnv;

            return (
              <Card
                key={plan.plan}
                className={
                  isCurrent ? "border-primary p-6 shadow-md" : "flex flex-col justify-between p-6"
                }
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold">{plan.name}</h3>
                    {isCurrent && <Badge>Current Plan</Badge>}
                  </div>
                  <p className="mt-2 text-2xl font-bold">
                    {formatInr(plan.monthlyPriceInr)}
                    <span className="text-xs font-normal text-muted-foreground">
                      {plan.monthlyPriceInr > 0 ? " / month" : ""}
                    </span>
                  </p>
                  <ul className="mt-4 space-y-2 text-xs text-muted-foreground">
                    {plan.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2">
                        <Check size={14} className="mt-0.5 shrink-0 text-primary" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-5">
                  {isCurrent ? (
                    <Button disabled className="w-full" variant="outline">
                      Active
                    </Button>
                  ) : plan.plan === "FREE" ? (
                    <Button
                      className="w-full"
                      variant="outline"
                      onClick={() => setDowngradeOpen(true)}
                    >
                      Downgrade to Free
                    </Button>
                  ) : (
                    <Button
                      className="w-full gap-1.5"
                      disabled={!canCheckout || checkoutBusyPlan === plan.plan}
                      onClick={() =>
                        handleStartCheckout(plan.plan as "PRO" | "ENTERPRISE")
                      }
                    >
                      <Sparkles size={15} />
                      {checkoutBusyPlan === plan.plan
                        ? "Preparing Checkout..."
                        : !summary.billingConfigured ||
                            !summary.commercialSelfServeAllowedInEnv
                          ? "Online Checkout Unavailable"
                          : `Upgrade to ${plan.name}`}
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Card className="p-6">
        <div className="mb-4 flex items-center gap-2">
          <Receipt size={18} className="text-primary" />
          <h3 className="text-lg font-semibold">Subscription Payment History</h3>
        </div>

        {paymentsLoading ? (
          <p className="text-sm text-muted-foreground">Loading payments...</p>
        ) : payments.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No subscription payment records yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="py-2.5 pr-4 font-medium">Receipt</th>
                  <th className="px-4 py-2.5 font-medium">Plan</th>
                  <th className="px-4 py-2.5 font-medium">Amount</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Mode</th>
                  <th className="px-4 py-2.5 font-medium">Date</th>
                  <th className="pl-4 py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((payment) => (
                  <tr key={payment.id} className="border-b last:border-b-0">
                    <td className="py-3 pr-4 font-mono text-xs">
                      {payment.receiptNumber}
                    </td>
                    <td className="px-4 py-3 font-medium">{payment.plan}</td>
                    <td className="px-4 py-3">{formatInr(payment.amount)}</td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          payment.status === "CAPTURED"
                            ? "default"
                            : payment.status === "FAILED"
                              ? "destructive"
                              : "secondary"
                        }
                      >
                        {payment.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline">{payment.mode}</Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {new Date(payment.createdAt).toLocaleDateString()}
                    </td>
                    <td className="pl-4 py-3 text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setSelectedReceipt(payment)}
                      >
                        <FileText size={14} className="mr-1.5" />
                        Receipt
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog open={downgradeOpen} onOpenChange={setDowngradeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel or Downgrade Subscription</DialogTitle>
            <DialogDescription>
              All existing leads, documents, notes, follow-ups, and admission
              payment records are safely preserved. If usage exceeds Free plan
              limits, existing data remains readable until you upgrade.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <Button
              variant="outline"
              onClick={() => setDowngradeOpen(false)}
              disabled={cancelMutation.isPending}
            >
              Keep Current Plan
            </Button>
            {summary.currentPeriodEnd && (
              <Button
                variant="secondary"
                disabled={cancelMutation.isPending}
                onClick={() => cancelMutation.mutate(false)}
              >
                Cancel at Period End
              </Button>
            )}
            <Button
              variant="destructive"
              disabled={cancelMutation.isPending}
              onClick={() => cancelMutation.mutate(true)}
            >
              Downgrade to Free Now
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(selectedReceipt)}
        onOpenChange={(open) => {
          if (!open) setSelectedReceipt(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Subscription Payment Receipt</DialogTitle>
          </DialogHeader>
          {selectedReceipt && (
            <div className="space-y-3 rounded-xl border p-4 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Receipt Number</span>
                <span className="font-mono font-medium">
                  {selectedReceipt.receiptNumber}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Organization</span>
                <span className="font-medium">{summary.organizationName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Plan</span>
                <span>{selectedReceipt.plan} (Monthly)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Amount</span>
                <span className="font-semibold">
                  {formatInr(selectedReceipt.amount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Status</span>
                <Badge>{selectedReceipt.status}</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Gateway Order ID</span>
                <span className="font-mono text-xs">
                  {selectedReceipt.gatewayOrderId}
                </span>
              </div>
              {selectedReceipt.gatewayPaymentId && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    Gateway Payment ID
                  </span>
                  <span className="font-mono text-xs">
                    {selectedReceipt.gatewayPaymentId}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">Date</span>
                <span>
                  {new Date(selectedReceipt.createdAt).toLocaleString()}
                </span>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => window.print()}>
              Print Receipt
            </Button>
            <Button onClick={() => setSelectedReceipt(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
