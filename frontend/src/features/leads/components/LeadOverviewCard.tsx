/**
 * Displays the lead's primary contact and CRM information.
 */

import {
  CalendarDays,
  Mail,
  Phone,
  UserRound,
} from "lucide-react";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import type {
  LeadDetails,
} from "../types/lead.types";

interface Props {
  lead: LeadDetails;
}

export default function LeadOverviewCard({
  lead,
}: Props) {
  const createdAt =
    new Date(
      lead.createdAt
    ).toLocaleDateString();

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          Lead Overview
        </CardTitle>
      </CardHeader>

      <CardContent className="grid gap-5 sm:grid-cols-2">
        <div className="flex items-start gap-3">
          <Mail className="mt-0.5 h-4 w-4 text-muted-foreground" />

          <div>
            <p className="text-sm text-muted-foreground">
              Email
            </p>

            <p className="font-medium">
              {lead.email || "Not provided"}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <Phone className="mt-0.5 h-4 w-4 text-muted-foreground" />

          <div>
            <p className="text-sm text-muted-foreground">
              Phone
            </p>

            <p className="font-medium">
              {lead.phone}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <UserRound className="mt-0.5 h-4 w-4 text-muted-foreground" />

          <div>
            <p className="text-sm text-muted-foreground">
              Source
            </p>

            <p className="font-medium">
              {lead.source || "Unknown"}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <CalendarDays className="mt-0.5 h-4 w-4 text-muted-foreground" />

          <div>
            <p className="text-sm text-muted-foreground">
              Created
            </p>

            <p className="font-medium">
              {createdAt}
            </p>
          </div>
        </div>

        <div className="sm:col-span-2">
          <p className="text-sm text-muted-foreground">
            General Notes
          </p>

          <p className="mt-1 whitespace-pre-wrap">
            {lead.notes || "No general notes added."}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}