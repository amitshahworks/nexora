import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { useLeads } from "../hooks/useLeads";
import type { Lead } from "../types/lead.types";

export default function LeadTable() {
  const {
    data,
    isLoading,
    error,
  } = useLeads();

  const leads =
    data?.leads || [];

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

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Email</TableHead>
          <TableHead>Phone</TableHead>
          <TableHead>Source</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Stage</TableHead>
        </TableRow>
      </TableHeader>

      <TableBody>
        {leads.map(
          (lead: Lead) => (
            <TableRow
              key={lead.id}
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
                {lead.status}
              </TableCell>

              <TableCell>
                {lead.stage}
              </TableCell>
            </TableRow>
          )
        )}
      </TableBody>
    </Table>
  );
}