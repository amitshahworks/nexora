import { useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import LeadForm from "./LeadForm";
import { useUpdateLead } from "../hooks/useUpdateLead";
import type { Lead } from "../types/lead.types";
import type { LeadFormData } from "../schemas/lead.schema";

interface Props {
  lead: Lead;
}

export default function EditLeadDialog({ lead }: Props) {
  const [open, setOpen] = useState(false);
  const mutation = useUpdateLead();

  const handleSubmit = async (data: LeadFormData) => {
    try {
      await mutation.mutateAsync({
        leadId: lead.id,
        data: {
          name: data.name.trim(),
          phone: data.phone.trim(),
          email: data.email?.trim() || undefined,
          source: data.source?.trim() || undefined,
          notes: data.notes?.trim() || undefined,
        },
      });
      setOpen(false);
    } catch {
      // Error toast is handled by mutation hook.
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={(event) => {
          event.stopPropagation();
          setOpen(true);
        }}
      >
        <Pencil size={16} className="mr-2" />
        Edit
      </Button>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Lead</DialogTitle>
        </DialogHeader>

        {open && (
          <LeadForm
            onSubmit={handleSubmit}
            defaultValues={{
              name: lead.name,
              email: lead.email ?? "",
              phone: lead.phone,
              source: lead.source ?? "",
              notes: lead.notes ?? "",
            }}
            loading={mutation.isPending}
            submitLabel="Update Lead"
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
