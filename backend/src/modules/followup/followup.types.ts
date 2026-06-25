import { FollowUpStatus } from "@prisma/client";

export interface CreateFollowUpInput {
  title: string;
  notes?: string;
  dueDate: string;
}

export interface UpdateFollowUpStatusInput {
  status: FollowUpStatus;
}

export interface FollowUpFilters {
  status?: FollowUpStatus;
  leadId?: string;
  userId?: string;
  fromDate?: string;
  toDate?: string;
}