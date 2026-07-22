import {
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import { toast } from "sonner";

import {
  deleteDocument,
} from "../api/deleteDocument";

interface DeleteVariables {
  documentId: string;
  leadId: string;
}

export function useDeleteDocument() {
  const queryClient =
    useQueryClient();

  return useMutation({
    mutationFn: ({
      documentId,
    }: DeleteVariables) =>
      deleteDocument({
        documentId,
      }),

    onSuccess: (
      _result,
      variables
    ) => {
      toast.success(
        "Document deleted successfully"
      );

      queryClient.invalidateQueries({
        queryKey: [
          "lead-documents",
          variables.leadId,
        ],
      });

      queryClient.invalidateQueries({
        queryKey: [
          "lead",
          variables.leadId,
        ],
      });
    },

    onError: () => {
      toast.error(
        "Failed to delete document"
      );
    },
  });
}