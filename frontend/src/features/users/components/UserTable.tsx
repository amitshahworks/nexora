import {
  Badge,
} from "@/components/ui/badge";

import { useAuthStore } from "@/store/auth.store";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import {
  Card,
  CardContent,
} from "@/components/ui/card";

import {
  useUsers,
} from "../hooks/useUsers";


export default function UserTable() {

  const currentUser = useAuthStore((state) => state.user);

  const isSuperAdmin =
    currentUser?.role === "SUPER_ADMIN";

  const {
    data: users = [],
    isLoading,
    error,
  } = useUsers();

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          Loading users...
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="p-6 text-red-500">
          Failed to load users.
        </CardContent>
      </Card>
    );
  }

  if (users.length === 0) {
    return (
      <Card>
        <CardContent className="p-10 text-center text-muted-foreground">
          No users found.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>
                Name
              </TableHead>

              <TableHead>
                Email
              </TableHead>

              {isSuperAdmin && (
                <TableHead>
                  Organization
                </TableHead>
              )}

              <TableHead>
                Role
              </TableHead>

              <TableHead>
                Status
              </TableHead>

              <TableHead>
                Created
              </TableHead>

              <TableHead className="text-right">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {users.map((user) => (
              <TableRow key={user.id}>
                <TableCell className="font-medium">
                  {user.name}
                </TableCell>

                <TableCell>
                  {user.email}
                </TableCell>

                {isSuperAdmin && (
                  <TableCell>
                    {user.organization?.name ?? "-"}
                  </TableCell>
                )}

                <TableCell>
                  <Badge
                    variant={
                      user.role === "SUPER_ADMIN"
                      ? "destructive"
                      : user.role === "ADMIN"
                        ? "default"
                        : "secondary"
                    }
                  >
                    {user.role}
                  </Badge>
                </TableCell>

                <TableCell>
                  <Badge
                    variant={
                      user.isActive
                        ? "default"
                        : "destructive"
                    }
                  >
                    {user.isActive
                      ? "Active"
                      : "Inactive"}
                  </Badge>
                </TableCell>

                <TableCell>
                  {new Date(
                    user.createdAt
                  ).toLocaleDateString()}
                </TableCell>

                <TableCell className="text-right">
                  Coming Soon
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}