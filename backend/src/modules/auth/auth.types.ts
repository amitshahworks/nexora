export interface RegisterInput {
  organizationName: string;
  name: string;
  email: string;
  password: string;
}

export interface RegisterResponse {
  accessToken: string;

  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  };

  organization: {
    id: string;
    name: string;
    slug: string;
  };
}

export interface LoginInput {
  email: string;
  password: string;
}