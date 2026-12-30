import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import cors from 'cors';
import passport from 'passport';
import httpStatus from 'http-status';
import config from './config/config.js';
import { successHandler, errorHandler as morganErrorHandler } from './config/morgan.js';
import { jwtStrategy } from './config/passport.js';
import { authLimiter } from './middlewares/rateLimiter.js';
import { mongoSanitize } from './middlewares/mongoSanitize.js';
import { auth } from './middlewares/auth.js';
import { requestContext } from './middlewares/request-context.js';
import { systemAuditMiddleware } from './middlewares/system-audit.middleware.js';
import { apiRouter, PUBLIC_PATHS } from './routes/index.js';
import { errorConverter, errorHandler as errorHandlerMiddleware } from './middlewares/error.js';
import { ApiError } from './utils/ApiError.js';

const app = express();

if (config.behindReverseProxy) {
  app.set('trust proxy', 1);
}

if (config.env !== 'test') {
  app.use(successHandler);
  app.use(morganErrorHandler);
}

app.use(helmet());

app.use(
  express.json({
    limit: '1mb',
    verify: (req, _res, buf) => {
      (req as any).rawBody = buf;
    },
  }),
);
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

app.use(mongoSanitize());
app.use(compression());

const allowedOrigins = config.corsOrigins.length
  ? config.corsOrigins
  : config.clientUrl
    ? [config.clientUrl]
    : [];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (config.env !== 'production') {
        if (
          allowedOrigins.length === 0 ||
          /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)
        ) {
          return callback(null, true);
        }
      }
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new ApiError(httpStatus.FORBIDDEN, 'Not allowed by CORS'));
    },
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  }),
);

// Public uploaded images with cross-origin resource policy so the storefront can render them
app.use(
  '/uploads',
  (_req, res, next) => {
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    next();
  },
  express.static(config.uploadsDir),
);

passport.use('jwt', jwtStrategy);

if (config.env === 'production') {
  app.use('/api/auth', authLimiter);
}

// Global auth gate: every /api route is protected unless explicitly public.
app.use('/api', (req, res, next) => {
  const isPublic = PUBLIC_PATHS.some((p) => req.path === p || req.path.startsWith(`${p}/`));
  const isCompatPublicPost =
    req.method === 'POST' && (req.path === '/orders' || req.path === '/leads');
  if (isPublic || isCompatPublicPost) {
    return next();
  }
  return auth()(req, res, next);
});

app.use('/api', requestContext);
app.use('/api', systemAuditMiddleware);
app.use('/api', apiRouter);

app.get('/', (_req, res) => {
  res.status(httpStatus.OK).json({
    status: httpStatus.OK,
    message: 'Lapshield API',
  });
});

app.get('/health', (_req, res) => {
  res.status(httpStatus.OK).json({
    status: httpStatus.OK,
    message: 'Lapshield API is up and running.',
  });
});

app.use((req, _res, next) => {
  next(new ApiError(httpStatus.NOT_FOUND, `Not Found: ${req.originalUrl}`));
});

app.use(errorConverter);
app.use(errorHandlerMiddleware);

export default app;
