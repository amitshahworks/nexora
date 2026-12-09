import { AppError } from "../../utils/app-error";

interface SendTransactionalEmailInput {
  toEmail: string;
  toName: string;
  subject: string;
  htmlContent: string;
  textContent: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderNexoraEmailLayout(input: {
  heading: string;
  greeting: string;
  intro: string;
  otp: string;
  footerNote: string;
}): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><title>${escapeHtml(input.heading)}</title></head>
<body style="margin:0;padding:24px;background:#f4f6fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111827;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb;">
    <tr>
      <td style="background:#1d4ed8;padding:24px 28px;color:#ffffff;">
        <div style="font-size:20px;font-weight:700;letter-spacing:0.5px;">NEXORA</div>
        <div style="font-size:13px;opacity:0.9;margin-top:4px;">Multi-Tenant Admissions &amp; Education CRM</div>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;">
        <h2 style="margin:0 0 12px;font-size:20px;color:#111827;">${escapeHtml(input.heading)}</h2>
        <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">${escapeHtml(input.greeting)}</p>
        <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#374151;">${escapeHtml(input.intro)}</p>
        <div style="background:#f8fafc;border:1px dashed #93c5fd;border-radius:12px;padding:18px;text-align:center;margin-bottom:20px;">
          <div style="font-size:12px;text-transform:uppercase;letter-spacing:1.2px;color:#6b7280;margin-bottom:6px;">One-Time Verification Code</div>
          <div style="font-size:32px;font-weight:700;letter-spacing:8px;color:#1d4ed8;">${escapeHtml(input.otp)}</div>
        </div>
        <p style="margin:0 0 8px;font-size:13px;color:#4b5563;">This code expires in <strong>10 minutes</strong> and can only be used once.</p>
        <p style="margin:0;font-size:13px;color:#6b7280;">${escapeHtml(input.footerNote)}</p>
      </td>
    </tr>
    <tr>
      <td style="padding:16px 28px;background:#f9fafb;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;">
        Sent securely by NEXORA CRM. Do not share verification codes with anyone.
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export class AuthEmailService {
  private getBrevoConfig() {
    const apiKey = process.env.BREVO_API_KEY?.trim();
    const senderEmail = process.env.EMAIL_FROM_ADDRESS?.trim();
    const senderName =
      process.env.EMAIL_FROM_NAME?.trim() || "NEXORA CRM";

    if (!apiKey || !senderEmail) {
      throw new AppError(
        "Transactional email service is not configured",
        503
      );
    }

    return { apiKey, senderEmail, senderName };
  }

  private async sendViaBrevo(input: SendTransactionalEmailInput): Promise<void> {
    const { apiKey, senderEmail, senderName } = this.getBrevoConfig();

    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "api-key": apiKey,
      },
      body: JSON.stringify({
        sender: {
          name: senderName,
          email: senderEmail,
        },
        to: [
          {
            email: input.toEmail,
            name: input.toName,
          },
        ],
        subject: input.subject,
        htmlContent: input.htmlContent,
        textContent: input.textContent,
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      throw new AppError(
        "Failed to deliver verification email. Please try again later.",
        502
      );
    }
  }

  async sendRegistrationOtpEmail(input: {
    toEmail: string;
    name: string;
    organizationName: string;
    otp: string;
  }): Promise<void> {
    const safeName = input.name.trim() || "there";
    const subject = "Verify your email for NEXORA Workspace Registration";
    const htmlContent = renderNexoraEmailLayout({
      heading: "Confirm Your NEXORA Email",
      greeting: `Hi ${safeName},`,
      intro: `Enter the six-digit code below to verify your email and activate the "${input.organizationName.trim()}" workspace on NEXORA.`,
      otp: input.otp,
      footerNote:
        "If you did not request a NEXORA account, you can safely ignore this message.",
    });
    const textContent = `Hi ${safeName},\n\nYour NEXORA workspace verification code is: ${input.otp}\nIt expires in 10 minutes.\n\nIf you did not request this, ignore this email.`;

    await this.sendViaBrevo({
      toEmail: input.toEmail,
      toName: safeName,
      subject,
      htmlContent,
      textContent,
    });
  }

  async sendPasswordResetOtpEmail(input: {
    toEmail: string;
    name: string;
    otp: string;
  }): Promise<void> {
    const safeName = input.name.trim() || "there";
    const subject = "NEXORA Password Recovery Code";
    const htmlContent = renderNexoraEmailLayout({
      heading: "Reset Your NEXORA Password",
      greeting: `Hi ${safeName},`,
      intro:
        "We received a request to reset the password for your NEXORA account. Enter the verification code below to continue.",
      otp: input.otp,
      footerNote:
        "If you did not ask to reset your password, no changes were made and you can safely ignore this email.",
    });
    const textContent = `Hi ${safeName},\n\nYour NEXORA password recovery code is: ${input.otp}\nIt expires in 10 minutes.\n\nIf you did not request this, ignore this email.`;

    await this.sendViaBrevo({
      toEmail: input.toEmail,
      toName: safeName,
      subject,
      htmlContent,
      textContent,
    });
  }
}
