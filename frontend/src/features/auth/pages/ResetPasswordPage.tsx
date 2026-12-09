import { useState } from "react";
import { ArrowLeft, Eye, EyeOff, GraduationCap, ShieldCheck } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuthStore } from "@/store/auth.store";
import { getApiErrorMessage } from "@/utils/apiError";
import {
  resetPasswordFormSchema,
  type ResetPasswordFormData,
} from "../schemas/auth.schemas";
import { AuthService } from "../services/auth.service";

interface ResetLocationState {
  resetToken?: string;
  email?: string;
}

export default function ResetPasswordPage() {
  const { accessToken, user } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();
  const state = (location.state as ResetLocationState | null) ?? {};

  const [resetToken] = useState<string>(state.resetToken ?? "");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [completed, setCompleted] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormData>({
    resolver: zodResolver(resetPasswordFormSchema),
    defaultValues: {
      newPassword: "",
      confirmPassword: "",
    },
  });

  if (accessToken && user) {
    return <Navigate to="/" replace />;
  }

  async function onSubmit(data: ResetPasswordFormData) {
    if (!resetToken) {
      toast.error("Please verify your recovery code first.");
      navigate("/auth/forgot-password", { replace: true });
      return;
    }

    try {
      const response = await AuthService.resetPassword({
        resetToken,
        newPassword: data.newPassword,
        confirmPassword: data.confirmPassword,
      });
      setCompleted(true);
      toast.success(response.message);
      navigate("/auth/login", { replace: true });
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Unable to reset password"));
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
          Choose a strong password to restore secure access to your account.
        </p>
      </div>

      <div className="flex items-center justify-center bg-gradient-to-br from-background via-muted/20 to-primary/5 p-4 sm:p-6">
        <Card className="w-full max-w-md border-0 p-5 shadow-2xl sm:p-8">
          {!resetToken ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <ShieldCheck size={22} />
              </div>
              <h2 className="text-2xl font-bold">Verification Required</h2>
              <p className="text-sm text-muted-foreground">
                Your recovery session is missing or expired. Request and verify a
                6-digit reset code first.
              </p>
              <Button
                className="w-full"
                onClick={() =>
                  navigate("/auth/forgot-password", { replace: true })
                }
              >
                Go to Forgot Password
              </Button>
            </div>
          ) : completed ? (
            <div className="space-y-4 text-center">
              <h2 className="text-2xl font-bold">Password Updated</h2>
              <p className="text-sm text-muted-foreground">
                Your password has been reset and previous sessions were revoked.
              </p>
              <Button
                className="w-full"
                onClick={() => navigate("/auth/login", { replace: true })}
              >
                Sign In
              </Button>
            </div>
          ) : (
            <>
              <div className="mb-6 space-y-2 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <ShieldCheck size={22} />
                </div>
                <h2 className="text-2xl font-bold sm:text-3xl">
                  Reset Password
                </h2>
                {state.email && (
                  <p className="break-all text-sm text-muted-foreground">
                    Account: {state.email}
                  </p>
                )}
              </div>

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div>
                  <label className="text-sm font-medium">New Password</label>
                  <div className="relative mt-1.5">
                    <Input
                      {...register("newPassword")}
                      type={showNew ? "text" : "password"}
                      placeholder="••••••••"
                      className="pr-10"
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      aria-label={showNew ? "Hide password" : "Show password"}
                      onClick={() => setShowNew((prev) => !prev)}
                    >
                      {showNew ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {errors.newPassword && (
                    <p className="mt-1 text-sm text-destructive">
                      {errors.newPassword.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="text-sm font-medium">
                    Confirm New Password
                  </label>
                  <div className="relative mt-1.5">
                    <Input
                      {...register("confirmPassword")}
                      type={showConfirm ? "text" : "password"}
                      placeholder="••••••••"
                      className="pr-10"
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      aria-label={showConfirm ? "Hide password" : "Show password"}
                      onClick={() => setShowConfirm((prev) => !prev)}
                    >
                      {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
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
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Resetting Password..." : "Reset Password"}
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
