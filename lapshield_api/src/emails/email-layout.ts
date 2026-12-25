import type { EmailLayoutOptions } from './email.types.js';
import { LAPSHIELD_EMAIL_LOGO_CID } from './email-logo.js';

const escape = (value: string) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const renderEmailLayout = (options: EmailLayoutOptions): string => {
  const appName = escape(options.appName);
  const title = escape(options.headerTitle);
  const subtitle = options.headerSubtitle ? escape(options.headerSubtitle) : '';
  const supportEmail = escape(options.supportEmail);

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title}</title>
  </head>
  <body style="margin:0;padding:0;background:#f3f4f6;font-family:Arial,sans-serif;color:#111827;">
    <div style="max-width:640px;margin:0 auto;padding:24px 16px;">
      <div style="background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
        <div style="padding:24px 24px 16px;border-bottom:1px solid #e5e7eb;background:#0f172a;color:#ffffff;">
          <img src="cid:${LAPSHIELD_EMAIL_LOGO_CID}" alt="${appName}" style="height:34px;width:auto;border-radius:6px;display:block;margin-bottom:12px;" />
          <h1 style="margin:0;font-size:24px;line-height:1.3;">${title}</h1>
          ${subtitle ? `<p style="margin:10px 0 0;font-size:14px;line-height:1.6;color:#dbe4f0;">${subtitle}</p>` : ''}
        </div>
        <div style="padding:24px;">
          ${options.content}
        </div>
        <div style="padding:16px 24px;border-top:1px solid #e5e7eb;background:#f9fafb;font-size:12px;line-height:1.6;color:#6b7280;">
          Need help? Contact <a href="mailto:${supportEmail}" style="color:#2563eb;text-decoration:none;">${supportEmail}</a>.
        </div>
      </div>
    </div>
  </body>
</html>`;
};

export const escapeHtml = escape;
