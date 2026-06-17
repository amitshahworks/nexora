export interface CreateLeadInput {
  name: string;
  phone: string;
  email?: string;
  source?: string;
  notes?: string;
  assignedToId?: string;
}

export interface GetLeadsQuery {
  page?: string;
  limit?: string;
  search?: string;
  status?: string;
  assignedToId?: string;
}