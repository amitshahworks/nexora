import { useEffect, useState } from "react";
import axios from "axios";
import { Eye, EyeOff, GraduationCap } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAuthStore } from "@/store/auth.store";
import { getApiErrorMessage } from "@/utils/apiError";
import GoogleSignInButton from "../components/GoogleSignInButton";
import { useLogin } from "../hooks/useLogin";
import { loginSchema, type LoginFormData } from "../schemas/login.schema";
import { AuthService } from "../services/auth.service";

const DEMO_EMAIL = import.meta.env.VITE_DEMO_EMAIL?.trim() ?? "";
const DEMO_PASSWORD = import.meta.env.VITE_DEMO_PASSWORD ?? "";
const HAS_DEMO_ACCOUNT = Boolean(DEMO_EMAIL && DEMO_PASSWORD);

export default function LoginPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [googlePending, setGooglePending] = useState(false);
  const [pendingGoogleToken, setPendingGoogleToken] = useState<string | null>(
    null
  );
  const [linkPassword, setLinkPassword] = useState("");
  const [linkingGoogle, setLinkingGoogle] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isDemoMode = searchParams.get("demo") === "true";

  const { accessToken, user, login } = useAuthStore();

  const {
    register,
    handleSubmit,
    setValue,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const { handleLogin } = useLogin();

  useEffect(() => {
    if (!isDemoMode || !HAS_DEMO_ACCOUNT) {
      return;
    }

    setValue("email", DEMO_EMAIL, { shouldValidate: true, shouldDirty: true });
    setValue("password", DEMO_PASSWORD, {
      shouldValidate: true,
      shouldDirty: true,
    });
    clearErrors();
  }, [isDemoMode, setValue, clearErrors]);

  if (accessToken && user) {
    return <Navigate to="/" replace />;
  }

  const useDemoAccount = () => {
    setValue("email", DEMO_EMAIL, { shouldValidate: true, shouldDirty: true });
    setValue("password", DEMO_PASSWORD, {
      shouldValidate: true,
      shouldDirty: true,
    });
    clearErrors();
  };

  async function handleGoogleCredential(idToken: string) {
    setGooglePending(true);
    try {
      const response = await AuthService.googleAuth({ idToken });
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
          ? "Google workspace created successfully"
          : "Signed in with Google"
      );
      navigate("/", { replace: true });
    } catch (error: unknown) {
      if (
        axios.isAxiosError(error) &&
        error.response?.data?.code === "GOOGLE_LINK_VERIFICATION_REQUIRED"
      ) {
        setPendingGoogleToken(idToken);
        setLinkPassword("");
        return;
      }
      toast.error(getApiErrorMessage(error, "Google sign-in failed"));
    } finally {
      setGooglePending(false);
    }
  }

  async function handleConfirmGoogleLink(e: React.FormEvent) {
    e.preventDefault();
    if (!pendingGoogleToken || !linkPassword) return;
    setLinkingGoogle(true);
    try {
      const response = await AuthService.linkGoogleAccount({
        idToken: pendingGoogleToken,
        password: linkPassword,
      });
      setPendingGoogleToken(null);
      setLinkPassword("");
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
      toast.success("Google account linked and signed in");
      navigate("/", { replace: true });
    } catch (error) {
      toast.error(
        getApiErrorMessage(error, "Unable to verify password for account link")
      );
    } finally {
      setLinkingGoogle(false);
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
          AI Powered Admission CRM for Educational Institutes.
        </p>

        <div className="mt-12 space-y-3 text-center">
          <p>✓ Lead Management</p>
          <p>✓ Follow Ups</p>
          <p>✓ Analytics Dashboard</p>
          <p>✓ WhatsApp Automation</p>
          <p>✓ AI Calling</p>
        </div>
      </div>

      <div className="flex items-center justify-center bg-gradient-to-br from-background via-muted/20 to-primary/5 p-4 sm:p-6">
        <Card className="w-full max-w-md border-0 p-5 shadow-2xl sm:p-8">
          <div className="mb-8 space-y-2 text-center">
            <h2 className="text-2xl font-bold sm:text-3xl">Welcome Back</h2>

            <p className="text-sm text-muted-foreground sm:text-base">
              Sign in to your account
            </p>
          </div>

          <form onSubmit={handleSubmit(handleLogin)} className="space-y-5">
            <div>
              <label className="text-sm font-medium">Email</label>

              <Input
                {...register("email")}
                type="email"
                placeholder="name@example.com"
                className="mt-2"
                autoComplete="email"
              />

              {errors.email && (
                <p className="mt-1 text-sm text-destructive">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label className="text-sm font-medium">Password</label>
                <Link
                  to="/auth/forgot-password"
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Forgot password?
                </Link>
              </div>

              <div className="relative mt-2">
                <Input
                  {...register("password")}
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  className="pr-10"
                  autoComplete="current-password"
                />

                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((current) => !current)}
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

            <Button
              type="submit"
              className="h-11 w-full"
              size="lg"
              disabled={isSubmitting || googlePending}
            >
              {isSubmitting ? "Signing In..." : "Sign In"}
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
            mode="continue"
            disabled={isSubmitting || googlePending}
            onCredential={handleGoogleCredential}
          />

          {HAS_DEMO_ACCOUNT && (
            <>
              <div className="my-6 flex items-center gap-3">
                <div className="h-px flex-1 bg-border" />

                <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Demo Access
                </span>

                <div className="h-px flex-1 bg-border" />
              </div>

              <div className="rounded-xl border border-dashed bg-muted/30 p-4">
                <div className="space-y-1">
                  <h3 className="font-semibold">Try NEXORA instantly</h3>

                  <p className="text-sm text-muted-foreground">
                    {isDemoMode
                      ? "Demo credentials are prefilled above. Click Sign In to explore."
                      : "Use the configured demo account to explore the application."}
                  </p>
                </div>

                <div className="mt-4 space-y-2 rounded-lg bg-background p-3 text-sm">
                  <p className="break-all">
                    <span className="font-medium">Email:</span> {DEMO_EMAIL}
                  </p>
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  className="mt-4 w-full"
                  onClick={useDemoAccount}
                >
                  Use Demo Account
                </Button>
              </div>
            </>
          )}

          <p className="mt-6 text-center text-sm text-muted-foreground">
            New organization?{" "}
            <Link
              to="/auth/register"
              className="font-medium text-primary hover:underline"
            >
              Create a workspace
            </Link>
          </p>

          <div className="mt-3 flex items-center justify-center gap-4 text-sm text-muted-foreground">
            <span>© 2026 Nexora CRM</span>
            <span>·</span>
            <Link to="/pricing" className="text-primary hover:underline">
              View Pricing & Plans
            </Link>
          </div>
        </Card>
      </div>

      <Dialog
        open={Boolean(pendingGoogleToken)}
        onOpenChange={(open) => {
          if (!open && !linkingGoogle) {
            setPendingGoogleToken(null);
            setLinkPassword("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Password to Link Google</DialogTitle>
            <DialogDescription>
              An account with this email already exists. Enter your existing
              NEXORA password to securely link Google Sign-In.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleConfirmGoogleLink} className="space-y-4 py-1">
            <div>
              <label className="text-sm font-medium">Existing Password</label>
              <Input
                type="password"
                value={linkPassword}
                onChange={(e) => setLinkPassword(e.target.value)}
                placeholder="Enter your password"
                className="mt-1.5"
                autoComplete="current-password"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={linkingGoogle}
                onClick={() => {
                  setPendingGoogleToken(null);
                  setLinkPassword("");
                }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={linkingGoogle || !linkPassword}
              >
                {linkingGoogle ? "Verifying..." : "Link & Sign In"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
