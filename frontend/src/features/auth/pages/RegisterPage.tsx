import { useState } from "react";
import { Eye, EyeOff, GraduationCap } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuthStore } from "@/store/auth.store";
import { getApiErrorMessage } from "@/utils/apiError";
import GoogleSignInButton from "../components/GoogleSignInButton";
import OtpVerificationCard from "../components/OtpVerificationCard";
import {
  registerFormSchema,
  type RegisterFormData,
} from "../schemas/auth.schemas";
import { AuthService } from "../services/auth.service";

export default function RegisterPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [pendingRegistration, setPendingRegistration] =
    useState<RegisterFormData | null>(null);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resendingOtp, setResendingOtp] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [googlePending, setGooglePending] = useState(false);
  const navigate = useNavigate();
  const { accessToken, user, login } = useAuthStore();

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerFormSchema),
    mode: "onTouched",
    defaultValues: {
      organizationName: "",
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  if (accessToken && user) {
    return <Navigate to="/" replace />;
  }

  async function onSubmit(data: RegisterFormData) {
    try {
      const response = await AuthService.requestRegistrationOtp(data);
      setPendingRegistration({
        ...data,
        email: response.email,
      });
      setOtpError(null);
      toast.success("Verification code sent to your email");
    } catch (error) {
      toast.error(
        getApiErrorMessage(error, "Unable to send verification code")
      );
    }
  }

  async function handleVerifyOtp(otp: string) {
    if (!pendingRegistration) return;
    setVerifyingOtp(true);
    setOtpError(null);
    try {
      const response = await AuthService.verifyRegistrationOtp({
        email: pendingRegistration.email,
        otp,
      });
      login(response.accessToken, response.refreshToken, {
        ...response.user,
        organizationId: response.organization.id,
        organizationName: response.organization.name,
        organizationSlug: response.organization.slug,
        organizationPlan: response.organization.plan,
      });
      toast.success("Email verified & organization created");
      navigate("/", { replace: true });
    } catch (error) {
      const msg = getApiErrorMessage(error, "Verification failed");
      setOtpError(msg);
      toast.error(msg);
    } finally {
      setVerifyingOtp(false);
    }
  }

  async function handleResendOtp(): Promise<boolean> {
    if (!pendingRegistration) return false;
    setResendingOtp(true);
    setOtpError(null);
    try {
      await AuthService.requestRegistrationOtp(pendingRegistration);
      toast.success("A new 6-digit verification code has been sent");
      return true;
    } catch (error) {
      const msg = getApiErrorMessage(error, "Unable to resend verification code");
      setOtpError(msg);
      toast.error(msg);
      return false;
    } finally {
      setResendingOtp(false);
    }
  }

  async function handleGoogleSignup(idToken: string) {
    setGooglePending(true);
    try {
      const orgName = getValues("organizationName")?.trim();
      const response = await AuthService.googleAuth({
        idToken,
        ...(orgName && orgName.length >= 3 ? { organizationName: orgName } : {}),
      });
      login(response.accessToken, response.refreshToken, {
        ...response.user,
        organizationId:
          response.user.organizationId ?? response.organization?.id,
        organizationName:
          response.user.organizationName ?? response.organization?.name,
        organizationSlug:
          response.user.organizationSlug ?? response.organization?.slug,
        organizationPlan:
          response.user.organizationPlan ?? response.organization?.plan,
      });
      toast.success(
        response.isNewOrganization
          ? "Organization created with Google"
          : "Signed in with Google"
      );
      navigate("/", { replace: true });
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Google registration failed"));
    } finally {
      setGooglePending(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col items-center justify-center bg-gradient-to-br from-primary to-blue-700 p-12 text-white lg:flex">
        <div className="mb-8 flex h-20 w-20 items-center justify-center rounded-3xl bg-white/20">
          <GraduationCap className="h-10 w-10" />
        </div>

        <h1 className="text-5xl font-bold">NEXORA</h1>

        <p className="mt-4 max-w-md text-center text-lg opacity-90">
          Multi-Tenant CRM and Admissions Management for Educational Institutes.
        </p>
      </div>

      <div className="flex items-center justify-center bg-gradient-to-br from-background via-muted/20 to-primary/5 p-4 sm:p-6">
        <Card className="w-full max-w-md border-0 p-5 shadow-2xl sm:p-8">
          {pendingRegistration ? (
            <OtpVerificationCard
              email={pendingRegistration.email}
              title="Verify Your Email"
              description="Enter the 6-digit verification code sent to activate your NEXORA workspace:"
              submitLabel="Verify & Create Workspace"
              submitting={verifyingOtp}
              resending={resendingOtp}
              errorMessage={otpError}
              onVerify={handleVerifyOtp}
              onResend={handleResendOtp}
              onBack={() => {
                setPendingRegistration(null);
                setOtpError(null);
              }}
            />
          ) : (
            <>
              <div className="mb-6 space-y-2 text-center">
                <h2 className="text-2xl font-bold sm:text-3xl">
                  Create Workspace
                </h2>
                <p className="text-sm text-muted-foreground">
                  Register your educational institution on NEXORA
                </p>
              </div>

              <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
                <div>
                  <label className="text-sm font-medium">
                    Organization Name
                  </label>
                  <Input
                    {...register("organizationName")}
                    placeholder="Nexora University"
                    className="mt-1.5"
                  />
                  {errors.organizationName && (
                    <p className="mt-1 text-sm text-destructive">
                      {errors.organizationName.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="text-sm font-medium">Full Name</label>
                  <Input
                    {...register("name")}
                    placeholder="Your full name"
                    className="mt-1.5"
                  />
                  {errors.name && (
                    <p className="mt-1 text-sm text-destructive">
                      {errors.name.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="text-sm font-medium">Email</label>
                  <Input
                    {...register("email")}
                    type="email"
                    placeholder="admin@institute.edu"
                    className="mt-1.5"
                    autoComplete="email"
                  />
                  {errors.email && (
                    <p className="mt-1 text-sm text-destructive">
                      {errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="text-sm font-medium">Password</label>
                  <div className="relative mt-1.5">
                    <Input
                      {...register("password")}
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••"
                      className="pr-10"
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      onClick={() => setShowPassword((prev) => !prev)}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="mt-1 text-sm text-destructive">
                      {errors.password.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="text-sm font-medium">
                    Confirm Password
                  </label>
                  <div className="relative mt-1.5">
                    <Input
                      {...register("confirmPassword")}
                      type={showConfirmPassword ? "text" : "password"}
                      placeholder="••••••••"
                      className="pr-10"
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      aria-label={
                        showConfirmPassword ? "Hide password" : "Show password"
                      }
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                    >
                      {showConfirmPassword ? (
                        <EyeOff size={18} />
                      ) : (
                        <Eye size={18} />
                      )}
                    </button>
                  </div>
                  {errors.confirmPassword && (
                    <p className="mt-1 text-sm text-destructive">
                      {errors.confirmPassword.message}
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  className="h-11 w-full"
                  size="lg"
                  disabled={isSubmitting || googlePending}
                >
                  {isSubmitting
                    ? "Sending Verification Code..."
                    : "Send Verification Code"}
                </Button>
              </form>

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-border" />
                <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Or
                </span>
                <div className="h-px flex-1 bg-border" />
              </div>

              <GoogleSignInButton
                mode="signup"
                disabled={isSubmitting || googlePending}
                onCredential={handleGoogleSignup}
              />

              <p className="mt-6 text-center text-sm text-muted-foreground">
                Already have an account?{" "}
                <Link
                  to="/auth/login"
                  className="font-medium text-primary hover:underline"
                >
                  Sign in
                </Link>
                {" · "}
                <Link
                  to="/pricing"
                  className="font-medium text-primary hover:underline"
                >
                  Compare Plans
                </Link>
              </p>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
