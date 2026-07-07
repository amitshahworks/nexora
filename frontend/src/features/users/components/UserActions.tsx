import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { useUpdateUserRole } from "../hooks/useUpdateUserRole";
import { useUpdateUserStatus } from "../hooks/useUpdateUserStatus";

import type {
  User,
  UserRole,
} from "../types/user.types";

interface Props {
  user: User;
}

export default function UserActions({
  user,
}: Props) {
  const roleMutation =
    useUpdateUserRole();

  const statusMutation =
    useUpdateUserStatus();

  return (
    <div className="flex items-center justify-end gap-2">
      <Select
        value={user.role}
        onValueChange={(value) =>
          roleMutation.mutate({
            userId: user.id,
            role: value as UserRole,
          })
        }
      >
        <SelectTrigger className="w-36">
          <SelectValue />
        </SelectTrigger>

        <SelectContent>
          <SelectItem value="COUNSELOR">
            Counselor
          </SelectItem>

          <SelectItem value="VIEWER">
            Viewer
          </SelectItem>
        </SelectContent>
      </Select>

      <Button
        size="sm"
        variant={
          user.isActive
            ? "destructive"
            : "default"
        }
        disabled={
          roleMutation.isPending ||
          statusMutation.isPending
        }
        onClick={() =>
          statusMutation.mutate({
            userId: user.id,
            isActive: !user.isActive,
          })
        }
      >
        {user.isActive
          ? "Deactivate"
          : "Activate"}
      </Button>
    </div>
  );
}