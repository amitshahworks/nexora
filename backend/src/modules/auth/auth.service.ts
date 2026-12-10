import { createHash, timingSafeEqual } from "node:crypto";
import bcrypt from "bcrypt";
import { EmailOtpPurpose, Plan, Prisma, Role } from "@prisma/client";

import { BCRYPT_ROUNDS } from "../../config/security";
import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/app-error";
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from "../../utils/jwt";
import { generateSlug } from "../../utils/slug";
import { AuthEmailService } from "./email.service";
import {
  appendDemoRefreshSession,
  hasMatchingDemoRefreshSession,
  isDemoAccountEmail,
  removeDemoRefreshSession,
  rotateDemoRefreshSession,
} from "./demo-account.helper";
import { verifyGoogleIdToken } from "./google-auth.helper";
import { verifyEmailDomainDeliverable } from "./email-validation.helper";
import {
  generateResetSessionToken,
  generateSixDigitOtp,
  hashOtp,
  hashResetSessionToken,
  OTP_EXPIRY_MS,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_MS,
  otpHashesMatch,
  RESET_SESSION_EXPIRY_MS,
} from "./otp.helper";
import type {
  AuthUserResponse,
  ChangePasswordInput,
  ForgotPasswordInput,
  GoogleAuthInput,
  GoogleAuthResponse,
  GoogleLinkInput,
  LoginInput,
  LoginResponse,
  LogoutResponse,
  RefreshTokenResponse,
  RegisterInput,
  RegisterResponse,
  RequestRegistrationOtpResponse,
  ResetPasswordInput,
  VerifyRegistrationOtpInput,
  VerifyResetOtpInput,
  VerifyResetOtpResponse,
} from "./auth.types";

const consumedGoogleJtis = new Map<string, number>();

function assertFreshGoogleTokenJti(jti: string | undefined): void {
  if (!jti) return;
  const now = Date.now();
  for (const [key, expiresAt] of consumedGoogleJtis.entries()) {
    if (expiresAt <= now) {
      consumedGoogleJtis.delete(key);
    }
  }
  if (consumedGoogleJtis.has(jti)) {
    throw new AppError("Google credential has already been used", 401);
  }
  consumedGoogleJtis.set(jti, now + 60 * 60 * 1000);
}

export function clearConsumedGoogleJtiCache(): void {
  consumedGoogleJtis.clear();
}

export class AuthService {
  private emailService = new AuthEmailService();

  private hashRefreshToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }

  private refreshTokensMatch(stored: string | null, incoming: string): boolean {
    if (!stored) {
      return false;
    }

    const incomingHash = this.hashRefreshToken(incoming);
    const storedBuf = Buffer.from(stored, "utf8");
    const hashBuf = Buffer.from(incomingHash, "utf8");
    if (
      storedBuf.length === hashBuf.length &&
      timingSafeEqual(storedBuf, hashBuf)
    ) {
      return true;
    }

    // Legacy compatibility for pre-existing unhashed tokens until rotated on refresh/login.
    const rawBuf = Buffer.from(incoming, "utf8");
    return (
      storedBuf.length === rawBuf.length &&
      timingSafeEqual(storedBuf, rawBuf)
    );
  }

  private buildAuthUser(user: {
    id: string;
    name: string;
    email: string;
    role: Role;
    organization?: {
      id: string;
      name: string;
      slug: string;
      plan: Plan;
    } | null;
  }): AuthUserResponse {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      organizationName: user.organization?.name ?? null,
      organizationId: user.organization?.id ?? null,
      organizationSlug: user.organization?.slug ?? null,
      organizationPlan: user.organization?.plan ?? null,
    };
  }

  private async issueSessionTokens(
    user: {
      id: string;
      email?: string;
      organizationId: string | null;
      role: Role;
      refreshToken?: string | null;
    },
    rotatedFromRefreshToken?: string
  ) {
    const accessToken = generateAccessToken({
      userId: user.id,
      organizationId: user.organizationId,
      role: user.role,
    });
    const refreshToken = generateRefreshToken({
      userId: user.id,
    });

    if (isDemoAccountEmail(user.email)) {
      const decodedRefresh = verifyRefreshToken(refreshToken);
      const expiresAtMs = decodedRefresh.exp * 1000;
      const nextStored = rotatedFromRefreshToken
        ? rotateDemoRefreshSession(
            user.refreshToken ?? null,
            rotatedFromRefreshToken,
            refreshToken,
            expiresAtMs
          )
        : appendDemoRefreshSession(
            user.refreshToken ?? null,
            refreshToken,
            expiresAtMs
          );

      if (rotatedFromRefreshToken && nextStored === null) {
        throw new AppError("Invalid refresh token", 401);
      }

      await prisma.user.update({
        where: { id: user.id },
        data: { refreshToken: nextStored },
      });

      return { accessToken, refreshToken };
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { refreshToken: this.hashRefreshToken(refreshToken) },
    });

    return { accessToken, refreshToken };
  }

  private assertAccountActive(user: {
    isActive: boolean;
    role: Role;
    organization?: { isActive: boolean } | null;
  }) {
    if (!user.isActive) {
      throw new AppError("Account is disabled", 403);
    }
    if (user.role !== Role.SUPER_ADMIN && !user.organization?.isActive) {
      throw new AppError("Organization is suspended", 403);
    }
  }

  /**
   * Starts email + password workspace registration by issuing a 6-digit email OTP.
   * The organization and admin user remain uncreated until OTP verification passes.
   */
  async register(
    data: RegisterInput
  ): Promise<RequestRegistrationOtpResponse> {
    return this.requestRegistrationOtp(data);
  }

  async requestRegistrationOtp(
    data: RegisterInput
  ): Promise<RequestRegistrationOtpResponse> {
    const email = await verifyEmailDomainDeliverable(data.email);
    const organizationName = data.organizationName.trim();
    const name = data.name.trim();

    if (
      data.confirmPassword !== undefined &&
      data.password !== data.confirmPassword
    ) {
      throw new AppError("Passwords do not match", 400);
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existingUser) {
      throw new AppError("Email already registered", 400);
    }

    // Validate slug shape up front before sending an email.
    if (!generateSlug(organizationName)) {
      throw new AppError("Organization name is invalid", 400);
    }

    const otp = generateSixDigitOtp();
    const otpHash = hashOtp(EmailOtpPurpose.REGISTRATION, email, otp);
    const passwordHash = await bcrypt.hash(data.password, BCRYPT_ROUNDS);
    const now = new Date();
    const cooldownCutoff = new Date(now.getTime() - OTP_RESEND_COOLDOWN_MS);

    const createdOtp = await prisma.$transaction(async (tx) => {
      const latestActive = await tx.emailOtp.findFirst({
        where: {
          email,
          purpose: EmailOtpPurpose.REGISTRATION,
          consumedAt: null,
        },
        orderBy: { createdAt: "desc" },
        select: { id: true, lastSentAt: true },
      });

      if (latestActive && latestActive.lastSentAt > cooldownCutoff) {
        throw new AppError(
          "Please wait 60 seconds before requesting another verification code",
          429
        );
      }

      await tx.emailOtp.updateMany({
        where: {
          email,
          purpose: EmailOtpPurpose.REGISTRATION,
          consumedAt: null,
        },
        data: { consumedAt: now },
      });

      return tx.emailOtp.create({
        data: {
          email,
          purpose: EmailOtpPurpose.REGISTRATION,
          otpHash,
          payload: {
            organizationName,
            name,
            passwordHash,
          } as Prisma.InputJsonValue,
          attempts: 0,
          maxAttempts: OTP_MAX_ATTEMPTS,
          lastSentAt: now,
          expiresAt: new Date(now.getTime() + OTP_EXPIRY_MS),
        },
        select: { id: true },
      });
    });

    try {
      await this.emailService.sendRegistrationOtpEmail({
        toEmail: email,
        name,
        organizationName,
        otp,
      });
    } catch (error) {
      await prisma.emailOtp
        .delete({ where: { id: createdOtp.id } })
        .catch(() => {});
      throw error;
    }

    return {
      verificationRequired: true,
      email,
      expiresInSeconds: Math.floor(OTP_EXPIRY_MS / 1000),
      resendCooldownSeconds: Math.floor(OTP_RESEND_COOLDOWN_MS / 1000),
      message: "Verification code sent to your email.",
    };
  }

  /**
   * Verifies the 6-digit registration OTP atomically and provisions the new
   * organization (FREE plan) and its initial ADMIN user.
   */
  async verifyRegistrationOtp(
    input: VerifyRegistrationOtpInput
  ): Promise<RegisterResponse> {
    const email = input.email.trim().toLowerCase();
    const otp = input.otp.trim();
    const now = new Date();

    const record = await prisma.emailOtp.findFirst({
      where: {
        email,
        purpose: EmailOtpPurpose.REGISTRATION,
        consumedAt: null,
      },
      orderBy: { createdAt: "desc" },
    });

    if (!record || record.expiresAt <= now || record.attempts >= record.maxAttempts) {
      throw new AppError("Invalid or expired verification code", 400);
    }

    if (!otpHashesMatch(record.otpHash, EmailOtpPurpose.REGISTRATION, email, otp)) {
      const nextAttempts = record.attempts + 1;
      await prisma.emailOtp.updateMany({
        where: { id: record.id, consumedAt: null },
        data: {
          attempts: { increment: 1 },
          ...(nextAttempts >= record.maxAttempts ? { consumedAt: now } : {}),
        },
      });
      throw new AppError(
        nextAttempts >= record.maxAttempts
          ? "Too many verification attempts. Please request a new code."
          : "Invalid verification code",
        400
      );
    }

    const payload =
      record.payload &&
      typeof record.payload === "object" &&
      !Array.isArray(record.payload)
        ? (record.payload as Record<string, unknown>)
        : {};
    const organizationName =
      typeof payload.organizationName === "string"
        ? payload.organizationName.trim()
        : "";
    const name = typeof payload.name === "string" ? payload.name.trim() : "";
    const passwordHash =
      typeof payload.passwordHash === "string" ? payload.passwordHash : "";

    if (!organizationName || !name || !passwordHash) {
      throw new AppError("Registration session is invalid", 400);
    }

    const slug = await this.generateUniqueOrganizationSlug(organizationName);

    const result = await prisma.$transaction(async (tx) => {
      const consumed = await tx.emailOtp.updateMany({
        where: {
          id: record.id,
          consumedAt: null,
          expiresAt: { gt: now },
          attempts: { lt: record.maxAttempts },
        },
        data: { consumedAt: now },
      });

      if (consumed.count !== 1) {
        throw new AppError("Invalid or expired verification code", 400);
      }

      const existingUser = await tx.user.findUnique({
        where: { email },
        select: { id: true },
      });
      if (existingUser) {
        throw new AppError("Email already registered", 400);
      }

      const organization = await tx.organization.create({
        data: {
          name: organizationName,
          slug,
          plan: Plan.FREE,
          creationSource: "SELF_SERVE_OTP",
          subscriptionManagement: "SELF_SERVE",
          subscriptionStatus: "FREE",
          isActive: true,
        },
      });

      const user = await tx.user.create({
        data: {
          organizationId: organization.id,
          name,
          email,
          password: passwordHash,
          role: Role.ADMIN,
          emailVerified: true,
          emailVerifiedAt: now,
          requiresEmailVerification: true,
          isActive: true,
        },
      });

      return { organization, user };
    });

    const { accessToken, refreshToken } = await this.issueSessionTokens(
      result.user
    );

    return {
      accessToken,
      refreshToken,
      user: {
        id: result.user.id,
        name: result.user.name,
        email: result.user.email,
        role: result.user.role,
        organizationId: result.organization.id,
        organizationName: result.organization.name,
        organizationSlug: result.organization.slug,
        organizationPlan: result.organization.plan,
      },
      organization: {
        id: result.organization.id,
        name: result.organization.name,
        slug: result.organization.slug,
        plan: result.organization.plan,
      },
    };
  }

  async login(data: LoginInput): Promise<LoginResponse> {
    const email = data.email.trim().toLowerCase();
    const { password } = data;

    const user = await prisma.user.findUnique({
      where: { email },
      include: { organization: true },
    });

    // Reject missing users or Google-only users uniformly without leaking auth method.
    if (!user || !user.password) {
      throw new AppError("Invalid email or password", 401);
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throw new AppError("Invalid email or password", 401);
    }

    this.assertAccountActive(user);

    if (user.requiresEmailVerification && !user.emailVerified) {
      throw new AppError(
        "Please verify your email address before signing in",
        403
      );
    }

    const { accessToken, refreshToken } = await this.issueSessionTokens(user);

    return {
      accessToken,
      refreshToken,
      user: this.buildAuthUser(user),
    };
  }

  /**
   * Authenticates or self-registers an organization via verified Google OIDC ID token.
   */
  async authenticateWithGoogle(
    input: GoogleAuthInput
  ): Promise<GoogleAuthResponse> {
    const identity = await verifyGoogleIdToken(input.idToken);
    const now = new Date();

    const byGoogleId = await prisma.user.findUnique({
      where: { googleId: identity.sub },
      include: { organization: true },
    });

    if (byGoogleId) {
      if (isDemoAccountEmail(byGoogleId.email)) {
        throw new AppError(
          "Google sign-in is disabled for the public demo account",
          403
        );
      }

      if (byGoogleId.role === Role.SUPER_ADMIN) {
        throw new AppError(
          "Google sign-in is not permitted for platform Super Admin accounts",
          403
        );
      }

      this.assertAccountActive(byGoogleId);
      assertFreshGoogleTokenJti(identity.jti);

      if (!byGoogleId.emailVerified) {
        await prisma.user.update({
          where: { id: byGoogleId.id },
          data: { emailVerified: true, emailVerifiedAt: now },
        });
      }

      const { accessToken, refreshToken } = await this.issueSessionTokens(
        byGoogleId
      );
      return {
        accessToken,
        refreshToken,
        user: this.buildAuthUser(byGoogleId),
        ...(byGoogleId.organization
          ? {
              organization: {
                id: byGoogleId.organization.id,
                name: byGoogleId.organization.name,
                slug: byGoogleId.organization.slug,
                plan: byGoogleId.organization.plan,
              },
            }
          : {}),
        isNewOrganization: false,
      };
    }

    const existingByEmail = await prisma.user.findUnique({
      where: { email: identity.email },
      include: { organization: true },
    });

    if (existingByEmail) {
      if (isDemoAccountEmail(existingByEmail.email)) {
        throw new AppError(
          "Google sign-in and account linking are disabled for the public demo account",
          403
        );
      }

      if (existingByEmail.role === Role.SUPER_ADMIN) {
        throw new AppError(
          "Google account linking is not permitted for platform Super Admin accounts",
          403
        );
      }

      if (existingByEmail.googleId && existingByEmail.googleId !== identity.sub) {
        throw new AppError(
          "A different Google account is already linked to this email",
          409
        );
      }

      this.assertAccountActive(existingByEmail);

      // Require password verification before linking existing privileged or unverified accounts.
      if (
        existingByEmail.role === Role.ADMIN ||
        !existingByEmail.emailVerified
      ) {
        throw new AppError(
          "Enter your existing password to link Google Sign-In to this account.",
          409,
          "GOOGLE_LINK_VERIFICATION_REQUIRED"
        );
      }

      assertFreshGoogleTokenJti(identity.jti);

      const linkedUser = await prisma.user.update({
        where: { id: existingByEmail.id },
        data: {
          googleId: identity.sub,
          emailVerified: true,
          emailVerifiedAt: existingByEmail.emailVerifiedAt ?? now,
        },
        include: { organization: true },
      });

      const { accessToken, refreshToken } = await this.issueSessionTokens(
        linkedUser
      );

      return {
        accessToken,
        refreshToken,
        user: this.buildAuthUser(linkedUser),
        ...(linkedUser.organization
          ? {
              organization: {
                id: linkedUser.organization.id,
                name: linkedUser.organization.name,
                slug: linkedUser.organization.slug,
                plan: linkedUser.organization.plan,
              },
            }
          : {}),
        isNewOrganization: false,
      };
    }

    assertFreshGoogleTokenJti(identity.jti);

    const fallbackOrgName = `${
      identity.name.replace(/[^\p{L}\p{N}\s'-]/gu, "").trim().slice(0, 70) ||
      "NEXORA"
    } Workspace`;
    const organizationName = input.organizationName?.trim() || fallbackOrgName;
    const slug = await this.generateUniqueOrganizationSlug(organizationName);

    const created = await prisma.$transaction(async (tx) => {
      const organization = await tx.organization.create({
        data: {
          name: organizationName,
          slug,
          plan: Plan.FREE,
          creationSource: "SELF_SERVE_GOOGLE",
          subscriptionManagement: "SELF_SERVE",
          subscriptionStatus: "FREE",
          isActive: true,
        },
      });

      const user = await tx.user.create({
        data: {
          organizationId: organization.id,
          name: identity.name,
          email: identity.email,
          password: null,
          googleId: identity.sub,
          emailVerified: true,
          emailVerifiedAt: now,
          requiresEmailVerification: true,
          role: Role.ADMIN,
          isActive: true,
        },
      });

      return { organization, user };
    });

    const { accessToken, refreshToken } = await this.issueSessionTokens(
      created.user
    );

    return {
      accessToken,
      refreshToken,
      user: {
        id: created.user.id,
        name: created.user.name,
        email: created.user.email,
        role: created.user.role,
        organizationId: created.organization.id,
        organizationName: created.organization.name,
        organizationSlug: created.organization.slug,
        organizationPlan: created.organization.plan,
      },
      organization: {
        id: created.organization.id,
        name: created.organization.name,
        slug: created.organization.slug,
        plan: created.organization.plan,
      },
      isNewOrganization: true,
    };
  }

  /**
   * Explicitly links a Google account after verifying the user's existing password.
   */
  async linkGoogleAccount(
    input: GoogleLinkInput,
    authenticatedUserId?: string
  ): Promise<GoogleAuthResponse> {
    const identity = await verifyGoogleIdToken(input.idToken);
    assertFreshGoogleTokenJti(identity.jti);

    const user = await prisma.user.findUnique({
      where: { email: identity.email },
      include: { organization: true },
    });

    if (authenticatedUserId && user?.id !== authenticatedUserId) {
      throw new AppError("Account email does not match Google account", 403);
    }

    if (!user || !user.password) {
      throw new AppError("Invalid account credentials", 401);
    }

    if (isDemoAccountEmail(user.email) || isDemoAccountEmail(identity.email)) {
      throw new AppError(
        "Google account linking is disabled for the public demo account",
        403
      );
    }

    if (user.role === Role.SUPER_ADMIN) {
      throw new AppError(
        "Google account linking is not permitted for platform Super Admin accounts",
        403
      );
    }

    const validPassword = await bcrypt.compare(input.password, user.password);
    if (!validPassword) {
      throw new AppError("Invalid account credentials", 401);
    }

    this.assertAccountActive(user);

    if (user.googleId && user.googleId !== identity.sub) {
      throw new AppError(
        "A different Google account is already linked to this email",
        409
      );
    }

    const conflict = await prisma.user.findUnique({
      where: { googleId: identity.sub },
      select: { id: true },
    });
    if (conflict && conflict.id !== user.id) {
      throw new AppError(
        "This Google account is already linked to another user",
        409
      );
    }

    const now = new Date();
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: {
        googleId: identity.sub,
        emailVerified: true,
        emailVerifiedAt: user.emailVerifiedAt ?? now,
      },
      include: { organization: true },
    });

    const { accessToken, refreshToken } = await this.issueSessionTokens(
      updatedUser
    );

    return {
      accessToken,
      refreshToken,
      user: this.buildAuthUser(updatedUser),
      ...(updatedUser.organization
        ? {
            organization: {
              id: updatedUser.organization.id,
              name: updatedUser.organization.name,
              slug: updatedUser.organization.slug,
              plan: updatedUser.organization.plan,
            },
          }
        : {}),
      isNewOrganization: false,
    };
  }

  /**
   * Sends a 6-digit password recovery OTP while returning an enumeration-safe
   * generic response for missing, disabled, or cooldown-throttled emails.
   */
  async requestPasswordReset(
    input: ForgotPasswordInput
  ): Promise<{ message: string; resendCooldownSeconds: number }> {
    const email = input.email.trim().toLowerCase();
    const genericResponse = {
      message:
        "If an active account matches that email, a 6-digit password reset code has been sent.",
      resendCooldownSeconds: Math.floor(OTP_RESEND_COOLDOWN_MS / 1000),
    };

    const user = await prisma.user.findUnique({
      where: { email },
      include: { organization: { select: { isActive: true } } },
    });

    if (
      !user ||
      !user.isActive ||
      user.role === Role.SUPER_ADMIN ||
      isDemoAccountEmail(user.email) ||
      !user.emailVerified ||
      !user.organization?.isActive
    ) {
      return genericResponse;
    }

    try {
      await verifyEmailDomainDeliverable(email);
    } catch {
      // Preserve enumeration-safe generic response without consuming Brevo quota.
      return genericResponse;
    }

    const now = new Date();
    const cooldownCutoff = new Date(now.getTime() - OTP_RESEND_COOLDOWN_MS);
    const otp = generateSixDigitOtp();
    const otpHash = hashOtp(EmailOtpPurpose.PASSWORD_RESET, email, otp);

    const createdOtp = await prisma.$transaction(async (tx) => {
      const latestActive = await tx.emailOtp.findFirst({
        where: {
          email,
          purpose: EmailOtpPurpose.PASSWORD_RESET,
          consumedAt: null,
        },
        orderBy: { createdAt: "desc" },
        select: { id: true, lastSentAt: true },
      });

      if (latestActive && latestActive.lastSentAt > cooldownCutoff) {
        return null;
      }

      await tx.emailOtp.updateMany({
        where: {
          email,
          purpose: EmailOtpPurpose.PASSWORD_RESET,
          consumedAt: null,
        },
        data: { consumedAt: now },
      });

      return tx.emailOtp.create({
        data: {
          email,
          purpose: EmailOtpPurpose.PASSWORD_RESET,
          otpHash,
          attempts: 0,
          maxAttempts: OTP_MAX_ATTEMPTS,
          lastSentAt: now,
          expiresAt: new Date(now.getTime() + OTP_EXPIRY_MS),
        },
        select: { id: true },
      });
    });

    if (!createdOtp) {
      return genericResponse;
    }

    try {
      await this.emailService.sendPasswordResetOtpEmail({
        toEmail: email,
        name: user.name,
        otp,
      });
    } catch (error) {
      await prisma.emailOtp
        .delete({ where: { id: createdOtp.id } })
        .catch(() => {});
      throw error;
    }

    return genericResponse;
  }

  /**
   * Verifies the 6-digit password reset OTP and issues a short-lived,
   * single-use PasswordResetSession token.
   */
  async verifyPasswordResetOtp(
    input: VerifyResetOtpInput
  ): Promise<VerifyResetOtpResponse> {
    const email = input.email.trim().toLowerCase();
    const otp = input.otp.trim();
    const now = new Date();

    const record = await prisma.emailOtp.findFirst({
      where: {
        email,
        purpose: EmailOtpPurpose.PASSWORD_RESET,
        consumedAt: null,
      },
      orderBy: { createdAt: "desc" },
    });

    if (!record || record.expiresAt <= now || record.attempts >= record.maxAttempts) {
      throw new AppError("Invalid or expired verification code", 400);
    }

    if (!otpHashesMatch(record.otpHash, EmailOtpPurpose.PASSWORD_RESET, email, otp)) {
      const nextAttempts = record.attempts + 1;
      await prisma.emailOtp.updateMany({
        where: { id: record.id, consumedAt: null },
        data: {
          attempts: { increment: 1 },
          ...(nextAttempts >= record.maxAttempts ? { consumedAt: now } : {}),
        },
      });
      throw new AppError(
        nextAttempts >= record.maxAttempts
          ? "Too many verification attempts. Please request a new code."
          : "Invalid verification code",
        400
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
      include: { organization: { select: { isActive: true } } },
    });
    if (
      !user ||
      user.role === Role.SUPER_ADMIN ||
      isDemoAccountEmail(user.email) ||
      !user.emailVerified
    ) {
      throw new AppError("Invalid or expired verification code", 400);
    }
    this.assertAccountActive(user);

    const resetToken = generateResetSessionToken();
    const tokenHash = hashResetSessionToken(resetToken);

    await prisma.$transaction(async (tx) => {
      const consumed = await tx.emailOtp.updateMany({
        where: {
          id: record.id,
          consumedAt: null,
          expiresAt: { gt: now },
          attempts: { lt: record.maxAttempts },
        },
        data: { consumedAt: now },
      });

      if (consumed.count !== 1) {
        throw new AppError("Invalid or expired verification code", 400);
      }

      await tx.passwordResetSession.updateMany({
        where: { userId: user.id, consumedAt: null },
        data: { consumedAt: now },
      });

      await tx.passwordResetSession.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt: new Date(now.getTime() + RESET_SESSION_EXPIRY_MS),
        },
      });
    });

    return {
      resetToken,
      expiresInSeconds: Math.floor(RESET_SESSION_EXPIRY_MS / 1000),
    };
  }

  /**
   * Resets a user's password using an atomic single-use PasswordResetSession
   * and revokes all active refresh sessions.
   */
  async resetPassword(
    input: ResetPasswordInput
  ): Promise<{ message: string }> {
    if (input.newPassword !== input.confirmPassword) {
      throw new AppError("Passwords do not match", 400);
    }

    const tokenHash = hashResetSessionToken(input.resetToken);
    const now = new Date();
    const session = await prisma.passwordResetSession.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: { organization: { select: { isActive: true } } },
        },
      },
    });

    if (!session || session.consumedAt || session.expiresAt <= now) {
      throw new AppError("Reset token is invalid or has expired", 400);
    }

    if (
      session.user.role === Role.SUPER_ADMIN ||
      isDemoAccountEmail(session.user.email) ||
      !session.user.emailVerified
    ) {
      throw new AppError("Reset token is invalid or has expired", 400);
    }

    this.assertAccountActive(session.user);
    const hashedPassword = await bcrypt.hash(input.newPassword, BCRYPT_ROUNDS);

    await prisma.$transaction(async (tx) => {
      const consumed = await tx.passwordResetSession.updateMany({
        where: {
          id: session.id,
          consumedAt: null,
          expiresAt: { gt: now },
        },
        data: { consumedAt: now },
      });

      if (consumed.count !== 1) {
        throw new AppError("Reset token is invalid or has expired", 400);
      }

      await tx.passwordResetSession.updateMany({
        where: { userId: session.userId, consumedAt: null },
        data: { consumedAt: now },
      });

      await tx.user.update({
        where: { id: session.userId },
        data: {
          password: hashedPassword,
          refreshToken: null,
        },
      });
    });

    return {
      message:
        "Password reset successfully. Please sign in with your new password.",
    };
  }

  /**
   * Changes password for an authenticated user after verifying current password
   * (or Google reauthentication for passwordless Google-only accounts) and revokes refresh sessions.
   */
  async changePassword(
    userId: string,
    input: ChangePasswordInput
  ): Promise<{ message: string }> {
    if (input.newPassword !== input.confirmPassword) {
      throw new AppError("Passwords do not match", 400);
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { organization: { select: { isActive: true } } },
    });
    if (!user) {
      throw new AppError("User not found", 404);
    }

    if (isDemoAccountEmail(user.email)) {
      throw new AppError(
        "Password changes are disabled for the public demo account",
        403
      );
    }

    this.assertAccountActive(user);

    if (user.password) {
      if (!input.currentPassword) {
        throw new AppError("Current password is required", 400);
      }
      const matches = await bcrypt.compare(input.currentPassword, user.password);
      if (!matches) {
        throw new AppError("Current password is incorrect", 401);
      }
    } else {
      if (!input.googleIdToken) {
        throw new AppError(
          "Google reauthentication is required for Google-only accounts",
          400
        );
      }
      const identity = await verifyGoogleIdToken(input.googleIdToken);
      assertFreshGoogleTokenJti(identity.jti);
      if (!user.googleId || identity.sub !== user.googleId || identity.email !== user.email) {
        throw new AppError("Google reauthentication failed", 401);
      }
    }

    const hashedPassword = await bcrypt.hash(input.newPassword, BCRYPT_ROUNDS);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        refreshToken: null,
      },
    });

    return {
      message: "Password updated successfully. Active sessions have been revoked.",
    };
  }

  async refreshToken(refreshToken: string): Promise<RefreshTokenResponse> {
    if (!refreshToken) {
      throw new AppError("Refresh token missing", 401);
    }

    const decoded = verifyRefreshToken(refreshToken);

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      include: { organization: true },
    });

    if (!user) {
      throw new AppError("User not found", 404);
    }

    const tokenValid = isDemoAccountEmail(user.email)
      ? hasMatchingDemoRefreshSession(user.refreshToken, refreshToken)
      : this.refreshTokensMatch(user.refreshToken, refreshToken);

    if (!tokenValid) {
      throw new AppError("Invalid refresh token", 401);
    }

    this.assertAccountActive(user);

    const { accessToken, refreshToken: newRefreshToken } =
      await this.issueSessionTokens(user, refreshToken);

    return {
      accessToken,
      refreshToken: newRefreshToken,
    };
  }

  async logout(
    userId: string,
    incomingRefreshToken?: string
  ): Promise<LogoutResponse> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, refreshToken: true },
    });

    if (user && isDemoAccountEmail(user.email)) {
      if (incomingRefreshToken) {
        const nextStored = removeDemoRefreshSession(
          user.refreshToken,
          incomingRefreshToken
        );
        if (nextStored !== user.refreshToken) {
          await prisma.user.update({
            where: { id: userId },
            data: { refreshToken: nextStored },
          });
        }
      }
      return {
        message: "Logged out successfully",
      };
    }

    if (user) {
      await prisma.user.update({
        where: { id: userId },
        data: { refreshToken: null },
      });
    }

    return {
      message: "Logged out successfully",
    };
  }

  private async generateUniqueOrganizationSlug(
    organizationName: string
  ): Promise<string> {
    const baseSlug = generateSlug(organizationName);

    if (!baseSlug) {
      throw new AppError("Organization name is invalid", 400);
    }

    let slug = baseSlug;
    let suffix = 2;

    while (
      await prisma.organization.findUnique({
        where: { slug },
      })
    ) {
      slug = `${baseSlug}-${suffix}`;
      suffix++;
    }

    return slug;
  }
}
