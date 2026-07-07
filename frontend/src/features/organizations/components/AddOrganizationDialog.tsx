import {
  useState,
} from "react";

import {
  Plus,
} from "lucide-react";

import {
  Button,
} from "@/components/ui/button";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import OrganizationForm from "./OrganizationForm";

import {
  useCreateOrganization,
} from "../hooks/useCreateOrganization";

import type {
  CreateOrganizationFormData,
} from "../schemas/organization.schema";

export default function AddOrganizationDialog() {
  const [open, setOpen] =
    useState(false);

  const mutation =
    useCreateOrganization();

  const handleSubmit =
    async (
      data: CreateOrganizationFormData
    ) => {
      await mutation.mutateAsync(data);
      setOpen(false);
    };

  return (
    <>
      <Button
        onClick={() =>
          setOpen(true)
        }
      >
        <Plus
          size={18}
          className="mr-2"
        />
        Add Organization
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
              Create Organization
            </DialogTitle>
          </DialogHeader>

          <OrganizationForm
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