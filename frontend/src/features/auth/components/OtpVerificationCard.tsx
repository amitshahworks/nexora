import { useEffect, useState } from "react";
import { ArrowLeft, MailCheck, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface OtpVerificationCardProps {
  email: string;
  title: string;
  description: string;
  submitLabel: string;
  submitting: boolean;
  resending: boolean;
  errorMessage?: string | null;
  initialCooldownSeconds?: number;
  onVerify: (otp: string) => void | Promise<void>;
  onResend: () => Promise<boolean>;
  onBack?: () => void;
}

export default function OtpVerificationCard({
  email,
  title,
  description,
  submitLabel,
  submitting,
  resending,
  errorMessage,
  initialCooldownSeconds = 60,
  onVerify,
  onResend,
  onBack,
}: OtpVerificationCardProps) {
  const [otp, setOtp] = useState("");
  const [cooldown, setCooldown] = useState(initialCooldownSeconds);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((current) => Math.max(0, current - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{6}$/.test(otp.trim())) {
      return;
    }
    await onVerify(otp.trim());
  }

  async function handleResendClick() {
    if (cooldown > 0 || resending) return;
    const sent = await onResend();
    if (sent) {
      setCooldown(initialCooldownSeconds);
    }
  }

  return (
    <div className="space-y-5">
      <div className="space-y-2 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <MailCheck size={22} />
        </div>
        <h2 className="text-2xl font-bold">{title}</h2>
        <p className="text-sm text-muted-foreground">{description}</p>
        <p className="break-all text-sm font-medium text-foreground">{email}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="text-sm font-medium">6-Digit Verification Code</label>
          <Input
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="000000"
            maxLength={6}
            className="mt-1.5 text-center text-xl font-semibold tracking-[0.45em]"
          />
        </div>

        {errorMessage && (
          <p className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            {errorMessage}
          </p>
        )}

        <Button
          type="submit"
          className="h-11 w-full"
          size="lg"
          disabled={submitting || !/^\d{6}$/.test(otp.trim())}
        >
          {submitting ? "Verifying..." : submitLabel}
        </Button>
      </form>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={cooldown > 0 || resending}
          onClick={handleResendClick}
          className="justify-center gap-1.5"
        >
          <RefreshCw size={14} className={resending ? "animate-spin" : undefined} />
          {cooldown > 0
            ? `Resend code in ${cooldown}s`
            : resending
              ? "Sending..."
              : "Resend code"}
        </Button>

        {onBack && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onBack}
            className="justify-center gap-1.5 text-muted-foreground"
          >
            <ArrowLeft size={14} />
            Change email
          </Button>
        )}
      </div>
    </div>
  );
}
