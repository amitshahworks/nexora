import { api } from "@/services/api";
import type {
  CheckoutOrderResponse,
  OrganizationSubscriptionSummary,
  PublicPlansResponse,
  SubscriptionPaymentRecord,
} from "../types/subscription.types";

export const subscriptionService = {
  async getPublicPlans(): Promise<PublicPlansResponse> {
    const res = await api.get("/subscriptions/plans");
    return res.data.data;
  },

  async getCurrentSubscription(): Promise<OrganizationSubscriptionSummary> {
    const res = await api.get("/subscriptions/current");
    return res.data.data;
  },

  async createCheckoutOrder(plan: "PRO" | "ENTERPRISE"): Promise<CheckoutOrderResponse> {
    const res = await api.post("/subscriptions/checkout/order", { plan });
    return res.data.data;
  },

  async verifyCheckoutPayment(payload: {
    orderId: string;
    paymentId: string;
    signature: string;
  }): Promise<OrganizationSubscriptionSummary> {
    const res = await api.post("/subscriptions/checkout/verify", payload);
    return res.data.data;
  },

  async cancelSubscription(
    immediate = false
  ): Promise<OrganizationSubscriptionSummary> {
    const res = await api.post("/subscriptions/cancel", { immediate });
    return res.data.data;
  },

  async getPaymentHistory(): Promise<SubscriptionPaymentRecord[]> {
    const res = await api.get("/subscriptions/payments");
    return res.data.data;
  },
};
