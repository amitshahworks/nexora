import { api } from "@/services/api";
import type { LeadStage } from "../types/lead.types";

export interface CsvImportResult {
  imported: number;
  skipped: number;
  duplicates: string[];
}

export interface PipelineCount {
  stage: LeadStage;
  count: number;
}

export async function importLeadsCsv(file: File): Promise<CsvImportResult> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await api.post("/leads/import", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });

  return response.data.data;
}

export async function exportLeadsCsv(): Promise<Blob> {
  const response = await api.get("/leads/export", {
    responseType: "blob",
  });

  return response.data as Blob;
}

export async function getLeadPipeline(): Promise<PipelineCount[]> {
  const response = await api.get("/leads/pipeline");
  return response.data.data;
}
