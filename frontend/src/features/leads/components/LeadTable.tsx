import {
  Eye,
} from "lucide-react";

import {
  useNavigate,
} from "react-router-dom";

import {
  Button,
} from "@/components/ui/button";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { useAuthStore } from "@/store/auth.store";
import DeleteLeadDialog
  from "./DeleteLeadDialog";

import EditLeadDialog
  from "./EditLeadDialog";

import LeadCard
  from "./LeadCard";

import {
  useLeads,
} from "../hooks/useLeads";

import type {
  Lead,
  LeadStage,
  LeadStatus,
} from "../types/lead.types";

interface Props {
  search: string;
  status: LeadStatus | "";
  stage: LeadStage | "";
  page: number;

  setPage: React.Dispatch<
    React.SetStateAction<number>
  >;
}

export default function LeadTable({
  search,
  status,
  stage,
  page,
  setPage,
}: Props) {
  const navigate =
    useNavigate();

  const user = useAuthStore((state) => state.user);
  const canEdit = user?.role === "ADMIN" || user?.role === "COUNSELOR";
  const canDelete = user?.role === "ADMIN";

  const {
    data,
    isLoading,
    error,
  } = useLeads({
    page,
    limit: 10,
    search,
    status,
    stage,
  });

  const leads =
    data?.leads ?? [];

  const pagination =
    data?.pagination;

  if (isLoading) {
    return (
      <div className="p-6 text-sm text-muted-foreground">
        Loading leads...
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 text-sm text-destructive">
        Failed to load leads.
      </div>
    );
  }

  if (leads.length === 0) {
    return (
      <div className="p-8 text-center sm:p-10">
        <p className="font-medium">
          No leads found
        </p>

        <p className="mt-1 text-sm text-muted-foreground">
          Try changing your search or filters.
        </p>
      </div>
    );
  }

  return (
    <>
      {/* Mobile and tablet cards */}
      <div className="space-y-4 p-3 sm:p-4 lg:hidden">
        {leads.map(
          (lead: Lead) => (
            <LeadCard
              key={lead.id}
              lead={lead}
            />
          )
        )}
      </div>

      {/* Desktop table */}
      <div className="hidden w-full overflow-x-auto lg:block">
        <Table className="min-w-[1050px]">
          <TableHeader>
            <TableRow>
              <TableHead className="whitespace-nowrap">
                Name
              </TableHead>

              <TableHead className="whitespace-nowrap">
                Email
              </TableHead>

              <TableHead className="whitespace-nowrap">
                Phone
              </TableHead>

              <TableHead className="whitespace-nowrap">
                Source
              </TableHead>

              <TableHead className="whitespace-nowrap">
                Counselor
              </TableHead>

              <TableHead className="whitespace-nowrap">
                Status
              </TableHead>

              <TableHead className="whitespace-nowrap">
                Stage
              </TableHead>

              <TableHead className="whitespace-nowrap text-right">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {leads.map(
              (lead: Lead) => (
                <TableRow
                  key={lead.id}
                  tabIndex={0}
                  className="cursor-pointer"
                  onClick={() =>
                    navigate(
                      `/leads/${lead.id}`
                    )
                  }
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      navigate(`/leads/${lead.id}`);
                    }
                  }}
                >
                  <TableCell className="max-w-48 truncate font-medium">
                    {lead.name}
                  </TableCell>

                  <TableCell className="max-w-64 truncate">
                    {lead.email ||
                      "—"}
                  </TableCell>

                  <TableCell className="whitespace-nowrap">
                    {lead.phone}
                  </TableCell>

                  <TableCell className="max-w-40 truncate">
                    {lead.source ||
                      "—"}
                  </TableCell>

                  <TableCell className="max-w-48 truncate">
                    {lead.assignedTo
                      ?.name ??
                      "Unassigned"}
                  </TableCell>

                  <TableCell className="whitespace-nowrap">
                    {lead.status}
                  </TableCell>

                  <TableCell className="whitespace-nowrap">
                    {lead.stage}
                  </TableCell>

                  <TableCell>
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={(event) => {
                          event.stopPropagation();

                          navigate(
                            `/leads/${lead.id}`
                          );
                        }}
                      >
                        <Eye size={15} />
                        View
                      </Button>

                      {canEdit && (
                        <div
                          onClick={(event) =>
                            event.stopPropagation()
                          }
                        >
                          <EditLeadDialog
                            lead={lead}
                          />
                        </div>
                      )}

                      {canDelete && (
                        <div
                          onClick={(event) =>
                            event.stopPropagation()
                          }
                        >
                          <DeleteLeadDialog
                            leadId={
                              lead.id
                            }
                            leadName={
                              lead.name
                            }
                          />
                        </div>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              )
            )}
          </TableBody>
        </Table>
      </div>

      {pagination && (
        <div className="flex flex-col gap-3 border-t border-border/70 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-center text-sm text-muted-foreground sm:text-left">
            Page{" "}
            {pagination.page} of{" "}
            {pagination.totalPages || 1}
          </p>

          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto"
              disabled={
                pagination.page <= 1
              }
              onClick={() =>
                setPage(
                  (currentPage) =>
                    currentPage - 1
                )
              }
            >
              Previous
            </Button>

            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto"
              disabled={
                pagination.page >=
                pagination.totalPages
              }
              onClick={() =>
                setPage(
                  (currentPage) =>
                    currentPage + 1
                )
              }
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </>
  );
}