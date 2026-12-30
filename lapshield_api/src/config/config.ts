import * as dotenv from 'dotenv';
import * as path from 'path';
import { fileURLToPath } from 'url';
import Joi from 'joi';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../../.env') });

const envVarsSchema = Joi.object()
  .keys({
    NODE_ENV: Joi.string().valid('production', 'development', 'test').required(),
    PORT: Joi.number().default(3000),
    MONGODB_URL: Joi.string().required().description('Mongo DB url'),
    JWT_SECRET: Joi.string().required().description('JWT secret key'),
    JWT_ACCESS_EXPIRATION_MINUTES: Joi.number()
      .default(30)
      .description('minutes after which access tokens expire'),
    JWT_REFRESH_EXPIRATION_DAYS: Joi.number()
      .default(30)
      .description('days after which refresh tokens expire'),
    JWT_RESET_PASSWORD_EXPIRATION_MINUTES: Joi.number()
      .default(10)
      .description('minutes after which reset password token expires'),
    JWT_VERIFY_EMAIL_EXPIRATION_MINUTES: Joi.number()
      .default(10)
      .description('minutes after which verify email token expires'),
    SMTP_HOST: Joi.string().allow('').description('server that will send emails'),
    SMTP_PORT: Joi.number().allow('').description('port to connect to the email server'),
    SMTP_USERNAME: Joi.string().allow('').description('username for email server'),
    SMTP_PASSWORD: Joi.string().allow('').description('password for email server'),
    EMAIL_FROM: Joi.string().allow('').description('the from field in the emails sent by the app'),
    CLIENT_URL: Joi.string().allow('').description('frontend origin'),
    CORS_ORIGINS: Joi.string().allow('').description('comma-separated allowed origins for CORS'),
    API_PUBLIC_URL: Joi.string()
      .allow('')
      .description('public API origin for absolute asset URLs in emails'),
    UPLOADS_DIR: Joi.string().allow('').description('directory for uploaded images'),
    BEHIND_REVERSE_PROXY: Joi.boolean()
      .default(false)
      .description('trust X-Forwarded-* headers when behind a reverse proxy'),
    BYPASS_EMAIL: Joi.string().allow('').description('dev-only email that skips real OTP delivery'),
    BYPASS_OTP: Joi.string()
      .allow('')
      .description('dev-only fixed OTP accepted instead of the generated one'),
  })
  .unknown();

const { value: envVars, error } = envVarsSchema
  .prefs({ errors: { label: 'key' } })
  .validate(process.env);

if (error) {
  throw new Error(`Config validation error: ${error.message}`);
}

if (envVars.NODE_ENV === 'production' && (envVars.BYPASS_EMAIL || envVars.BYPASS_OTP)) {
  throw new Error(
    'Config validation error: BYPASS_EMAIL and BYPASS_OTP are forbidden in production',
  );
}

/**
 * Appends '-test' to the database name of a Mongo URI, preserving any
 * query string (`?authSource=...`, `?readPreference=...`).
 */
const withTestDbSuffix = (url: string): string => {
  const queryIndex = url.indexOf('?');
  const base = queryIndex === -1 ? url : url.slice(0, queryIndex);
  const query = queryIndex === -1 ? '' : url.slice(queryIndex);
  return `${base}-test${query}`;
};

export const config = {
  env: envVars.NODE_ENV as 'production' | 'development' | 'test',
  port: envVars.PORT as number,
  behindReverseProxy: envVars.BEHIND_REVERSE_PROXY as boolean,
  mongoose: {
    url:
      envVars.NODE_ENV === 'test'
        ? withTestDbSuffix(envVars.MONGODB_URL)
        : (envVars.MONGODB_URL as string),
    options: {} as Record<string, unknown>,
  },
  jwt: {
    secret: envVars.JWT_SECRET as string,
    accessExpirationMinutes: envVars.JWT_ACCESS_EXPIRATION_MINUTES as number,
    refreshExpirationDays: envVars.JWT_REFRESH_EXPIRATION_DAYS as number,
    resetPasswordExpirationMinutes: envVars.JWT_RESET_PASSWORD_EXPIRATION_MINUTES as number,
    verifyEmailExpirationMinutes: envVars.JWT_VERIFY_EMAIL_EXPIRATION_MINUTES as number,
  },
  email: {
    smtp: {
      host: envVars.SMTP_HOST as string,
      port: envVars.SMTP_PORT as number,
      auth: {
        user: envVars.SMTP_USERNAME as string,
        pass: envVars.SMTP_PASSWORD as string,
      },
    },
    from: envVars.EMAIL_FROM as string,
  },
  clientUrl: envVars.CLIENT_URL as string,
  corsOrigins: ((envVars.CORS_ORIGINS as string) || '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean),
  apiPublicUrl: ((envVars.API_PUBLIC_URL as string) || '').trim().replace(/\/+$/, ''),
  uploadsDir: (envVars.UPLOADS_DIR as string) || path.join(__dirname, '../../uploads'),
  auth: {
    bypassEmail: envVars.BYPASS_EMAIL as string,
    bypassOtp: envVars.BYPASS_OTP as string,
  },
};

export default config;
