import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { Errors } from "@/lib/api/errors";
import type { OtpPurpose } from "@/lib/contracts/auth";

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface EmailProvider {
  send(msg: EmailMessage): Promise<void>;
}

let customProvider: EmailProvider | null = null;
let cachedTransport: Transporter | null = null;

function getSmtpConfig() {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT || "587");
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS;
  const from = process.env.EMAIL_FROM?.trim();

  if (!host || !user || !pass || !from || !Number.isFinite(port)) {
    throw new Error(
      "SMTP email is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and EMAIL_FROM."
    );
  }

  return { host, port, user, pass, from };
}

function getDefaultProvider(): EmailProvider {
  return {
    async send(msg: EmailMessage) {
      const config = getSmtpConfig();
      if (!cachedTransport) {
        cachedTransport = nodemailer.createTransport({
          host: config.host,
          port: config.port,
          secure: config.port === 465,
          auth: {
            user: config.user,
            pass: config.pass,
          },
        });
      }
      await cachedTransport.sendMail({
        from: config.from,
        to: msg.to,
        subject: msg.subject,
        text: msg.text,
        html: msg.html,
      });
    },
  };
}

/**
 * Allows swapping the mail transport (e.g. switching from SMTP to another API provider
 * or injecting a mock in tests).
 */
export function setEmailProvider(provider: EmailProvider | null): void {
  customProvider = provider;
  if (!provider) {
    cachedTransport = null;
  }
}

export function buildOtpEmail(code: string, purpose: OtpPurpose): Omit<EmailMessage, "to"> {
  const isReset = purpose === "password_reset";
  const subject = isReset
    ? "SUSL Sports Portal — Password Reset Code"
    : "SUSL Sports Portal — Verify Your Email";
  const heading = isReset ? "Reset your password" : "Verify your university email";
  const intro = isReset
    ? "Use the one-time code below to reset your University Sports Portal password."
    : "Use the one-time code below to verify your email and activate your University Sports Portal account.";

  const text = `${heading}\n\n${intro}\n\nCode: ${code}\n\nThis code expires in 10 minutes. If you did not request this, you can safely ignore this email.`;

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #111827;">
      <h2 style="margin: 0 0 12px; font-size: 20px;">${heading}</h2>
      <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.5; color: #4b5563;">${intro}</p>
      <div style="background: #f3f4f6; border-radius: 8px; padding: 16px; text-align: center; letter-spacing: 6px; font-size: 28px; font-weight: 700; color: #111827;">
        ${code}
      </div>
      <p style="margin: 20px 0 0; font-size: 12px; line-height: 1.5; color: #6b7280;">
        This code expires in 10 minutes. If you did not request this, you can safely ignore this email.
      </p>
    </div>
  `.trim();

  return { subject, text, html };
}

/**
 * Sends a one-time verification code email. Never logs the OTP code.
 */
export async function sendOtpEmail(to: string, code: string, purpose: OtpPurpose): Promise<void> {
  const provider = customProvider ?? getDefaultProvider();
  const template = buildOtpEmail(code, purpose);
  try {
    await provider.send({ to, ...template });
  } catch (err) {
    console.error("[email] Failed to deliver OTP email:", err instanceof Error ? err.message : "unknown");
    throw Errors.emailSendFailed("Failed to send verification email");
  }
}
