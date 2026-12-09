import { useQuery } from "@tanstack/react-query";
import { useAuthStore } from "@/store/auth.store";
import { subscriptionService } from "../services/subscription.service";
import type {
  OrganizationSubscriptionSummary,
  SubscriptionFeature,
} from "../types/subscription.types";

export function usePublicPlans() {
  return useQuery({
    queryKey: ["subscription-plans"],
    queryFn: subscriptionService.getPublicPlans,
    staleTime: 5 * 60 * 1000,
  });
}

export function useCurrentSubscription() {
  const user = useAuthStore((state) => state.user);
  const isTenantUser =
    Boolean(user) &&
    user?.role !== "SUPER_ADMIN" &&
    Boolean(user?.organizationId);

  return useQuery({
    queryKey: ["current-subscription", user?.organizationId],
    queryFn: subscriptionService.getCurrentSubscription,
    enabled: isTenantUser,
    staleTime: 60 * 1000,
    retry: false,
  });
}

export function hasSubscriptionFeature(
  subscription: OrganizationSubscriptionSummary | undefined,
  feature: SubscriptionFeature
): boolean {
  if (!subscription) {
    return true;
  }
  return subscription.features.includes(feature);
}
