import { useState } from "react";
import {
  Eye,
  EyeOff,
  GraduationCap,
} from "lucide-react";

import {
  useForm,
} from "react-hook-form";

import {
  zodResolver,
} from "@hookform/resolvers/zod";

import {
  loginSchema,
  type LoginFormData,
} from "../schemas/login.schema";

import {
  useLogin,
} from "../hooks/useLogin";

import {
  Button,
} from "@/components/ui/button";

import {
  Input,
} from "@/components/ui/input";

import {
  Card,
} from "@/components/ui/card";

export default function LoginPage() {
  const [showPassword,
    setShowPassword] =
    useState(false);

  const {
    register,
    handleSubmit,
    formState: {
      errors,
      isSubmitting,
    },
  } = useForm<LoginFormData>({
    resolver:
      zodResolver(
        loginSchema
      ),
  });

  console.log(errors);

  const {
    handleLogin,
  } = useLogin();

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* Left Section */}
      <div className="hidden lg:flex flex-col justify-center items-center bg-gradient-to-br from-primary to-blue-700 text-white p-12">
        <div className="mb-8 h-20 w-20 rounded-3xl bg-white/20 flex items-center justify-center">
          <GraduationCap className="h-10 w-10" />
        </div>

        <h1 className="text-5xl font-bold">
          NEXORA
        </h1>

        <p className="mt-4 text-lg text-center max-w-md opacity-90">
          AI Powered Admission CRM
          for Educational Institutes.
        </p>

        <div className="mt-12 space-y-3 text-center">
          <p>✓ Lead Management</p>
          <p>✓ Follow Ups</p>
          <p>✓ Analytics Dashboard</p>
          <p>✓ WhatsApp Automation</p>
          <p>✓ AI Calling</p>
        </div>
      </div>

      {/* Right Section */}
      <div className="flex justify-center items-center p-6 bg-gradient-to-br from-background via-muted/20 to-primary/5">
        <Card className="w-full max-w-md p-8 shadow-2xl border-0">
          <div className="space-y-2 text-center mb-8">
            <h2 className="text-3xl font-bold">
              Welcome Back
            </h2>

            <p className="text-muted-foreground">
              Sign in to your account
            </p>
          </div>

          <form
            onSubmit={handleSubmit(
              handleLogin
            )}
            className="space-y-5"
          >
            {/* Email */}
            <div>
              <label className="text-sm font-medium">
                Email
              </label>

              <Input
                {...register(
                  "email"
                )}
                type="email"
                placeholder="name@example.com"
                className="mt-2"
              />

              {errors.email && (
                <p className="text-sm text-red-500 mt-1">
                  {
                    errors.email
                      .message
                  }
                </p>
              )}
            </div>

            {/* Password */}
            <div>
              <label className="text-sm font-medium">
                Password
              </label>

              <div className="relative mt-2">
                <Input
                  {...register(
                    "password"
                  )}
                  type={
                    showPassword
                      ? "text"
                      : "password"
                  }
                  placeholder="••••••••"
                />

                <button
                  type="button"
                  className="absolute right-3 top-3 text-muted-foreground"
                  onClick={() =>
                    setShowPassword(
                      !showPassword
                    )
                  }
                >
                  {showPassword ? (
                    <EyeOff
                      size={18}
                    />
                  ) : (
                    <Eye
                      size={18}
                    />
                  )}
                </button>
              </div>

              {errors.password && (
                <p className="text-sm text-red-500 mt-1">
                  {
                    errors.password
                      .message
                  }
                </p>
              )}
            </div>

            {/* Button */}
            <Button
              type="submit"
              className="w-full h-11"
              size="lg"
              disabled={
                isSubmitting
              }
            >
              {isSubmitting
                ? "Signing In..."
                : "Sign In"}
            </Button>
          </form>

          <p className="text-center text-sm text-muted-foreground mt-6">
            © 2026 Nexora CRM
          </p>
        </Card>
      </div>
    </div>
  );
}