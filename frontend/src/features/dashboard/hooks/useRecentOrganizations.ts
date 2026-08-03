/**
 * Fetches recently created organizations for the Super Admin dashboard.
 */

import {
  useQuery,
} from "@tanstack/react-query";

import type {
  Organization,
} from "@/features/organizations/types/organization.types";

import {
  getRecentOrganizations,
} from "../api/getRecentOrganizations";

export function useRecentOrganizations() {
  return useQuery<
    Organization[],
    Error
  >({
    queryKey: [
      "platform-dashboard",
      "recent-organizations",
    ],

    queryFn:
      getRecentOrganizations,
  });
}