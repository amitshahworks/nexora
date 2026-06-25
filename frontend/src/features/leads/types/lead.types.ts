export interface Lead {
  id: string;
  name: string;
  email: string;
  phone: string;
  source: string;
  stage: string;
  status: string;
  notes?: string;
  createdAt: string;

  assignedTo?: {
    id: string;
    name: string;
    email: string;
  } | null;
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

  user?: {
    id: string;
    name: string;
    email: string;
  };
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

export interface AssignedUser {
  id: string;
  name: string;
  email: string;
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