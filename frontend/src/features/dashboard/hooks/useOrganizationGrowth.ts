/**
 * Fetches organization growth analytics for the Super Admin dashboard.
 */

import { useQuery } from "@tanstack/react-query";

import {
  getOrganizationGrowth,
  type OrganizationGrowth,
} from "../api/getOrganizationGrowth";

export function useOrganizationGrowth(
  months = 6
) {
  return useQuery<
    OrganizationGrowth[],
    Error
  >({
    queryKey: [
      "platform-dashboard",
      "organization-growth",
      months,
    ],

    queryFn: () =>
      getOrganizationGrowth(
        months
      ),
  });
}