import { useState } from "react";
import { Download, ExternalLink, FileText, Image, Search } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import PageHeader from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuthStore } from "@/store/auth.store";
import {
  hasSubscriptionFeature,
  useCurrentSubscription,
} from "@/features/subscription/hooks/useSubscription";
import SubscriptionUpgradeBanner from "@/features/subscription/components/SubscriptionUpgradeBanner";
import { getDocuments, resolveApiOrigin } from "../api/getDocuments";
import DeleteDocumentDialog from "../components/DeleteDocumentDialog";

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export default function DocumentsPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const user = useAuthStore((state) => state.user);
  const { data: subscription } = useCurrentSubscription();
  const documentsEnabled = hasSubscriptionFeature(subscription, "DOCUMENTS");
  const canDelete =
    (user?.role === "ADMIN" || user?.role === "COUNSELOR") && documentsEnabled;
  const apiOrigin = resolveApiOrigin();

  const { data, isLoading, isError } = useQuery({
    queryKey: ["documents", search, page],
    queryFn: () => getDocuments({ search: search.trim() || undefined, page, limit: 20 }),
    staleTime: 4 * 60 * 1000,
    refetchInterval: 4 * 60 * 1000,
  });

  const documents = data?.documents ?? [];
  const pagination = data?.pagination;
  const totalPages = Math.max(pagination?.totalPages ?? 1, 1);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Documents"
        description="Browse and download lead documents across your accessible workspace."
      />

      {!documentsEnabled && (
        <SubscriptionUpgradeBanner
          title="Document Uploads & Management Locked"
          description="Your organization is on the FREE plan. Existing documents remain downloadable, while new uploads and deletions require PRO or ENTERPRISE."
        />
      )}

      <div className="relative max-w-md">
        <Search
          size={16}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          placeholder="Search by file or lead name..."
          className="pl-9"
        />
      </div>

      {isLoading ? (
        <div className="py-8 text-sm text-muted-foreground">
          Loading documents...
        </div>
      ) : isError ? (
        <div className="py-8 text-sm text-destructive">
          Failed to load documents.
        </div>
      ) : documents.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          No documents found. Upload documents from any lead&apos;s detail page.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {documents.map((document) => {
            const fileUrl = `${apiOrigin}${document.fileUrl}`;
            const isImage = document.fileType.startsWith("image/");
            const FileIcon = isImage ? Image : FileText;

            return (
              <Card key={document.id}>
                <CardContent className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-start">
                  <div className="flex min-w-0 gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                      <FileIcon size={20} />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-medium">{document.fileName}</p>
                      {document.lead && (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Lead:{" "}
                          <Link
                            to={`/leads/${document.lead.id}`}
                            className="font-medium text-primary hover:underline"
                          >
                            {document.lead.name}
                          </Link>
                        </p>
                      )}
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatFileSize(document.fileSize)}
                        {" · "}
                        {new Date(document.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-2">
                    <Button type="button" size="sm" variant="outline" asChild>
                      <a href={fileUrl} target="_blank" rel="noreferrer">
                        <ExternalLink size={15} className="mr-1.5" />
                        Open
                      </a>
                    </Button>
                    <Button type="button" size="sm" variant="outline" asChild>
                      <a href={fileUrl} download={document.fileName}>
                        <Download size={15} className="mr-1.5" />
                        Download
                      </a>
                    </Button>
                    {canDelete && (
                      <DeleteDocumentDialog
                        documentId={document.id}
                        leadId={document.leadId}
                        fileName={document.fileName}
                      />
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <p className="text-sm text-muted-foreground">
            Page {pagination?.page ?? page} of {totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
