import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuthStore } from "@/store/auth.store";
import { useUpdateUserRole } from "../hooks/useUpdateUserRole";
import { useUpdateUserStatus } from "../hooks/useUpdateUserStatus";
import type { User, UserRole } from "../types/user.types";

interface Props {
  user: User;
}

export default function UserActions({ user }: Props) {
  const currentUser = useAuthStore((state) => state.user);
  const isSuperAdmin = currentUser?.role === "SUPER_ADMIN";

  const roleMutation = useUpdateUserRole();
  const statusMutation = useUpdateUserStatus();

  const isTargetSuperAdmin = user.role === "SUPER_ADMIN";

  return (
    <div className="flex items-center justify-end gap-2">
      {isTargetSuperAdmin ? (
        <Badge variant="outline">Platform Role</Badge>
      ) : (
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
            {isSuperAdmin && <SelectItem value="ADMIN">Admin</SelectItem>}
            <SelectItem value="COUNSELOR">Counselor</SelectItem>
            <SelectItem value="VIEWER">Viewer</SelectItem>
          </SelectContent>
        </Select>
      )}

      <Button
        size="sm"
        variant={user.isActive ? "destructive" : "default"}
        disabled={roleMutation.isPending || statusMutation.isPending}
        onClick={() =>
          statusMutation.mutate({
            userId: user.id,
            isActive: !user.isActive,
          })
        }
      >
        {user.isActive ? "Deactivate" : "Activate"}
      </Button>
    </div>
  );
}
