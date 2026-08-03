/**
 * Fetches platform runtime health for the Super Admin dashboard.
 */

import {
  useQuery,
} from "@tanstack/react-query";

import type {
  PlatformHealth,
} from "../api/getPlatformHealth";

import {
  getPlatformHealth,
} from "../api/getPlatformHealth";

export function usePlatformHealth() {
  return useQuery<
    PlatformHealth,
    Error
  >({
    queryKey: [
      "platform-dashboard",
      "health",
    ],

    queryFn:
      getPlatformHealth,

    refetchInterval:
      60_000,
  });
}