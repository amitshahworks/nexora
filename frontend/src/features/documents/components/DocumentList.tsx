import {
  Download,
  ExternalLink,
  FileText,
  Image,
} from "lucide-react";

import {
  Button,
} from "@/components/ui/button";

import {
  Card,
  CardContent,
} from "@/components/ui/card";

import DeleteDocumentDialog
  from "./DeleteDocumentDialog";

import {
  useLeadDocuments,
} from "../hooks/useLeadDocuments";

interface Props {
  leadId: string;
}

const API_ORIGIN =
  import.meta.env.VITE_API_ORIGIN ??
  "http://localhost:8000";

function formatFileSize(
  bytes: number
) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (
    bytes <
    1024 * 1024
  ) {
    return `${(
      bytes / 1024
    ).toFixed(1)} KB`;
  }

  return `${(
    bytes /
    1024 /
    1024
  ).toFixed(2)} MB`;
}

export default function DocumentList({
  leadId,
}: Props) {
  const {
    data: documents = [],
    isLoading,
    isError,
  } = useLeadDocuments(
    leadId
  );

  if (isLoading) {
    return (
      <div className="py-6 text-muted-foreground">
        Loading documents...
      </div>
    );
  }

  if (isError) {
    return (
      <div className="py-6 text-destructive">
        Failed to load documents.
      </div>
    );
  }

  if (
    documents.length === 0
  ) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        No documents uploaded.
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {documents.map(
        (document) => {
          const fileUrl =
            `${API_ORIGIN}${document.fileUrl}`;

          const isImage =
            document.fileType.startsWith(
              "image/"
            );

          const FileIcon =
            isImage
              ? Image
              : FileText;

          return (
            <Card
              key={
                document.id
              }
            >
              <CardContent className="flex items-start justify-between gap-4 p-4">
                <div className="flex min-w-0 gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                    <FileIcon
                      size={20}
                    />
                  </div>

                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      {
                        document.fileName
                      }
                    </p>

                    <p className="mt-1 text-xs text-muted-foreground">
                      {
                        formatFileSize(
                          document.fileSize
                        )
                      }
                      {" · "}
                      {new Date(
                        document.createdAt
                      ).toLocaleString()}
                    </p>

                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {
                        document.fileType
                      }
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap justify-end gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    asChild
                  >
                    <a
                      href={
                        fileUrl
                      }
                      target="_blank"
                      rel="noreferrer"
                    >
                      <ExternalLink
                        size={16}
                        className="mr-2"
                      />
                      Open
                    </a>
                  </Button>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    asChild
                  >
                    <a
                      href={
                        fileUrl
                      }
                      download={
                        document.fileName
                      }
                    >
                      <Download
                        size={16}
                        className="mr-2"
                      />
                      Download
                    </a>
                  </Button>

                  <DeleteDocumentDialog
                    documentId={
                      document.id
                    }
                    leadId={
                      leadId
                    }
                    fileName={
                      document.fileName
                    }
                  />
                </div>
              </CardContent>
            </Card>
          );
        }
      )}
    </div>
  );
}