import { CreditCard, Plus } from "lucide-react";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import { useAuthStore } from "@/store/auth.store";
import { getApiErrorMessage } from "@/utils/apiError";
import {
  type AdmissionPaymentStatus,
  type PaymentMethod,
  createLeadPayment,
  getLeadPayments,
  updateLeadPayment,
} from "../api/payments";

interface Props {
  leadId: string;
  leadStage: string;
}

export default function AdmissionPaymentsCard({ leadId, leadStage }: Props) {
  const user = useAuthStore((s) => s.user);
  const canEdit = user?.role === "ADMIN" || user?.role === "COUNSELOR";
  const queryClient = useQueryClient();

  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState<AdmissionPaymentStatus>("PAID");
  const [method, setMethod] = useState<PaymentMethod>("UPI");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [markAdmissionDone, setMarkAdmissionDone] = useState(true);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["lead-payments", leadId],
    queryFn: () => getLeadPayments(leadId),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createLeadPayment(leadId, {
        amount: Number(amount),
        currency: "INR",
        status,
        method,
        referenceNumber: referenceNumber.trim() || undefined,
        notes: notes.trim() || undefined,
        markAdmissionDone: status === "PAID" ? markAdmissionDone : false,
      }),
    onSuccess: () => {
      toast.success("Admission payment recorded");
      queryClient.invalidateQueries({ queryKey: ["lead-payments", leadId] });
      queryClient.invalidateQueries({ queryKey: ["lead", leadId] });
      queryClient.invalidateQueries({ queryKey: ["lead-activities", leadId] });
      setOpen(false);
      setAmount("");
      setReferenceNumber("");
      setNotes("");
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "Failed to record payment"));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      paymentId,
      nextStatus,
    }: {
      paymentId: string;
      nextStatus: AdmissionPaymentStatus;
    }) =>
      updateLeadPayment(leadId, paymentId, {
        status: nextStatus,
        markAdmissionDone:
          nextStatus === "PAID" && leadStage !== "ADMISSION_DONE",
      }),
    onSuccess: () => {
      toast.success("Payment status updated");
      queryClient.invalidateQueries({ queryKey: ["lead-payments", leadId] });
      queryClient.invalidateQueries({ queryKey: ["lead", leadId] });
      queryClient.invalidateQueries({ queryKey: ["lead-activities", leadId] });
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "Failed to update payment"));
    },
  });

  const payments = data?.payments ?? [];
  const summary = data?.summary ?? {
    totalPaid: 0,
    totalPending: 0,
    paymentCount: 0,
  };

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <CreditCard size={18} />
            Admission Payments
          </CardTitle>
          <CardDescription>
            Track admission fees, receipts, and payment confirmation.
          </CardDescription>
        </div>

        {canEdit && (
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus size={15} className="mr-1.5" />
            Record Payment
          </Button>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border/70 bg-muted/25 px-4 py-3">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              Total Paid
            </p>
            <p className="mt-1 text-lg font-semibold">
              INR {summary.totalPaid.toLocaleString()}
            </p>
          </div>
          <div className="rounded-xl border border-border/70 bg-muted/25 px-4 py-3">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              Pending Dues
            </p>
            <p className="mt-1 text-lg font-semibold">
              INR {summary.totalPending.toLocaleString()}
            </p>
          </div>
          <div className="rounded-xl border border-border/70 bg-muted/25 px-4 py-3">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              Entries
            </p>
            <p className="mt-1 text-lg font-semibold">{summary.paymentCount}</p>
          </div>
        </div>

        {isLoading && (
          <p className="text-sm text-muted-foreground">Loading payments...</p>
        )}

        {isError && (
          <p className="text-sm text-destructive">
            Unable to load admission payment records.
          </p>
        )}

        {!isLoading && !isError && payments.length === 0 && (
          <p className="rounded-xl border border-dashed border-border/70 px-4 py-6 text-center text-sm text-muted-foreground">
            No admission payments recorded yet.
          </p>
        )}

        {!isLoading && !isError && payments.length > 0 && (
          <div className="space-y-2.5">
            {payments.map((payment) => (
              <div
                key={payment.id}
                className="flex flex-col gap-3 rounded-xl border border-border/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">
                      {payment.currency} {payment.amount.toLocaleString()}
                    </span>
                    <Badge
                      variant={
                        payment.status === "PAID"
                          ? "default"
                          : payment.status === "PENDING"
                            ? "destructive"
                            : "secondary"
                      }
                    >
                      {payment.status}
                    </Badge>
                    <Badge variant="outline">{payment.method.replace(/_/g, " ")}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {payment.referenceNumber
                      ? `Ref: ${payment.referenceNumber} • `
                      : ""}
                    {payment.paidAt
                      ? `Paid ${new Date(payment.paidAt).toLocaleString()}`
                      : `Logged ${new Date(payment.createdAt).toLocaleString()}`}
                    {payment.recordedBy?.name ? ` • By ${payment.recordedBy.name}` : ""}
                  </p>
                  {payment.notes && (
                    <p className="text-xs text-muted-foreground">{payment.notes}</p>
                  )}
                </div>

                {canEdit && (
                  <Select
                    value={payment.status}
                    disabled={updateMutation.isPending}
                    onValueChange={(nextStatus) =>
                      updateMutation.mutate({
                        paymentId: payment.id,
                        nextStatus: nextStatus as AdmissionPaymentStatus,
                      })
                    }
                  >
                    <SelectTrigger className="h-8 w-36 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PENDING">PENDING</SelectItem>
                      <SelectItem value="PARTIAL">PARTIAL</SelectItem>
                      <SelectItem value="PAID">PAID</SelectItem>
                      <SelectItem value="WAIVED">WAIVED</SelectItem>
                      <SelectItem value="REFUNDED">REFUNDED</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Admission Payment</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-sm font-medium">Amount (INR)</label>
                <Input
                  type="number"
                  min="1"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="25000"
                  className="mt-1.5"
                />
              </div>
              <div>
                <label className="text-sm font-medium">Status</label>
                <Select
                  value={status}
                  onValueChange={(v) => setStatus(v as AdmissionPaymentStatus)}
                >
                  <SelectTrigger className="mt-1.5 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PAID">PAID</SelectItem>
                    <SelectItem value="PARTIAL">PARTIAL</SelectItem>
                    <SelectItem value="PENDING">PENDING</SelectItem>
                    <SelectItem value="WAIVED">WAIVED</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-sm font-medium">Method</label>
                <Select
                  value={method}
                  onValueChange={(v) => setMethod(v as PaymentMethod)}
                >
                  <SelectTrigger className="mt-1.5 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="UPI">UPI</SelectItem>
                    <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                    <SelectItem value="CARD">Card</SelectItem>
                    <SelectItem value="CASH">Cash</SelectItem>
                    <SelectItem value="CHEQUE">Cheque</SelectItem>
                    <SelectItem value="ONLINE">Online</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium">Receipt / Reference</label>
                <Input
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  placeholder="TXN-2026-001"
                  className="mt-1.5"
                />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium">Notes</label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Semester 1 admission fee"
                className="mt-1.5"
              />
            </div>

            {status === "PAID" && leadStage !== "ADMISSION_DONE" && (
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={markAdmissionDone}
                  onChange={(e) => setMarkAdmissionDone(e.target.checked)}
                />
                Move lead to ADMISSION DONE upon payment
              </label>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={
                !Number(amount) || Number(amount) <= 0 || createMutation.isPending
              }
              onClick={() => createMutation.mutate()}
            >
              {createMutation.isPending ? "Saving..." : "Save Payment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
