import {
  LeadStage,
  LeadStatus,
} from "@prisma/client";

export interface CreateLeadInput {
  name: string;
  phone: string;
  email?: string;
  source?: string;
  notes?: string;
  assignedToId?: string;
  stage?: LeadStage;
}

export interface UpdateLeadInput {
  name?: string;
  phone?: string;
  email?: string;
  source?: string;
  notes?: string;
}

export interface AssignLeadInput {
  assignedToId: string;
}

export interface UpdateLeadStatusInput {
  status: LeadStatus;
}

export interface UpdateLeadStageInput {
  stage: LeadStage;
}

export interface GetLeadsQuery {
  page?: string;
  limit?: string;

  search?: string;

  status?: LeadStatus;
  stage?: LeadStage;

  source?: string;

  assignedToId?: string;

  sortBy?:
    | "createdAt"
    | "name"
    | "status"
    | "stage"
    | "source";

  sortOrder?:
    | "asc"
    | "desc";

  startDate?: string;
  endDate?: string;
}