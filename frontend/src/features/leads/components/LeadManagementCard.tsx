/**
 * Displays the lead lifecycle controls used by organization staff.
 *
 * Status, stage, and counselor assignment are kept together because they are
 * the primary operational controls used when progressing a lead.
 */

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import LeadAssignSelect from "./LeadAssignSelect";
import LeadStageSelect from "./LeadStageSelect";
import LeadStatusSelect from "./LeadStatusSelect";

import type {
  LeadDetails,
} from "../types/lead.types";

interface Props {
  lead: LeadDetails;
}

export default function LeadManagementCard({
  lead,
}: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          Lead Management
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="space-y-2">
          <p className="text-sm font-medium">
            Status
          </p>

          <LeadStatusSelect
            leadId={lead.id}
            status={lead.status}
          />
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium">
            Stage
          </p>

          <LeadStageSelect
            leadId={lead.id}
            stage={lead.stage}
          />
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium">
            Assigned Counselor
          </p>

          <LeadAssignSelect
            leadId={lead.id}
            assignedToId={
              lead.assignedTo?.id ?? null
            }
          />
        </div>
      </CardContent>
    </Card>
  );
}