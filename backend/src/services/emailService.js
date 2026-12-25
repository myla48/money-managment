import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let cachedTransporter = null;

export function isEmailConfigured() {
  const { host, port, user, pass, from } = env.smtp;
  return Boolean(host && port && user && pass && from);
}

function getTransporter() {
  if (!isEmailConfigured()) {
    const error = new Error(
      'Email service is not configured. Please configure SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and SMTP_FROM.',
    );
    error.statusCode = 503;
    throw error;
  }

  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: {
        user: env.smtp.user,
        pass: env.smtp.pass,
      },
    });
  }

  return cachedTransporter;
}

function buildResetEmailHtml({ code, expiresMinutes }) {
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>MyFinance Password Reset Code</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F7F8F4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#153D32;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;background-color:#ffffff;border:1px solid #D9E5DC;border-radius:16px;overflow:hidden;box-shadow:0 8px 24px rgba(21,61,50,0.08);">
            <tr>
              <td style="background-color:#153D32;padding:24px 28px;color:#F7F8F4;">
                <div style="font-size:20px;font-weight:700;letter-spacing:-0.02em;">MyFinance</div>
                <div style="font-size:13px;color:#D9E5DC;margin-top:4px;">Password Recovery Verification</div>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <h1 style="margin:0 0 12px;font-size:20px;color:#153D32;">Reset your password</h1>
                <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#2f4f45;">
                  Use the 6-digit verification code below to continue resetting your MyFinance password. This code will expire in <strong>${expiresMinutes} minutes</strong>.
                </p>
                <div style="background-color:#F7F8F4;border:1px solid #D9E5DC;border-radius:12px;padding:18px;text-align:center;margin:0 0 20px;">
                  <span style="font-size:32px;font-weight:700;letter-spacing:8px;color:#153D32;font-family:'Courier New',monospace;">${code}</span>
                </div>
                <p style="margin:0;font-size:13px;line-height:1.5;color:#516d63;">
                  If you did not request a password reset, you can safely ignore this email. Your account password will remain unchanged.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 28px;background-color:#F7F8F4;border-top:1px solid #D9E5DC;font-size:12px;color:#516d63;">
                This is an automated security message from MyFinance. Please do not share this code with anyone.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export async function sendPasswordResetCodeEmail({ to, code, expiresMinutes = 10 }) {
  const transporter = getTransporter();

  const text = [
    'MyFinance Password Reset Verification',
    '',
    `Your 6-digit verification code is: ${code}`,
    '',
    `This code expires in ${expiresMinutes} minutes.`,
    'If you did not request a password reset, you can safely ignore this email.',
  ].join('\n');

  await transporter.sendMail({
    from: env.smtp.from,
    to,
    subject: 'MyFinance - Your password reset verification code',
    text,
    html: buildResetEmailHtml({ code, expiresMinutes }),
  });
}
