export type UserRole =
  | "ADMIN"
  | "COUNSELOR";

export interface User {
  id: string;

  name: string;

  email: string;

  role: UserRole;

  isActive: boolean;

  createdAt: string;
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