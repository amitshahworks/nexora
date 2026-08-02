import {
  Building2,
  LogOut,
  Moon,
  Shield,
  Sun,
  User,
} from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import {
  Button,
} from "@/components/ui/button";

import {
  useAuthStore,
} from "@/store/auth.store";

import {
  useNavigate,
} from "react-router-dom";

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
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Settings
        </h1>

        <p className="text-muted-foreground">
          Manage your account and application preferences.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Profile */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User size={18} />
              Profile
            </CardTitle>

            <CardDescription>
              Logged in account information.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div>
              <p className="text-sm text-muted-foreground">
                Name
              </p>

              <p className="font-medium">
                {user?.name}
              </p>
            </div>

            <div>
              <p className="text-sm text-muted-foreground">
                Email
              </p>

              <p className="font-medium">
                {user?.email}
              </p>
            </div>

            <div>
              <p className="text-sm text-muted-foreground">
                Role
              </p>

              <p className="font-medium">
                {user?.role}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Organization */}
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
            <div>
              <p className="text-sm text-muted-foreground">
                Organization
              </p>

              <p className="font-medium">
                {user?.organizationName ??
                  "Platform"}
              </p>
            </div>

            <div>
              <p className="text-sm text-muted-foreground">
                Organization ID
              </p>

              <p className="break-all text-sm">
                {user?.organizationId ??
                  "-"}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Theme */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sun size={18} />
              Appearance
            </CardTitle>

            <CardDescription>
              Theme support coming soon.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex gap-3">
            <Button
              variant="outline"
              disabled
            >
              <Sun
                size={16}
                className="mr-2"
              />
              Light
            </Button>

            <Button
              variant="outline"
              disabled
            >
              <Moon
                size={16}
                className="mr-2"
              />
              Dark
            </Button>
          </CardContent>
        </Card>

        {/* Security */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield size={18} />
              Security
            </CardTitle>

            <CardDescription>
              Manage your current session.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <Button
              variant="destructive"
              onClick={
                handleLogout
              }
            >
              <LogOut
                size={16}
                className="mr-2"
              />

              Logout
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}