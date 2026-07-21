
import {
  useNavigate,
} from "react-router-dom";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import {
  Button,
} from "@/components/ui/button";

import {
  Eye,
} from "lucide-react";

import {
  useLeads,
} from "../hooks/useLeads";

import type {
  Lead,
  LeadStage,
  LeadStatus,
} from "../types/lead.types";

import EditLeadDialog from "./EditLeadDialog";
import DeleteLeadDialog from "./DeleteLeadDialog";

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
      <div className="p-6">
        Loading leads...
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 text-red-500">
        Failed to load leads.
      </div>
    );
  }

  if (leads.length === 0) {
    return (
      <div className="p-10 text-center text-muted-foreground">
        No leads found.
      </div>
    );
  }

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>
              Name
            </TableHead>

            <TableHead>
              Email
            </TableHead>

            <TableHead>
              Phone
            </TableHead>

            <TableHead>
              Source
            </TableHead>

            <TableHead>
              Counselor
            </TableHead>

            <TableHead>
              Status
            </TableHead>

            <TableHead>
              Stage
            </TableHead>

            <TableHead>
              Action
            </TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {leads.map(
            (lead: Lead) => (
              <TableRow
                key={lead.id}
                className="cursor-pointer"
                onClick={() =>
                  navigate(
                    `/leads/${lead.id}`
                  )
                }
              >
                <TableCell className="font-medium">
                  {lead.name}
                </TableCell>

                <TableCell>
                  {lead.email}
                </TableCell>

                <TableCell>
                  {lead.phone}
                </TableCell>

                <TableCell>
                  {lead.source}
                </TableCell>

                <TableCell>
                  {lead.assignedTo?.name ??
                    "Unassigned"}
                </TableCell>

                <TableCell>
                  {lead.status}
                </TableCell>

                <TableCell>
                  {lead.stage}
                </TableCell>

                <TableCell>
                <div className="flex items-center gap-2">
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
                    <Eye
                      size={16}
                      className="mr-2"
                    />
                    View
                  </Button>

                  <EditLeadDialog
                    lead={lead}
                  />

                  <DeleteLeadDialog
                    leadId={lead.id}
                    leadName={lead.name}
                  />
                </div>
              </TableCell>
              </TableRow>
            )
          )}
        </TableBody>
      </Table>

      {pagination && (
        <div className="flex items-center justify-between border-t p-4">
          <div className="text-sm text-muted-foreground">
            Showing page{" "}
            {pagination.page} of{" "}
            {pagination.totalPages}
          </div>

          <div className="flex gap-2">
            <Button
              variant="outline"
              disabled={
                pagination.page <= 1
              }
              onClick={() =>
                setPage(
                  (p) => p - 1
                )
              }
            >
              Previous
            </Button>

            <Button
              variant="outline"
              disabled={
                pagination.page >=
                pagination.totalPages
              }
              onClick={() =>
                setPage(
                  (p) => p + 1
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
