import { useState } from "react";
import { Eye, EyeOff, GraduationCap } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { z } from "zod";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuthStore } from "@/store/auth.store";
import { getApiErrorMessage } from "@/utils/apiError";
import { AuthService } from "../services/auth.service";

const registerSchema = z.object({
  organizationName: z
    .string()
    .trim()
    .min(3, "Organization name must be at least 3 characters")
    .max(100),
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(100),
  email: z.string().trim().email("Invalid email format"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Password must contain an uppercase letter")
    .regex(/[a-z]/, "Password must contain a lowercase letter")
    .regex(/[0-9]/, "Password must contain a number")
    .regex(/[^A-Za-z0-9]/, "Password must contain a special character"),
});

type RegisterFormData = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();
  const { accessToken, user, login } = useAuthStore();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      organizationName: "",
      name: "",
      email: "",
      password: "",
    },
  });

  if (accessToken && user) {
    return <Navigate to="/" replace />;
  }

  async function onSubmit(data: RegisterFormData) {
    try {
      const response = await AuthService.register(data);
      login(response.accessToken, response.refreshToken, {
        ...response.user,
        organizationId: response.organization.id,
        organizationName: response.organization.name,
        organizationSlug: response.organization.slug,
      });
      toast.success("Organization created successfully");
      navigate("/", { replace: true });
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Registration failed"));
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
          <div className="mb-6 space-y-2 text-center">
            <h2 className="text-2xl font-bold sm:text-3xl">
              Create Workspace
            </h2>
            <p className="text-sm text-muted-foreground">
              Register your educational institution on NEXORA
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="text-sm font-medium">Organization Name</label>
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
              <label className="text-sm font-medium">Admin Name</label>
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
                  aria-label={showPassword ? "Hide password" : "Show password"}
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

            <Button
              type="submit"
              className="h-11 w-full"
              size="lg"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Creating Workspace..." : "Create Organization"}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link to="/auth/login" className="font-medium text-primary hover:underline">
              Sign in
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
