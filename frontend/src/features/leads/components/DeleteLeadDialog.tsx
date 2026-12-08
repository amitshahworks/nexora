import {
  useState,
} from "react";

import {
  Trash2,
} from "lucide-react";

import {
  Button,
} from "@/components/ui/button";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import {
  useDeleteLead,
} from "../hooks/useDeleteLead";

interface Props {
  leadId: string;
  leadName: string;
}

export default function DeleteLeadDialog({
  leadId,
  leadName,
}: Props) {
  const [open, setOpen] =
    useState(false);

  const mutation =
    useDeleteLead();

  const handleDelete =
    async () => {
      try {
        await mutation.mutateAsync(
          leadId
        );

        setOpen(false);
      } catch {
        // Error toast is handled by mutation hook.
      }
    };

  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
    >
      <Button
        type="button"
        size="sm"
        variant="destructive"
        onClick={(event) => {
          event.stopPropagation();
          setOpen(true);
        }}
      >
        <Trash2
          size={16}
          className="mr-2"
        />
        Delete
      </Button>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Delete Lead
          </DialogTitle>

          <DialogDescription>
            Are you sure you want to delete{" "}
            <strong>{leadName}</strong>?
            This action cannot be undone.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              setOpen(false)
            }
            disabled={
              mutation.isPending
            }
          >
            Cancel
          </Button>

          <Button
            type="button"
            variant="destructive"
            onClick={
              handleDelete
            }
            disabled={
              mutation.isPending
            }
          >
            {mutation.isPending
              ? "Deleting..."
              : "Delete Lead"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}