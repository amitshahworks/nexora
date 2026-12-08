import { useState } from "react";
import { Upload } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { getApiErrorMessage } from "@/utils/apiError";
import { importLeadsCsv } from "../api/importExportLeads";

export default function ImportLeadsDialog() {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (selectedFile: File) => importLeadsCsv(selectedFile),
    onSuccess: (result) => {
      toast.success(
        `Imported ${result.imported} leads (${result.skipped} skipped)`
      );
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["lead-pipeline"] });
      setFile(null);
      setOpen(false);
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to import CSV"));
    },
  });

  function handleClose(nextOpen: boolean) {
    if (!nextOpen) {
      setFile(null);
    }
    setOpen(nextOpen);
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="w-full sm:w-auto"
        onClick={() => setOpen(true)}
      >
        <Upload size={16} className="mr-2" />
        Import CSV
      </Button>

      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Import Leads from CSV</DialogTitle>
            <DialogDescription>
              Upload a UTF-8 CSV file (max 5 MB, up to 2,000 rows) with{" "}
              <code>name</code> and <code>phone</code> columns. Optional
              columns: <code>email</code>, <code>source</code>,{" "}
              <code>notes</code>.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <Input
              type="file"
              accept=".csv,text/csv"
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
              }}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={mutation.isPending}
              onClick={() => handleClose(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!file || mutation.isPending}
              onClick={() => {
                if (file) {
                  mutation.mutate(file);
                }
              }}
            >
              {mutation.isPending ? "Importing..." : "Upload & Import"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
