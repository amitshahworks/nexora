import { Plan } from "@prisma/client";

export interface CreateOrganizationInput {
  organizationName: string;
  adminName: string;
  adminEmail: string;
  adminPassword: string;
  plan?: Plan;
}

export interface UpdateOrganizationInput {
  name?: string;
  plan?: Plan;
}

export interface UpdateOrganizationStatusInput {
  isActive: boolean;
}

export interface GetOrganizationsQuery {
  page?: string;
  limit?: string;
  search?: string;
  plan?: Plan;
  isActive?: string;
}