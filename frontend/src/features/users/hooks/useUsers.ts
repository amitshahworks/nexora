import {
  useQuery,
} from "@tanstack/react-query";

import {
  getUsers,
} from "../api/getUsers";

import type {
  User,
} from "../types/user.types";

interface Props {
  page?: number;
  limit?: number;
  search?: string;
}

export function useUsers(
  params: Props = {}
) {
  return useQuery<User[]>({
    queryKey: [
      "users",
      params.page,
      params.limit,
      params.search,
    ],

    queryFn: async () => {
      const res =
        await getUsers(params);

      return res.data.data.users;
    },
  });
}