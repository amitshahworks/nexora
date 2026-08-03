/**
 * Fetches recent platform activity for the Super Admin dashboard.
 */

import {
  useQuery,
} from "@tanstack/react-query";

import type {
  PlatformActivityItem,
} from "../api/getPlatformActivity";

import {
  getPlatformActivity,
} from "../api/getPlatformActivity";

export function usePlatformActivity() {
  return useQuery<
    PlatformActivityItem[],
    Error
  >({
    queryKey: [
      "platform-dashboard",
      "activity",
    ],

    queryFn:
      getPlatformActivity,
  });
}