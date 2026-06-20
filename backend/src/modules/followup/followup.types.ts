import { FollowUpStatus } from "@prisma/client";

export interface CreateFollowUpInput {
  title: string;
  notes?: string;
  dueDate: string;
}

export interface UpdateFollowUpStatusInput {
  status: FollowUpStatus;
}