import { useState } from "react";
import { ArrowLeft, GraduationCap, KeyRound } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuthStore } from "@/store/auth.store";
import { getApiErrorMessage } from "@/utils/apiError";
import OtpVerificationCard from "../components/OtpVerificationCard";
import {
  forgotPasswordEmailSchema,
  type ForgotPasswordEmailFormData,
} from "../schemas/auth.schemas";
import { AuthService } from "../services/auth.service";

export default function ForgotPasswordPage() {
  const { accessToken, user } = useAuthStore();
  const navigate = useNavigate();

  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resendingOtp, setResendingOtp] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordEmailFormData>({
    resolver: zodResolver(forgotPasswordEmailSchema),
    mode: "onTouched",
    defaultValues: { email: "" },
  });

  if (accessToken && user) {
    return <Navigate to="/" replace />;
  }

  async function onSubmitEmail(data: ForgotPasswordEmailFormData) {
    const normalized = data.email.trim().toLowerCase();
    try {
      const response = await AuthService.forgotPassword(normalized);
      setSubmittedEmail(normalized);
      setOtpError(null);
      toast.success(response.message);
    } catch (error) {
      toast.error(
        getApiErrorMessage(error, "Unable to process password recovery request")
      );
    }
  }

  async function handleVerifyResetOtp(otp: string) {
    if (!submittedEmail) return;
    setVerifyingOtp(true);
    setOtpError(null);
    try {
      const result = await AuthService.verifyResetOtp({
        email: submittedEmail,
        otp,
      });
      toast.success("Code verified. Choose your new password.");
      navigate("/auth/reset-password", {
        replace: true,
        state: {
          resetToken: result.resetToken,
          email: submittedEmail,
        },
      });
    } catch (error) {
      const msg = getApiErrorMessage(error, "Invalid or expired reset code");
      setOtpError(msg);
      toast.error(msg);
    } finally {
      setVerifyingOtp(false);
    }
  }

  async function handleResendOtp(): Promise<boolean> {
    if (!submittedEmail) return false;
    setResendingOtp(true);
    setOtpError(null);
    try {
      const result = await AuthService.forgotPassword(submittedEmail);
      toast.success(result.message);
      return true;
    } catch (error) {
      const msg = getApiErrorMessage(error, "Unable to resend reset code");
      setOtpError(msg);
      toast.error(msg);
      return false;
    } finally {
      setResendingOtp(false);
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
          Secure password recovery with one-time verification and instant session
          revocation.
        </p>
      </div>

      <div className="flex items-center justify-center bg-gradient-to-br from-background via-muted/20 to-primary/5 p-4 sm:p-6">
        <Card className="w-full max-w-md border-0 p-5 shadow-2xl sm:p-8">
          {submittedEmail ? (
            <OtpVerificationCard
              email={submittedEmail}
              title="Enter Recovery Code"
              description="If an active account matches your email, enter the 6-digit code we sent:"
              submitLabel="Verify Recovery Code"
              submitting={verifyingOtp}
              resending={resendingOtp}
              errorMessage={otpError}
              onVerify={handleVerifyResetOtp}
              onResend={handleResendOtp}
              onBack={() => {
                setSubmittedEmail(null);
                setOtpError(null);
              }}
            />
          ) : (
            <>
              <div className="mb-6 space-y-2 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <KeyRound size={22} />
                </div>
                <h2 className="text-2xl font-bold sm:text-3xl">
                  Forgot Password
                </h2>
                <p className="text-sm text-muted-foreground">
                  Enter your registered email to receive a 6-digit reset code.
                </p>
              </div>

              <form
                onSubmit={handleSubmit(onSubmitEmail)}
                noValidate
                className="space-y-4"
              >
                <div>
                  <label className="text-sm font-medium">Registered Email</label>
                  <Input
                    {...register("email")}
                    type="email"
                    placeholder="name@institute.edu"
                    className="mt-1.5"
                    autoComplete="email"
                  />
                  {errors.email && (
                    <p className="mt-1 text-sm text-destructive">
                      {errors.email.message}
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  className="h-11 w-full"
                  size="lg"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Sending Code..." : "Send Reset Code"}
                </Button>
              </form>

              <p className="mt-6 text-center text-sm text-muted-foreground">
                <Link
                  to="/auth/login"
                  className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
                >
                  <ArrowLeft size={14} />
                  Back to Sign In
                </Link>
              </p>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
