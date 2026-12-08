import { api } from "@/services/api";

export type AdmissionPaymentStatus =
  | "PENDING"
  | "PARTIAL"
  | "PAID"
  | "WAIVED"
  | "REFUNDED";

export type PaymentMethod =
  | "CASH"
  | "UPI"
  | "BANK_TRANSFER"
  | "CARD"
  | "CHEQUE"
  | "ONLINE";

export interface AdmissionPayment {
  id: string;
  organizationId: string;
  leadId: string;
  amount: number;
  currency: string;
  status: AdmissionPaymentStatus;
  method: PaymentMethod;
  referenceNumber: string | null;
  notes: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
  recordedBy?: {
    id: string;
    name: string;
    role: string;
  } | null;
}

export interface LeadPaymentsResponse {
  payments: AdmissionPayment[];
  summary: {
    totalPaid: number;
    totalPending: number;
    paymentCount: number;
  };
}

export async function getLeadPayments(leadId: string): Promise<LeadPaymentsResponse> {
  const res = await api.get(`/leads/${leadId}/payments`);
  return res.data.data;
}

export async function createLeadPayment(
  leadId: string,
  data: {
    amount: number;
    currency?: string;
    status: AdmissionPaymentStatus;
    method: PaymentMethod;
    referenceNumber?: string;
    notes?: string;
    markAdmissionDone?: boolean;
  }
): Promise<AdmissionPayment> {
  const res = await api.post(`/leads/${leadId}/payments`, data);
  return res.data.data;
}

export async function updateLeadPayment(
  leadId: string,
  paymentId: string,
  data: {
    status?: AdmissionPaymentStatus;
    method?: PaymentMethod;
    referenceNumber?: string;
    notes?: string;
    markAdmissionDone?: boolean;
  }
): Promise<AdmissionPayment> {
  const res = await api.patch(`/leads/${leadId}/payments/${paymentId}`, data);
  return res.data.data;
}
