import nodemailer from 'nodemailer';
import config from '../config/config.js';
import { logger } from '../config/logger.js';
import { renderOtpEmail } from '../emails/auth-email.templates.js';
import { DEFAULT_APP_NAME, DEFAULT_SUPPORT_EMAIL } from '../emails/email.constants.js';
import { LAPSHIELD_EMAIL_LOGO_BASE64, LAPSHIELD_EMAIL_LOGO_CID } from '../emails/email-logo.js';

let transporter: nodemailer.Transporter | null = null;

const isSmtpConfigured = () => !!config.email.smtp.host && !!config.email.smtp.port;
const isTestEnv = () => config.env === 'test';

const getTransporter = () => {
  if (!transporter) {
    transporter = nodemailer.createTransport(config.email.smtp);
  }
  return transporter;
};

const consoleLog = (to: string, preview: string) => {
  logger.info(`[EMAIL-CONSOLE] To ${to}: ${preview}`);
};

export type EmailDeliveryResult = { delivered: 'email' | 'console' | 'failed' };

const buildLogoAttachments = (html: string) =>
  html.includes(`cid:${LAPSHIELD_EMAIL_LOGO_CID}`)
    ? [
        {
          filename: 'lapshield-logo.jpg',
          content: Buffer.from(LAPSHIELD_EMAIL_LOGO_BASE64, 'base64'),
          contentType: 'image/jpeg',
          cid: LAPSHIELD_EMAIL_LOGO_CID,
        },
      ]
    : [];

export const deliverEmail = async (
  to: string,
  subject: string,
  html: string,
  preview: string,
): Promise<EmailDeliveryResult> => {
  if (isTestEnv()) {
    consoleLog(to, preview);
    return { delivered: 'console' };
  }
  if (!isSmtpConfigured()) {
    consoleLog(to, preview);
    return { delivered: 'console' };
  }
  try {
    await getTransporter().sendMail({
      from: config.email.from,
      to,
      subject,
      html,
      attachments: buildLogoAttachments(html),
    });
    return { delivered: 'email' };
  } catch (error: any) {
    logger.error(`Failed to send email to ${to} (${subject}): ${error.message}`);
    if (config.env !== 'production') {
      consoleLog(to, preview);
      return { delivered: 'console' };
    }
    return { delivered: 'failed' };
  }
};

export const sendOtpEmail = async (to: string, otp: string): Promise<EmailDeliveryResult> => {
  const subject = `Your ${DEFAULT_APP_NAME} verification code`;
  const html = renderOtpEmail({
    otp,
    expiryMinutes: 10,
    appName: DEFAULT_APP_NAME,
    supportEmail: DEFAULT_SUPPORT_EMAIL,
  });

  // Never log OTP secrets. In non-production test runs we allow a console "delivery"
  // without exposing the code; real environments must use SMTP.
  if (isTestEnv()) {
    logger.info(`[EMAIL-TEST] OTP email would be sent to ${to}`);
    return { delivered: 'console' };
  }

  if (!isSmtpConfigured()) {
    logger.error(`SMTP is not configured. Cannot send OTP email to ${to}.`);
    return { delivered: 'failed' };
  }

  try {
    await getTransporter().sendMail({
      from: config.email.from,
      to,
      subject,
      html,
      attachments: buildLogoAttachments(html),
    });
    return { delivered: 'email' };
  } catch (error: any) {
    logger.error(`Failed to send OTP email to ${to}: ${error.message}`);
    return { delivered: 'failed' };
  }
};
