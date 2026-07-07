export type LeadStatus =
  | "NEW"
  | "CONTACTED"
  | "QUALIFIED"
  | "ADMISSION_DONE"
  | "LOST";

export type LeadStage =
  | "NEW"
  | "CONTACTED"
  | "COUNSELLING"
  | "DOCUMENT_PENDING"
  | "PAYMENT_PENDING"
  | "ADMISSION_DONE"
  | "LOST";

export interface AssignedUser {
  id: string;
  name: string;
  email: string;
}

export interface Lead {
  id: string;
  name: string;
  email?: string | null;
  phone: string;
  source?: string | null;
  stage: LeadStage;
  status: LeadStatus;
  notes?: string | null;
  createdAt: string;

  assignedTo?: AssignedUser | null;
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

export interface UpdateLeadInput {
  name?: string;
  phone?: string;
  email?: string;
  source?: string;
  notes?: string;
}

export interface FollowUp {
  id: string;
  title: string;
  dueDate: string;
  status: string;
}

export interface LeadNote {
  id: string;
  note: string;

  user?: AssignedUser;
}

export interface LeadActivity {
  id: string;
  message: string;
  createdAt: string;

  user?: {
    id: string;
    name: string;
  };
}

export interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface LeadsResponse {
  leads: Lead[];
  pagination: Pagination;
}

export interface LeadDetails extends Lead {
  LeadNotes: LeadNote[];
  followUps: FollowUp[];
  activities: LeadActivity[];
  documents: unknown[];
}