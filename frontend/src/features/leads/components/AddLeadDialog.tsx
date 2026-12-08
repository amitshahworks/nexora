import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import LeadForm from "./LeadForm";
import { useCreateLead } from "../hooks/useCreateLead";
import type { LeadFormData } from "../schemas/lead.schema";

export default function AddLeadDialog() {
  const [open, setOpen] = useState(false);
  const mutation = useCreateLead();

  const handleSubmit = async (data: LeadFormData) => {
    try {
      await mutation.mutateAsync({
        name: data.name.trim(),
        phone: data.phone.trim(),
        email: data.email?.trim() || undefined,
        source: data.source?.trim() || undefined,
        notes: data.notes?.trim() || undefined,
      });
      setOpen(false);
    } catch {
      // Error toast is handled by mutation hook.
    }
  };

  return (
    <>
      <Button className="w-full sm:w-auto" onClick={() => setOpen(true)}>
        <Plus className="mr-2" size={18} />
        Add Lead
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New Lead</DialogTitle>
          </DialogHeader>

          {open && (
            <LeadForm onSubmit={handleSubmit} loading={mutation.isPending} />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
