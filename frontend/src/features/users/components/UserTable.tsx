import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import UserActions from "./UserActions";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { useAuthStore } from "@/store/auth.store";
import { useUsers } from "../hooks/useUsers";

import type { UserRole } from "../types/user.types";

interface Props {
  search: string;
  setSearch: (value: string) => void;
  role: UserRole | "";
  setRole: (value: UserRole | "") => void;
  page: number;
  setPage: (value: number) => void;
}

export default function UserTable({
  search,
  setSearch,
  role,
  setRole,
  page,
  setPage,
}: Props) {
  const currentUser = useAuthStore((state) => state.user);
  const isSuperAdmin = currentUser?.role === "SUPER_ADMIN";

  const { data, isLoading, error } = useUsers({
    page,
    limit: 10,
    search,
    role,
  });

  const users = data?.users ?? [];
  const pagination = data?.pagination;

  return (
    <Card>
      <CardContent className="space-y-4 p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search users..."
            className="md:max-w-sm"
          />

          <Select
            value={role || "ALL"}
            onValueChange={(value) => {
              setRole(value === "ALL" ? "" : (value as UserRole));
              setPage(1);
            }}
          >
            <SelectTrigger className="md:w-48">
              <SelectValue placeholder="Filter role" />
            </SelectTrigger>

            <SelectContent>
              <SelectItem value="ALL">All roles</SelectItem>
              {isSuperAdmin && (
                <>
                  <SelectItem value="SUPER_ADMIN">Super Admin</SelectItem>
                  <SelectItem value="ADMIN">Admin</SelectItem>
                </>
              )}
              <SelectItem value="COUNSELOR">Counselor</SelectItem>
              <SelectItem value="VIEWER">Viewer</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <div className="p-6 text-muted-foreground">
            Loading users...
          </div>
        ) : error ? (
          <div className="p-6 text-red-500">
            Failed to load users.
          </div>
        ) : users.length === 0 ? (
          <div className="p-10 text-center text-muted-foreground">
            No users found.
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>

                  {isSuperAdmin && (
                    <TableHead>Organization</TableHead>
                  )}

                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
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

                    <TableCell>{user.email}</TableCell>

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
                        {user.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>

                    <TableCell>
                      {new Date(user.createdAt).toLocaleDateString()}
                    </TableCell>

                    <TableCell className="text-right">
                      {currentUser?.id === user.id ? (
                        <span className="text-sm text-muted-foreground">
                          Current user
                        </span>
                      ) : (
                        <UserActions user={user} />
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {pagination && (
              <div className="flex items-center justify-between border-t pt-4">
                <p className="text-sm text-muted-foreground">
                  Page {pagination.page} of {pagination.totalPages || 1}
                </p>

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage(page - 1)}
                  >
                    Previous
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= pagination.totalPages}
                    onClick={() => setPage(page + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}