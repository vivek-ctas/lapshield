import { DEFAULT_APP_NAME, DEFAULT_SUPPORT_EMAIL } from './email.constants.js';
import { escapeHtml, renderEmailLayout } from './email-layout.js';

export const renderOtpEmail = (params: {
  firstName?: string;
  otp: string;
  expiryMinutes: number;
  appName?: string;
  supportEmail?: string;
}) => {
  const appName = params.appName || DEFAULT_APP_NAME;
  const supportEmail = params.supportEmail || DEFAULT_SUPPORT_EMAIL;
  const greeting = params.firstName ? `Hi ${escapeHtml(params.firstName)},` : 'Hello,';

  return renderEmailLayout({
    appName,
    headerTitle: 'Your verification code',
    headerSubtitle: `Use this code to sign in to ${appName}.`,
    supportEmail,
    content: `
      <p style="margin:0 0 16px;font-size:15px;line-height:1.7;color:#374151;">${greeting}</p>
      <p style="margin:0 0 20px;font-size:15px;line-height:1.7;color:#374151;">
        Use the one-time password below to continue. This code expires in <strong>${params.expiryMinutes} minutes</strong>.
      </p>
      <div style="margin:0 0 20px;padding:18px 16px;border:1px solid #dbeafe;border-radius:10px;background:#eff6ff;text-align:center;">
        <span style="display:inline-block;font-size:32px;line-height:1;letter-spacing:0.24em;font-weight:700;color:#1d4ed8;">${escapeHtml(params.otp)}</span>
      </div>
      <p style="margin:0;font-size:13px;line-height:1.7;color:#6b7280;">
        If you did not request this code, you can safely ignore this email.
      </p>
    `,
  });
};
