import { Resend } from "resend";

// Credentials come from environment variables (set in Render), never hardcoded.
const RESEND_API_KEY = process.env.RESEND_API_KEY;
const EMAIL_FROM = process.env.EMAIL_FROM || "NovBinary <noreply@novbinary.com>";
// Optional: where replies go (e.g. your Spacemail support inbox).
const EMAIL_REPLY_TO = process.env.EMAIL_REPLY_TO;

const resend = RESEND_API_KEY ? new Resend(RESEND_API_KEY) : null;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const LOGO_URL = process.env.EMAIL_LOGO_URL || "https://novbinary.com/email-logo.png";

// Wraps every email in a centered container with the logo at the top.
function withLogo(html: string): string {
  return `<div style="max-width: 480px; margin: 0 auto; font-family: Arial, sans-serif;">
    <div style="padding: 16px 0;"><img src="${LOGO_URL}" alt="NovBinary" width="56" height="56" style="display: block; border-radius: 50%;" /></div>
    ${html}
  </div>`;
}

async function send(opts: { to: string; subject: string; text: string; html: string }): Promise<void> {
  if (!resend) {
    console.warn("RESEND_API_KEY not set - skipping email:", opts.subject);
    return;
  }

  // Resend does not throw on failure, it returns { data, error }.
  // Throw here so callers see failures instead of silently losing codes.
  const { error } = await resend.emails.send({
    from: EMAIL_FROM,
    to: opts.to,
    subject: opts.subject,
    text: opts.text,
    html: withLogo(opts.html),
    ...(EMAIL_REPLY_TO ? { replyTo: EMAIL_REPLY_TO } : {}),
  });

  if (error) {
    console.error("Resend error:", error);
    throw new Error(`Failed to send email: ${error.message}`);
  }
}

export async function sendWelcomeEmail(to: string, name: string | undefined): Promise<void> {
  const greetingName = escapeHtml(name?.trim() || "there");

  await send({
    to,
    subject: "Welcome to NovBinary",
    text: `Hi ${name?.trim() || "there"},\n\nWelcome to NovBinary! Your account has been created successfully.\n\nYou now have a Demo account with USD 10,000 virtual balance to practice with, and a Real account ready whenever you're ready to trade with real funds.\n\nIf you have any questions, just reply to this email.\n\n- The NovBinary Team`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; color: #1a1a1a;">
        <h2 style="color: #dc2626;">Welcome to NovBinary</h2>
        <p>Hi ${greetingName},</p>
        <p>Your account has been created successfully.</p>
        <p>You now have a <strong>Demo account</strong> with <strong>USD 10,000</strong> virtual balance to practice with, and a <strong>Real account</strong> ready whenever you're ready to trade with real funds.</p>
        <p>If you have any questions, just reply to this email.</p>
        <p style="margin-top: 24px; color: #666;">- The NovBinary Team</p>
      </div>
    `,
  });
}

export async function sendVerificationEmail(to: string, code: string, name: string | undefined): Promise<void> {
  const greetingName = escapeHtml(name?.trim() || "there");

  await send({
    to,
    subject: "Your NovBinary verification code",
    text: `Hi ${name?.trim() || "there"},\n\nYour verification code is: ${code}\n\nThis code expires in 10 minutes. If you didn't request this, you can safely ignore this email.\n\n- The NovBinary Team`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; color: #1a1a1a;">
        <h2 style="color: #dc2626;">Verify your email</h2>
        <p>Hi ${greetingName},</p>
        <p>Your verification code is:</p>
        <p style="font-size: 32px; font-weight: bold; letter-spacing: 4px; text-align: center; padding: 16px; background: #f4f4f5; border-radius: 8px;">${code}</p>
        <p>This code expires in <strong>10 minutes</strong>.</p>
        <p style="color: #666;">If you didn't request this, you can safely ignore this email.</p>
        <p style="margin-top: 24px; color: #666;">- The NovBinary Team</p>
      </div>
    `,
  });
}

export async function sendPasswordResetEmail(to: string, code: string): Promise<void> {
  await send({
    to,
    subject: "Your NovBinary password reset code",
    text: `Your password reset code is ${code}. It expires in 15 minutes. If you did not ask for this, ignore this email and your password will stay the same.`,
    html: `<p>Your password reset code is:</p><p style="font-size:28px;font-weight:bold;letter-spacing:4px">${code}</p><p>It expires in 15 minutes. If you did not ask for this, ignore this email and your password will stay the same.</p>`,
  });
}

export async function sendPartnerWithdrawalEmail(
  to: string,
  name: string | undefined,
  amount: string | number,
  phoneNumber: string | null | undefined,
): Promise<void> {
  const greetingName = escapeHtml(name?.trim() || "there");
  const safeAmount = escapeHtml(String(amount));
  const maskedPhone =
    phoneNumber && phoneNumber.length >= 7
      ? `${phoneNumber.slice(0, 4)}****${phoneNumber.slice(-3)}`
      : "your registered M-Pesa number";

  await send({
    to,
    subject: "Your NovBinary withdrawal request is being processed",
    text: `Hi ${name?.trim() || "there"},\n\nYour partner commission withdrawal request of USD ${amount} has been received and is being processed.\n\nThis will take a few hours, and the funds will be sent to your M-Pesa number ${maskedPhone}.\n\nIf you did not make this request, please contact us right away by replying to this email.\n\n- The NovBinary Team`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; color: #1a1a1a;">
        <h2 style="color: #dc2626;">Withdrawal request received</h2>
        <p>Hi ${greetingName},</p>
        <p>Your partner commission withdrawal request of <strong>USD ${safeAmount}</strong> is being processed.</p>
        <p>This will take a <strong>few hours</strong>, and the funds will be sent to your M-Pesa number <strong>${escapeHtml(maskedPhone)}</strong>.</p>
        <p style="color: #666;">If you did not make this request, please contact us right away by replying to this email.</p>
        <p style="margin-top: 24px; color: #666;">- The NovBinary Team</p>
      </div>
    `,
  });
}

export async function sendPartnerPayoutPaidEmail(
  to: string,
  name: string | undefined,
  amount: string | number,
  phoneNumber: string | null | undefined,
): Promise<void> {
  const greetingName = escapeHtml(name?.trim() || "there");
  const safeAmount = escapeHtml(String(amount));
  const maskedPhone =
    phoneNumber && phoneNumber.length >= 7
      ? `${phoneNumber.slice(0, 4)}****${phoneNumber.slice(-3)}`
      : "your registered M-Pesa number";

  await send({
    to,
    subject: "Your NovBinary withdrawal has been paid",
    text: `Hi ${name?.trim() || "there"},\n\nGood news! Your partner commission withdrawal of USD ${amount} has been paid out to your M-Pesa number ${maskedPhone}.\n\nIt should appear in your M-Pesa shortly. If you do not see it, please reply to this email and we will help you.\n\nThank you for partnering with NovBinary.\n\n- The NovBinary Team`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; color: #1a1a1a;">
        <h2 style="color: #dc2626;">Withdrawal paid</h2>
        <p>Hi ${greetingName},</p>
        <p>Good news! Your partner commission withdrawal of <strong>USD ${safeAmount}</strong> has been paid out to your M-Pesa number <strong>${escapeHtml(maskedPhone)}</strong>.</p>
        <p>It should appear in your M-Pesa shortly. If you do not see it, please reply to this email and we will help you.</p>
        <p style="margin-top: 24px; color: #666;">Thank you for partnering with NovBinary.</p>
        <p style="color: #666;">- The NovBinary Team</p>
      </div>
    `,
  });
}

export async function sendTradingTokenChangedEmail(
  to: string,
  name: string | undefined,
  action: "created" | "revoked",
): Promise<void> {
  const greetingName = escapeHtml(name?.trim() || "there");
  const what =
    action === "created"
      ? "A new trading token was created for your account by NovBinary support. Any older token has stopped working."
      : "Your trading token was turned off by NovBinary support. It can no longer be used.";

  await send({
    to,
    subject: "Your NovBinary trading token was changed",
    text: `Hi ${name?.trim() || "there"},\n\n${what}\n\nA trading token can only view your balance and trades and place trades. It can never withdraw money or change your account settings.\n\nIf you did not expect this, please reply to this email.\n\n- The NovBinary Team`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; color: #1a1a1a;">
        <h2 style="color: #dc2626;">Trading token changed</h2>
        <p>Hi ${greetingName},</p>
        <p>${what}</p>
        <p>A trading token can only view your balance and trades and place trades. It can never withdraw money or change your account settings.</p>
        <p style="color: #666;">If you did not expect this, please reply to this email.</p>
        <p style="margin-top: 24px; color: #666;">- The NovBinary Team</p>
      </div>
    `,
  });
}

export async function sendPhoneChangeCodeEmail(to: string, code: string, newPhone: string): Promise<void> {
  const masked = "*".repeat(Math.max(newPhone.length - 3, 0)) + newPhone.slice(-3);
  await send({
    to,
    subject: "Your NovBinary phone number change code",
    text: `Someone asked to change the phone number on your NovBinary account to ${masked}.\n\nYour code is: ${code}\n\nIt expires in 10 minutes. If this was not you, do not share the code, and change your password now.\n\n- The NovBinary Team`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; color: #1a1a1a;">
        <h2 style="color: #dc2626;">Phone number change</h2>
        <p>Someone asked to change the phone number on your NovBinary account to <strong>${masked}</strong>.</p>
        <p style="font-size: 28px; letter-spacing: 6px; font-weight: bold;">${code}</p>
        <p>This code expires in 10 minutes.</p>
        <p style="color: #666;">If this was not you, do not share the code, and change your password now.</p>
        <p style="margin-top: 24px; color: #666;">- The NovBinary Team</p>
      </div>
    `,
  });
}
