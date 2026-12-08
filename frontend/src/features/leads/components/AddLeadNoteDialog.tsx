import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useCreateLeadNote } from "../hooks/useCreateLeadNote";

interface Props {
  leadId: string;
}

export default function AddLeadNoteDialog({ leadId }: Props) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [validationError, setValidationError] = useState("");
  const mutation = useCreateLeadNote();

  const handleSubmit = async () => {
    const trimmed = note.trim();
    if (!trimmed) {
      setValidationError("Note cannot be empty");
      return;
    }

    try {
      await mutation.mutateAsync({
        leadId,
        note: trimmed,
      });
      setNote("");
      setValidationError("");
      setOpen(false);
    } catch {
      // Error toast is handled by mutation hook.
    }
  };

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setNote("");
      setValidationError("");
    }
    setOpen(nextOpen);
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus size={16} className="mr-2" />
        Add Note
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Note</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Textarea
                placeholder="Write note..."
                value={note}
                onChange={(e) => {
                  setNote(e.target.value);
                  if (validationError) setValidationError("");
                }}
              />
              {validationError && (
                <p className="mt-1 text-xs text-destructive">
                  {validationError}
                </p>
              )}
            </div>

            <Button
              className="w-full"
              onClick={handleSubmit}
              disabled={mutation.isPending}
            >
              {mutation.isPending ? "Saving..." : "Save Note"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
