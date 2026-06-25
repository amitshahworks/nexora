export type FollowUpStatus =
  | "PENDING"
  | "COMPLETED"
  | "MISSED";

export interface FollowUp {
  id: string;

  title: string;
  notes?: string;

  dueDate: string;

  status: FollowUpStatus;

  createdAt: string;

  lead: {
    id: string;
    name: string;
  };

  user: {
    id: string;
    name: string;
    email: string;
  };
}

export interface CreateFollowUpPayload {
  title: string;
  notes?: string;
  dueDate: string;
}