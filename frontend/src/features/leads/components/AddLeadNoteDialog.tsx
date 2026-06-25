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
  Textarea,
} from "@/components/ui/textarea";

import {
  Plus,
} from "lucide-react";

import {
  useCreateLeadNote,
} from "../hooks/useCreateLeadNote";

interface Props {
  leadId: string;
}

export default function AddLeadNoteDialog({
  leadId,
}: Props) {
  const [open, setOpen] =
    useState(false);

  const [note, setNote] =
    useState("");

  const mutation =
    useCreateLeadNote();

  const handleSubmit =
    async () => {
      if (!note.trim())
        return;

      await mutation.mutateAsync({
        leadId,
        note,
      });

      setNote("");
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
          size={16}
          className="mr-2"
        />
        Add Note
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
              Add Note
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <Textarea
              placeholder="Write note..."
              value={note}
              onChange={(e) =>
                setNote(
                  e.target.value
                )
              }
            />

            <Button
              className="w-full"
              onClick={
                handleSubmit
              }
              disabled={
                mutation.isPending
              }
            >
              {mutation.isPending
                ? "Saving..."
                : "Save Note"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}