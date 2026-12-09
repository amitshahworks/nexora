import {
  Badge,
} from "@/components/ui/badge";

import {
  Button,
} from "@/components/ui/button";

import {
  Card,
  CardContent,
} from "@/components/ui/card";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import OrganizationActions from "./OrganizationActions";

import {
  useOrganizations,
} from "../hooks/useOrganizations";

import type {
  Plan,
} from "../types/organization.types";

interface Props {
  search: string;
  plan: Plan | "";
  isActive: string;
  page: number;
  setPage: (value: number) => void;
}

export default function OrganizationTable({
  search,
  plan,
  isActive,
  page,
  setPage,
}: Props) {
  const {
    data,
    isLoading,
    error,
  } = useOrganizations({
    page,
    limit: 10,
    search,
    plan,
    isActive,
  });

  const organizations =
    data?.organizations ?? [];

  const pagination =
    data?.pagination;

  return (
    <Card>
      <CardContent className="p-0">
        {isLoading ? (
          <div className="p-6 text-muted-foreground">
            Loading organizations...
          </div>
        ) : error ? (
          <div className="p-6 text-red-500">
            Failed to load organizations.
          </div>
        ) : organizations.length === 0 ? (
          <div className="p-10 text-center text-muted-foreground">
            No organizations found.
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>
                    Organization
                  </TableHead>

                  <TableHead>
                    Slug
                  </TableHead>

                  <TableHead>
                    Plan
                  </TableHead>

                  <TableHead>
                    Status
                  </TableHead>

                  <TableHead>
                    Users
                  </TableHead>

                  <TableHead>
                    Leads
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
                {organizations.map(
                  (organization) => (
                    <TableRow
                      key={
                        organization.id
                      }
                    >
                      <TableCell className="font-medium">
                        {organization.name}
                      </TableCell>

                      <TableCell className="text-muted-foreground">
                        {organization.slug}
                      </TableCell>

                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="secondary">
                            {organization.plan}
                          </Badge>
                          {organization.subscriptionStatus && (
                            <Badge variant="outline" className="text-[10px]">
                              {organization.subscriptionStatus.replace(/_/g, " ")}
                            </Badge>
                          )}
                        </div>
                      </TableCell>

                      <TableCell>
                        <Badge
                          variant={
                            organization.isActive
                              ? "default"
                              : "destructive"
                          }
                        >
                          {organization.isActive
                            ? "Active"
                            : "Suspended"}
                        </Badge>
                      </TableCell>

                      <TableCell>
                        {organization._count?.users ?? 0}
                      </TableCell>

                      <TableCell>
                        {organization._count?.leads ?? 0}
                      </TableCell>

                      <TableCell>
                        {new Date(
                          organization.createdAt
                        ).toLocaleDateString()}
                      </TableCell>

                      <TableCell className="text-right">
                        <OrganizationActions
                          organization={
                            organization
                          }
                        />
                      </TableCell>
                    </TableRow>
                  )
                )}
              </TableBody>
            </Table>

            {pagination && (
              <div className="flex items-center justify-between border-t p-4">
                <p className="text-sm text-muted-foreground">
                  Page {pagination.page} of{" "}
                  {pagination.totalPages || 1}
                </p>

                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={
                      page <= 1
                    }
                    onClick={() =>
                      setPage(page - 1)
                    }
                  >
                    Previous
                  </Button>

                  <Button
                    size="sm"
                    variant="outline"
                    disabled={
                      page >=
                      pagination.totalPages
                    }
                    onClick={() =>
                      setPage(page + 1)
                    }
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