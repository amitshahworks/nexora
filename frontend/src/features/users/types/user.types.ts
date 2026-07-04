export type UserRole =
  | "SUPER_ADMIN"
  | "ADMIN"
  | "COUNSELOR"
  | "VIEWER";

export interface User {
  id: string;

  name: string;

  email: string;

  role: UserRole;

  isActive: boolean;

  createdAt: string;

  organization?: {
    id: string;
    name: string;
    slug: string;
  };
}

export interface UsersResponse {
  users: User[];

  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}