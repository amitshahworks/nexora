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
}