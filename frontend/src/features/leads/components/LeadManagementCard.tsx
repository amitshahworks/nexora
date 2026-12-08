import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuthStore } from "@/store/auth.store";
import LeadAssignSelect from "./LeadAssignSelect";
import LeadStageSelect from "./LeadStageSelect";
import LeadStatusSelect from "./LeadStatusSelect";
import type { LeadDetails } from "../types/lead.types";

interface Props {
  lead: LeadDetails;
}

export default function LeadManagementCard({ lead }: Props) {
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.role === "ADMIN";
  const canEditLead = user?.role === "ADMIN" || user?.role === "COUNSELOR";

  return (
    <Card>
      <CardHeader>
        <CardTitle>Lead Management</CardTitle>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="space-y-2">
          <p className="text-sm font-medium">Status</p>
          {canEditLead ? (
            <LeadStatusSelect leadId={lead.id} status={lead.status} />
          ) : (
            <Badge variant="secondary">{lead.status.replace(/_/g, " ")}</Badge>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium">Stage</p>
          {canEditLead ? (
            <LeadStageSelect leadId={lead.id} stage={lead.stage} />
          ) : (
            <Badge variant="outline">{lead.stage.replace(/_/g, " ")}</Badge>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium">Assigned Counselor</p>
          {isAdmin ? (
            <LeadAssignSelect
              leadId={lead.id}
              assignedToId={lead.assignedTo?.id ?? null}
            />
          ) : (
            <p className="rounded-lg border border-border/70 bg-muted/30 px-3 py-2 text-sm">
              {lead.assignedTo?.name ?? "Unassigned"}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
