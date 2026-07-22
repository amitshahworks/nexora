import {
  useState,
} from "react";

import {
  FileUp,
} from "lucide-react";

import {
  Button,
} from "@/components/ui/button";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import {
  Input,
} from "@/components/ui/input";

import {
  useUploadDocument,
} from "../hooks/useUploadDocument";

interface Props {
  leadId: string;
}

const MAX_FILE_SIZE =
  10 * 1024 * 1024;

export default function UploadDocumentDialog({
  leadId,
}: Props) {
  const [open, setOpen] =
    useState(false);

  const [file, setFile] =
    useState<File | null>(null);

  const mutation =
    useUploadDocument();

  const handleUpload =
    async () => {
      if (!file) {
        return;
      }

      if (
        file.size >
        MAX_FILE_SIZE
      ) {
        return;
      }

      await mutation.mutateAsync({
        leadId,
        file,
      });

      setFile(null);
      setOpen(false);
    };

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value);

        if (!value) {
          setFile(null);
        }
      }}
    >
      <Button
        type="button"
        onClick={() =>
          setOpen(true)
        }
      >
        <FileUp
          size={16}
          className="mr-2"
        />
        Upload Document
      </Button>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Upload Document
          </DialogTitle>

          <DialogDescription>
            Upload a file up to 10 MB.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <Input
            type="file"
            onChange={(event) => {
              const selectedFile =
                event.target.files?.[0] ??
                null;

              setFile(selectedFile);
            }}
          />

          {file && (
            <div className="rounded-lg border p-3 text-sm">
              <p className="font-medium">
                {file.name}
              </p>

              <p className="text-muted-foreground">
                {(
                  file.size /
                  1024 /
                  1024
                ).toFixed(2)}{" "}
                MB
              </p>

              {file.size >
                MAX_FILE_SIZE && (
                <p className="mt-2 text-destructive">
                  File size exceeds the
                  10 MB limit.
                </p>
              )}
            </div>
          )}

          <Button
            type="button"
            className="w-full"
            disabled={
              !file ||
              file.size >
                MAX_FILE_SIZE ||
              mutation.isPending
            }
            onClick={
              handleUpload
            }
          >
            {mutation.isPending
              ? "Uploading..."
              : "Upload Document"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}