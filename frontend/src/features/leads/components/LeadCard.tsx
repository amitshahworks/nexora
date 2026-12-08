import {
  Eye,
  Mail,
  Phone,
  UserRound,
} from "lucide-react";

import {
  useNavigate,
} from "react-router-dom";

import {
  Button,
} from "@/components/ui/button";

import type {
  Lead,
} from "../types/lead.types";

import { useAuthStore } from "@/store/auth.store";
import DeleteLeadDialog
  from "./DeleteLeadDialog";

import EditLeadDialog
  from "./EditLeadDialog";

interface Props {
  lead: Lead;
}

function formatLabel(
  value: string
) {
  return value
    .toLowerCase()
    .split("_")
    .map(
      (part) =>
        part.charAt(0).toUpperCase() +
        part.slice(1)
    )
    .join(" ");
}

export default function LeadCard({
  lead,
}: Props) {
  const navigate =
    useNavigate();

  const user = useAuthStore((state) => state.user);
  const canEdit = user?.role === "ADMIN" || user?.role === "COUNSELOR";
  const canDelete = user?.role === "ADMIN";

  const openLead = () => {
    navigate(
      `/leads/${lead.id}`
    );
  };

  return (
    <article
      role="button"
      tabIndex={0}
      className="rounded-2xl border border-border/70 bg-card p-4 shadow-sm transition-all duration-200 active:scale-[0.995] hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-md"
      onClick={openLead}
      onKeyDown={(event) => {
        if (
          event.key === "Enter" ||
          event.key === " "
        ) {
          event.preventDefault();
          openLead();
        }
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-base font-semibold tracking-tight">
            {lead.name}
          </h3>

          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {lead.source ||
              "Source not specified"}
            {" • "}
            {lead.assignedTo?.name ??
              "Unassigned"}
          </p>
        </div>

        <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
          {formatLabel(
            lead.status
          )}
        </span>
      </div>

      <div className="mt-4 space-y-2.5">
        <div className="flex min-w-0 items-center gap-2.5 text-sm">
          <Mail
            size={15}
            className="shrink-0 text-muted-foreground"
          />

          <span className="truncate text-muted-foreground">
            {lead.email ||
              "No email provided"}
          </span>
        </div>

        <div className="flex items-center gap-2.5 text-sm">
          <Phone
            size={15}
            className="shrink-0 text-muted-foreground"
          />

          <span className="text-muted-foreground">
            {lead.phone}
          </span>
        </div>

        <div className="flex min-w-0 items-center gap-2.5 text-sm sm:hidden">
          <UserRound
            size={15}
            className="shrink-0 text-muted-foreground"
          />

          <span className="truncate text-muted-foreground">
            {lead.assignedTo?.name ??
              "Unassigned"}
          </span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-muted/45 p-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Status
          </p>

          <p className="mt-1 truncate text-sm font-medium">
            {formatLabel(
              lead.status
            )}
          </p>
        </div>

        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Stage
          </p>

          <p className="mt-1 truncate text-sm font-medium">
            {formatLabel(
              lead.stage
            )}
          </p>
        </div>
      </div>

      <div
        className="mt-4 flex items-center justify-between gap-2 border-t border-border/60 pt-3"
        onClick={(event) =>
          event.stopPropagation()
        }
      >
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={openLead}
        >
          <Eye size={14} />
          View
        </Button>

        <div className="flex items-center gap-2">
          {canEdit && (
            <EditLeadDialog
              lead={lead}
            />
          )}

          {canDelete && (
            <DeleteLeadDialog
              leadId={lead.id}
              leadName={lead.name}
            />
          )}
        </div>
      </div>
    </article>
  );
}