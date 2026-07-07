import {
  useQuery,
} from "@tanstack/react-query";

import {
  getOrganizations,
  type GetOrganizationsParams,
} from "../api/getOrganizations";

export function useOrganizations(
  params: GetOrganizationsParams = {}
) {
  return useQuery({
    queryKey: [
      "organizations",
      params,
    ],

    queryFn: () =>
      getOrganizations(params),
  });
}