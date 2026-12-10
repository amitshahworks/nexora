import { useEffect, useState } from "react";
import {
  Building2,
  LogOut,
  MessageCircle,
  Moon,
  Plus,
  Server,
  Shield,
  Sun,
  Trash2,
  User,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AuthService } from "@/features/auth/services/auth.service";
import GoogleSignInButton from "@/features/auth/components/GoogleSignInButton";
import { strongPasswordSchema } from "@/features/auth/schemas/auth.schemas";
import {
  createCommunicationProvider,
  deleteCommunicationProvider,
  getCommunicationProviders,
  updateCommunicationProvider,
} from "@/features/communication/api/providers";
import type {
  CommunicationChannel,
  CommunicationProvider,
} from "@/features/communication/types/communication.types";
import { api } from "@/services/api";
import { queryClient } from "@/services/queryClient";
import { useAuthStore } from "@/store/auth.store";
import { getApiErrorMessage } from "@/utils/apiError";

const DEMO_EMAIL =
  import.meta.env.VITE_DEMO_EMAIL?.trim().toLowerCase() ?? "";

export default function SettingsPage() {
  const navigate = useNavigate();
  const rqClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const refreshToken = useAuthStore((state) => state.refreshToken);
  const logout = useAuthStore((state) => state.logout);

  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  const isAdmin = user?.role === "ADMIN";
  const isDemoUser = Boolean(
    DEMO_EMAIL && user?.email?.trim().toLowerCase() === DEMO_EMAIL
  );

  const [theme, setTheme] = useState<"light" | "dark">(() =>
    typeof document !== "undefined" &&
    document.documentElement.classList.contains("dark")
      ? "dark"
      : "light"
  );

  const [providerModalOpen, setProviderModalOpen] = useState(false);
  const [providerName, setProviderName] = useState("");
  const [providerChannel, setProviderChannel] =
    useState<CommunicationChannel>("WHATSAPP");
  const [providerType, setProviderType] =
    useState<CommunicationProvider>("MOCK");
  const [metaToken, setMetaToken] = useState("");
  const [metaPhoneId, setMetaPhoneId] = useState("");
  const [twilioSid, setTwilioSid] = useState("");
  const [twilioToken, setTwilioToken] = useState("");
  const [twilioFrom, setTwilioFrom] = useState("");
  const [aiOpenAiKey, setAiOpenAiKey] = useState("");
  const [aiGeminiKey, setAiGeminiKey] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [googleReauthPending, setGoogleReauthPending] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    try {
      localStorage.setItem("nexora-theme", theme);
    } catch {
      // Ignore storage failures
    }
  }, [theme]);

  const { data: me } = useQuery({
    queryKey: ["users", "me"],
    enabled: Boolean(user),
    queryFn: async () => {
      const res = await api.get("/users/me");
      return res.data.data as {
        id: string;
        name: string;
        email: string;
        role: string;
        emailVerified?: boolean;
        hasPassword?: boolean;
        hasGoogleLinked?: boolean;
        organization?: {
          id: string;
          name: string;
          slug: string;
          plan?: string;
        } | null;
      };
    },
  });

  const { data: platformHealth } = useQuery({
    queryKey: ["platform-health"],
    enabled: isSuperAdmin,
    queryFn: async () => {
      const res = await api.get("/platform-dashboard/health");
      return res.data.data as {
        overallStatus: string;
        services: {
          api: { status: string; message: string };
          database: { status: string; message: string };
        };
        runtime: { environment: string; nodeVersion: string };
      };
    },
  });

  const { data: providers = [] } = useQuery({
    queryKey: ["communication-providers"],
    enabled: isAdmin,
    queryFn: getCommunicationProviders,
  });

  const createProviderMutation = useMutation({
    mutationFn: () => {
      const config: Record<string, unknown> = {};
      if (providerType === "META") {
        config.accessToken = metaToken.trim();
        config.phoneNumberId = metaPhoneId.trim();
      } else if (providerType === "TWILIO") {
        config.accountSid = twilioSid.trim();
        config.authToken = twilioToken.trim();
        if (providerChannel === "WHATSAPP") {
          config.whatsappFrom = twilioFrom.trim();
        } else {
          config.fromNumber = twilioFrom.trim();
        }
      }
      if (providerChannel === "VOICE") {
        if (aiOpenAiKey.trim()) {
          config.openaiApiKey = aiOpenAiKey.trim();
        }
        if (aiGeminiKey.trim()) {
          config.geminiApiKey = aiGeminiKey.trim();
        }
      }
      return createCommunicationProvider({
        name: providerName.trim(),
        channel: providerChannel,
        provider: providerType,
        isDefault: true,
        isActive: true,
        config,
      });
    },
    onSuccess: () => {
      toast.success("Communication provider configured");
      rqClient.invalidateQueries({ queryKey: ["communication-providers"] });
      setProviderModalOpen(false);
      setProviderName("");
      setMetaToken("");
      setMetaPhoneId("");
      setTwilioSid("");
      setTwilioToken("");
      setTwilioFrom("");
      setAiOpenAiKey("");
      setAiGeminiKey("");
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to save provider"));
    },
  });

  const toggleProviderMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      updateCommunicationProvider(id, { isActive }),
    onSuccess: () => {
      toast.success("Provider updated");
      rqClient.invalidateQueries({ queryKey: ["communication-providers"] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to update provider"));
    },
  });

  const deleteProviderMutation = useMutation({
    mutationFn: deleteCommunicationProvider,
    onSuccess: () => {
      toast.success("Provider removed");
      rqClient.invalidateQueries({ queryKey: ["communication-providers"] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to delete provider"));
    },
  });

  async function handleLogout() {
    try {
      await AuthService.logout(refreshToken);
    } catch {
      // Clear local session even if server token expired.
    } finally {
      logout();
      queryClient.clear();
      navigate("/auth/login", { replace: true });
    }
  }

  const changePasswordMutation = useMutation({
    mutationFn: (payload: {
      currentPassword?: string;
      googleIdToken?: string;
      newPassword: string;
      confirmPassword: string;
    }) => AuthService.changePassword(payload),
    onSuccess: (res) => {
      toast.success(res.message);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setPasswordError(null);
      logout();
      queryClient.clear();
      navigate("/auth/login", { replace: true });
    },
    onError: (error) => {
      const msg = getApiErrorMessage(error, "Unable to change password");
      setPasswordError(msg);
      toast.error(msg);
    },
  });

  function validateNewPasswordInputs(): boolean {
    const parsed = strongPasswordSchema.safeParse(newPassword);
    if (!parsed.success) {
      setPasswordError(parsed.error.issues[0]?.message ?? "Invalid password");
      return false;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError("Passwords do not match");
      return false;
    }
    setPasswordError(null);
    return true;
  }

  function handleChangePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validateNewPasswordInputs()) return;
    if (!currentPassword) {
      setPasswordError("Current password is required");
      return;
    }
    changePasswordMutation.mutate({
      currentPassword,
      newPassword,
      confirmPassword: confirmNewPassword,
    });
  }

  async function handleGoogleReauthPasswordSet(googleIdToken: string) {
    if (!validateNewPasswordInputs()) return;
    setGoogleReauthPending(true);
    try {
      await changePasswordMutation.mutateAsync({
        googleIdToken,
        newPassword,
        confirmPassword: confirmNewPassword,
      });
    } finally {
      setGoogleReauthPending(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-primary">
          {isSuperAdmin ? "Platform administration" : "Workspace preferences"}
        </p>
        <h1 className="page-heading mt-1">
          {isSuperAdmin ? "Platform Settings" : "Settings"}
        </h1>
        <p className="page-description">
          {isSuperAdmin
            ? "Review your platform account, runtime status, and security controls."
            : "Manage your account, appearance, and communication providers."}
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User size={18} />
              Profile
            </CardTitle>
            <CardDescription>Logged-in account information.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <SettingValue
              label="Name"
              value={me?.name ?? user?.name ?? "Not available"}
            />
            <SettingValue
              label="Email"
              value={me?.email ?? user?.email ?? "Not available"}
            />
            <SettingValue
              label="Role"
              value={me?.role ?? user?.role ?? "Not available"}
            />
          </CardContent>
        </Card>

        {isSuperAdmin ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Server size={18} />
                Platform Runtime
              </CardTitle>
              <CardDescription>
                Live API and database connectivity status.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <SettingValue
                label="Overall Status"
                value={platformHealth?.overallStatus ?? "Checking..."}
              />
              <SettingValue
                label="Environment"
                value={platformHealth?.runtime.environment ?? "Unknown"}
              />
              <SettingValue
                label="Database"
                value={platformHealth?.services.database.message ?? "Checking..."}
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
              <CardDescription>Current workspace information.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <SettingValue
                label="Organization"
                value={
                  me?.organization?.name ??
                  user?.organizationName ??
                  "Not available"
                }
              />
              <SettingValue
                label="Workspace slug"
                value={
                  me?.organization?.slug ??
                  user?.organizationSlug ??
                  "Not available"
                }
              />
              <SettingValue
                label="Subscription Plan"
                value={
                  me?.organization?.plan ??
                  user?.organizationPlan ??
                  "FREE"
                }
              />
              <SettingValue
                label="Organization ID"
                value={
                  me?.organization?.id ??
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
              Switch between light and dark display themes.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3 sm:flex">
              <Button
                type="button"
                variant={theme === "light" ? "default" : "outline"}
                onClick={() => setTheme("light")}
              >
                <Sun size={16} className="mr-2" />
                Light
              </Button>
              <Button
                type="button"
                variant={theme === "dark" ? "default" : "outline"}
                onClick={() => setTheme("dark")}
              >
                <Moon size={16} className="mr-2" />
                Dark
              </Button>
            </div>
          </CardContent>
        </Card>

        {isAdmin && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <MessageCircle size={18} />
                  Communication Providers
                </CardTitle>
                <CardDescription>
                  Configure Mock, Meta WhatsApp, or Twilio providers.
                </CardDescription>
              </div>
              <Button size="sm" onClick={() => setProviderModalOpen(true)}>
                <Plus size={15} className="mr-1.5" />
                Add
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {providers.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No providers configured. Add a Mock or live provider to send
                  WhatsApp messages or place calls.
                </p>
              ) : (
                providers.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-medium">{p.name}</p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        <Badge variant="outline">{p.channel}</Badge>
                        <Badge variant="secondary">{p.provider}</Badge>
                        {p.isDefault && <Badge>Default</Badge>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={toggleProviderMutation.isPending}
                        onClick={() =>
                          toggleProviderMutation.mutate({
                            id: p.id,
                            isActive: !p.isActive,
                          })
                        }
                      >
                        {p.isActive ? "Disable" : "Enable"}
                      </Button>
                      <Button
                        size="icon"
                        variant="destructive"
                        aria-label="Delete provider"
                        disabled={deleteProviderMutation.isPending}
                        onClick={() => deleteProviderMutation.mutate(p.id)}
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        )}

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield size={18} />
              Security
            </CardTitle>
            <CardDescription>
              Update your account password or revoke active refresh sessions.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {isDemoUser ? (
              <div className="rounded-2xl border border-dashed border-border/70 bg-muted/20 p-4 text-sm text-muted-foreground sm:p-5">
                Password changes and Google account linking are disabled for the
                public demo account.
              </div>
            ) : (
            <form
              onSubmit={handleChangePasswordSubmit}
              className="space-y-4 rounded-2xl border border-border/70 bg-muted/20 p-4 sm:p-5"
            >
              <div>
                <p className="font-medium">
                  {me?.hasPassword === false
                    ? "Set Account Password"
                    : "Change Password"}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {me?.hasPassword === false
                    ? "Your account currently signs in with Google. Enter your new password and confirm with Google below."
                    : "Changing your password revokes existing refresh sessions."}
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                {me?.hasPassword !== false && (
                  <div>
                    <label className="text-sm font-medium">
                      Current Password
                    </label>
                    <Input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="••••••••"
                      className="mt-1.5"
                      autoComplete="current-password"
                    />
                  </div>
                )}

                <div>
                  <label className="text-sm font-medium">New Password</label>
                  <Input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 8 chars, mixed case, digit, symbol"
                    className="mt-1.5"
                    autoComplete="new-password"
                  />
                </div>

                <div>
                  <label className="text-sm font-medium">
                    Confirm New Password
                  </label>
                  <Input
                    type="password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="mt-1.5"
                    autoComplete="new-password"
                  />
                </div>
              </div>

              {passwordError && (
                <p className="text-sm text-destructive">{passwordError}</p>
              )}

              {me?.hasPassword === false ? (
                <div className="max-w-xs">
                  <GoogleSignInButton
                    mode="continue"
                    disabled={
                      changePasswordMutation.isPending || googleReauthPending
                    }
                    onCredential={handleGoogleReauthPasswordSet}
                  />
                </div>
              ) : (
                <Button
                  type="submit"
                  variant="outline"
                  disabled={changePasswordMutation.isPending}
                >
                  {changePasswordMutation.isPending
                    ? "Updating Password..."
                    : "Update Password"}
                </Button>
              )}
            </form>
            )}

            <div className="flex flex-col gap-4 rounded-2xl border border-destructive/15 bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium">Logout from NEXORA</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  You will need to sign in again to access the dashboard.
                </p>
              </div>
              <Button
                type="button"
                variant="destructive"
                className="w-full sm:w-auto"
                onClick={handleLogout}
              >
                <LogOut size={16} />
                Logout
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <Dialog open={providerModalOpen} onOpenChange={setProviderModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Configure Communication Provider</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="text-sm font-medium">Display Name</label>
              <Input
                value={providerName}
                onChange={(e) => setProviderName(e.target.value)}
                placeholder="Primary WhatsApp"
                className="mt-1.5"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium">Channel</label>
                <Select
                  value={providerChannel}
                  onValueChange={(v) =>
                    setProviderChannel(v as CommunicationChannel)
                  }
                >
                  <SelectTrigger className="mt-1.5 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="WHATSAPP">WhatsApp</SelectItem>
                    <SelectItem value="VOICE">Voice</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium">Provider</label>
                <Select
                  value={providerType}
                  onValueChange={(v) =>
                    setProviderType(v as CommunicationProvider)
                  }
                >
                  <SelectTrigger className="mt-1.5 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MOCK">Mock (Simulated)</SelectItem>
                    {providerChannel === "WHATSAPP" && (
                      <SelectItem value="META">Meta Cloud API</SelectItem>
                    )}
                    <SelectItem value="TWILIO">Twilio</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {providerType === "META" && (
              <>
                <div>
                  <label className="text-sm font-medium">Phone Number ID</label>
                  <Input
                    value={metaPhoneId}
                    onChange={(e) => setMetaPhoneId(e.target.value)}
                    className="mt-1.5"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Access Token</label>
                  <Input
                    type="password"
                    value={metaToken}
                    onChange={(e) => setMetaToken(e.target.value)}
                    className="mt-1.5"
                  />
                </div>
              </>
            )}

            {providerType === "TWILIO" && (
              <>
                <div>
                  <label className="text-sm font-medium">Account SID</label>
                  <Input
                    value={twilioSid}
                    onChange={(e) => setTwilioSid(e.target.value)}
                    className="mt-1.5"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Auth Token</label>
                  <Input
                    type="password"
                    value={twilioToken}
                    onChange={(e) => setTwilioToken(e.target.value)}
                    className="mt-1.5"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">
                    {providerChannel === "WHATSAPP"
                      ? "WhatsApp Sender Number"
                      : "Voice Caller ID Number"}
                  </label>
                  <Input
                    value={twilioFrom}
                    onChange={(e) => setTwilioFrom(e.target.value)}
                    placeholder="+14155238886"
                    className="mt-1.5"
                  />
                </div>
              </>
            )}

            {providerChannel === "VOICE" && (
              <>
                <div>
                  <label className="text-sm font-medium">
                    Gemini API Key (preferred for AI calling)
                  </label>
                  <Input
                    type="password"
                    value={aiGeminiKey}
                    onChange={(e) => setAiGeminiKey(e.target.value)}
                    placeholder="AIza... (optional)"
                    className="mt-1.5"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">
                    OpenAI API Key (optional fallback AI provider)
                  </label>
                  <Input
                    type="password"
                    value={aiOpenAiKey}
                    onChange={(e) => setAiOpenAiKey(e.target.value)}
                    placeholder="sk-... (optional)"
                    className="mt-1.5"
                  />
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setProviderModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={
                providerName.trim().length < 2 ||
                createProviderMutation.isPending
              }
              onClick={() => createProviderMutation.mutate()}
            >
              {createProviderMutation.isPending ? "Saving..." : "Save Provider"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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
          breakValue ? "break-all text-sm" : "",
        ].join(" ")}
      >
        {value}
      </p>
    </div>
  );
}
