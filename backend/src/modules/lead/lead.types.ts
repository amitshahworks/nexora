import { LeadStatus } from "@prisma/client";
import { LeadStage } from "@prisma/client";

export interface UpdateLeadStatusInput {
  status: LeadStatus;
}

export interface CreateLeadInput {
  name: string;
  phone: string;
  email?: string;
  source?: string;
  notes?: string;
  assignedToId?: string;
  stage?: LeadStage;
}

export interface GetLeadsQuery {
  page?: string;
  limit?: string;
  search?: string;
  status?: string;
  assignedToId?: string;
  stage?: string;
}

export interface AssignLeadInput {
  assignedToId: string;
}