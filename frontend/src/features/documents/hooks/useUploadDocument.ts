import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/utils/apiError";
import { uploadDocument } from "../api/uploadDocument";

export function useUploadDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: uploadDocument,
    onSuccess: (_document, variables) => {
      toast.success("Document uploaded successfully");
      queryClient.invalidateQueries({
        queryKey: ["lead-documents", variables.leadId],
      });
      queryClient.invalidateQueries({ queryKey: ["lead", variables.leadId] });
      queryClient.invalidateQueries({ queryKey: ["documents"] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to upload document"));
    },
  });
}
