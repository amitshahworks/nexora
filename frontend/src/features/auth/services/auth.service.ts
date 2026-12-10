import { api } from "@/services/api";

export interface RegisterRequest {
  organizationName: string;
  name: string;
  email: string;
  password: string;
  confirmPassword?: string;
}

export interface RequestRegistrationOtpResponse {
  verificationRequired: true;
  email: string;
  expiresInSeconds: number;
  resendCooldownSeconds: number;
  message: string;
}

export interface VerifyRegistrationOtpRequest {
  email: string;
  otp: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface GoogleAuthRequest {
  idToken: string;
  organizationName?: string;
}

export interface GoogleLinkRequest {
  idToken: string;
  password: string;
}

export interface ForgotPasswordResponse {
  message: string;
  resendCooldownSeconds: number;
}

export interface VerifyResetOtpResponse {
  resetToken: string;
  expiresInSeconds: number;
}

export interface ResetPasswordRequest {
  resetToken: string;
  newPassword: string;
  confirmPassword: string;
}

export interface ChangePasswordRequest {
  currentPassword?: string;
  googleIdToken?: string;
  newPassword: string;
  confirmPassword: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
  organizationName?: string | null;
  organizationId?: string | null;
  organizationSlug?: string | null;
  organizationPlan?: string | null;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export interface RegisterResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
  organization: {
    id: string;
    name: string;
    slug: string;
    plan?: string;
  };
  isNewOrganization?: boolean;
}

export class AuthService {
  static async requestRegistrationOtp(
    data: RegisterRequest
  ): Promise<RequestRegistrationOtpResponse> {
    const response = await api.post("/auth/register/request-otp", data);
    return response.data.data;
  }

  static async verifyRegistrationOtp(
    data: VerifyRegistrationOtpRequest
  ): Promise<RegisterResponse> {
    const response = await api.post("/auth/register/verify-otp", data);
    return response.data.data;
  }

  static async login(data: LoginRequest): Promise<LoginResponse> {
    const response = await api.post("/auth/login", data);
    return response.data.data;
  }

  static async googleAuth(data: GoogleAuthRequest): Promise<RegisterResponse> {
    const response = await api.post("/auth/google", data);
    return response.data.data;
  }

  static async linkGoogleAccount(
    data: GoogleLinkRequest
  ): Promise<RegisterResponse> {
    const response = await api.post("/auth/google/link", data);
    return response.data.data;
  }

  static async forgotPassword(email: string): Promise<ForgotPasswordResponse> {
    const response = await api.post("/auth/forgot-password", { email });
    return response.data.data;
  }

  static async verifyResetOtp(data: {
    email: string;
    otp: string;
  }): Promise<VerifyResetOtpResponse> {
    const response = await api.post("/auth/forgot-password/verify-otp", data);
    return response.data.data;
  }

  static async resetPassword(
    data: ResetPasswordRequest
  ): Promise<{ message: string }> {
    const response = await api.post("/auth/reset-password", data);
    return response.data.data;
  }

  static async changePassword(
    data: ChangePasswordRequest
  ): Promise<{ message: string }> {
    const response = await api.post("/auth/change-password", data);
    return response.data.data;
  }

  static async refresh(refreshToken: string): Promise<{ accessToken: string }> {
    const response = await api.post("/auth/refresh", { refreshToken });
    return response.data.data;
  }

  static async logout(refreshToken?: string | null) {
    await api.post(
      "/auth/logout",
      refreshToken ? { refreshToken } : undefined
    );
  }
}
