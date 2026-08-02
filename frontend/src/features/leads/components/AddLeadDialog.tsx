import {
  useState,
} from "react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import {
  Button,
} from "@/components/ui/button";

import {
  Plus,
} from "lucide-react";

import LeadForm
  from "./LeadForm";

import {
  useCreateLead,
} from "../hooks/useCreateLead";

import type{
  LeadFormData,
} from "../schemas/lead.schema";

export default function AddLeadDialog() {
  const [open, setOpen] =
    useState(false);

  const mutation =
    useCreateLead();

  const handleSubmit =
    async (
      data: LeadFormData
    ) => {
      await mutation.mutateAsync(
        data
      );

      setOpen(false);
    };

  return (
    <>
      <Button className="w-full sm:w-auto"
        onClick={() =>
          setOpen(true)
        }
      >
        <Plus
          className="mr-2"
          size={18}
        />
        Add Lead
      </Button>

      <Dialog
        open={open}
        onOpenChange={
          setOpen
        }
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Add New Lead
            </DialogTitle>
          </DialogHeader>

          <LeadForm
            onSubmit={
              handleSubmit
            }
            loading={
              mutation.isPending
            }
          />
        </DialogContent>
      </Dialog>
    </>
  );
}