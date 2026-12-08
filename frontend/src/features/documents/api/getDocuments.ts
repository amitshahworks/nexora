import { api } from "@/services/api";
import type { DocumentsListResponse } from "../types/document.types";

export function resolveApiOrigin(): string {
  if (import.meta.env.VITE_API_ORIGIN) {
    return import.meta.env.VITE_API_ORIGIN;
  }
  if (import.meta.env.VITE_API_URL) {
    try {
      return new URL(import.meta.env.VITE_API_URL).origin;
    } catch {
      // Fallback below
    }
  }
  return "http://localhost:5000";
}

export async function getDocuments(params?: {
  search?: string;
  page?: number;
  limit?: number;
}): Promise<DocumentsListResponse> {
  const response = await api.get("/documents", { params });
  return response.data.data;
}
