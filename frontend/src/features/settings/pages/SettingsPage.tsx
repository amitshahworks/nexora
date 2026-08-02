import {
  Building2,
  Database,
  LogOut,
  Moon,
  Server,
  Shield,
  Sun,
  User,
} from "lucide-react";

import {
  useNavigate,
} from "react-router-dom";

import {
  Button,
} from "@/components/ui/button";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import {
  useAuthStore,
} from "@/store/auth.store";

export default function SettingsPage() {
  const navigate =
    useNavigate();

  const user =
    useAuthStore(
      (state) => state.user
    );

  const logout =
    useAuthStore(
      (state) => state.logout
    );

  const isSuperAdmin =
    user?.role ===
    "SUPER_ADMIN";

  function handleLogout() {
    logout();

    navigate(
      "/auth/login",
      {
        replace: true,
      }
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-primary">
          {isSuperAdmin
            ? "Platform administration"
            : "Workspace preferences"}
        </p>

        <h1 className="page-heading mt-1">
          {isSuperAdmin
            ? "Platform Settings"
            : "Settings"}
        </h1>

        <p className="page-description">
          {isSuperAdmin
            ? "Review your platform account, deployment information, and security controls."
            : "Manage your account, organization context, and application preferences."}
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User size={18} />
              Profile
            </CardTitle>

            <CardDescription>
              Logged-in account information.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <SettingValue
              label="Name"
              value={
                user?.name ??
                "Not available"
              }
            />

            <SettingValue
              label="Email"
              value={
                user?.email ??
                "Not available"
              }
            />

            <SettingValue
              label="Role"
              value={
                user?.role ??
                "Not available"
              }
            />
          </CardContent>
        </Card>

        {isSuperAdmin ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Server size={18} />
                Platform
              </CardTitle>

              <CardDescription>
                Current NEXORA environment information.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              <SettingValue
                label="Application"
                value="NEXORA"
              />

              <SettingValue
                label="Environment"
                value="Production"
              />

              <SettingValue
                label="Version"
                value="v1.0.0"
              />

              <SettingValue
                label="Scope"
                value="Multi-tenant platform"
              />
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 size={18} />
                Organization
              </CardTitle>

              <CardDescription>
                Current workspace information.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              <SettingValue
                label="Organization"
                value={
                  user?.organizationName ??
                  "Not available"
                }
              />

              <SettingValue
                label="Workspace slug"
                value={
                  user?.organizationSlug ??
                  "Not available"
                }
              />

              <SettingValue
                label="Organization ID"
                value={
                  user?.organizationId ??
                  "Not available"
                }
                breakValue
              />
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sun size={18} />
              Appearance
            </CardTitle>

            <CardDescription>
              Theme controls are planned for a future release.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <div className="grid grid-cols-2 gap-3 sm:flex">
              <Button
                type="button"
                variant="outline"
                disabled
              >
                <Sun size={16} />
                Light
              </Button>

              <Button
                type="button"
                variant="outline"
                disabled
              >
                <Moon size={16} />
                Dark
              </Button>
            </div>
          </CardContent>
        </Card>

        {isSuperAdmin && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Database size={18} />
                Infrastructure
              </CardTitle>

              <CardDescription>
                Production services used by the platform.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              <SettingValue
                label="Frontend"
                value="Vercel"
              />

              <SettingValue
                label="Backend"
                value="Render"
              />

              <SettingValue
                label="Database"
                value="Neon PostgreSQL"
              />
            </CardContent>
          </Card>
        )}

        <Card
          className={
            isSuperAdmin
              ? "lg:col-span-2"
              : undefined
          }
        >
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield size={18} />
              Security
            </CardTitle>

            <CardDescription>
              End the current authenticated session.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <div className="flex flex-col gap-4 rounded-2xl border border-destructive/15 bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium">
                  Logout from NEXORA
                </p>

                <p className="mt-1 text-sm text-muted-foreground">
                  You will need to sign in again to access the dashboard.
                </p>
              </div>

              <Button
                type="button"
                variant="destructive"
                className="w-full sm:w-auto"
                onClick={
                  handleLogout
                }
              >
                <LogOut size={16} />
                Logout
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

interface SettingValueProps {
  label: string;
  value: string;
  breakValue?: boolean;
}

function SettingValue({
  label,
  value,
  breakValue = false,
}: SettingValueProps) {
  return (
    <div className="rounded-xl border border-border/70 bg-muted/25 px-4 py-3">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>

      <p
        className={[
          "mt-1 font-medium",
          breakValue
            ? "break-all text-sm"
            : "",
        ].join(" ")}
      >
        {value}
      </p>
    </div>
  );
}