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

import {
  useCreateFollowup,
} from "../hooks/useCreateFollowup";

import FollowupForm
  from "./FollowupForm";

import type {
  FollowupFormData,
} from "../schemas/followup.schema";

interface Props {
  leadId: string;
}

export default function AddFollowupDialog({
  leadId,
}: Props) {
  const [open, setOpen] =
    useState(false);

  const mutation =
    useCreateFollowup();

  const handleSubmit =
    async (
      data: FollowupFormData
    ) => {
      await mutation.mutateAsync({
        leadId,
        data: {
          ...data,
          dueDate:
            new Date(
              data.dueDate
            ).toISOString(),
        },
      });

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
        Add Followup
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
              Create Followup
            </DialogTitle>
          </DialogHeader>

          <FollowupForm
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