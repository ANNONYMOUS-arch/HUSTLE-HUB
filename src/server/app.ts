import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createApiV1Router } from './apiRouter.ts';
import type { VerifyTokenFn } from './firebaseAuth.ts';
import type { FirestoreClient } from './firestoreRest.ts';
import type { VirtualNumberSupplierAdapter } from './virtualNumbersSupplier.ts';

export interface CreateServerAppOptions {
  nodeEnv?: string;
  appUrl?: string;
  corsAllowedOrigins?: string;
  distDir?: string;
  firebaseProjectId?: string;
  webhookSecret?: string;
  viteMiddleware?: express.RequestHandler;
  verifyToken?: VerifyTokenFn;
  firestoreClient?: FirestoreClient;
  virtualNumberAdapter?: VirtualNumberSupplierAdapter;
}

export type RawBodyRequest = Request & { rawBody?: Buffer };

export class ApiHttpError extends Error {
  statusCode: number;
  code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = 'ApiHttpError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function buildAllowedOrigins(options: {
  appUrl?: string;
  corsAllowedOrigins?: string;
  nodeEnv?: string;
}): Set<string> {
  const origins = new Set<string>();

  const candidates = [
    options.appUrl,
    ...(options.corsAllowedOrigins ? options.corsAllowedOrigins.split(',') : []),
  ];

  for (const raw of candidates) {
    const trimmed = raw?.trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        origins.add(parsed.origin);
      }
    } catch {
      // Ignore malformed origin strings
    }
  }

  if (options.nodeEnv !== 'production') {
    origins.add('http://localhost:3000');
    origins.add('http://127.0.0.1:3000');
  }

  return origins;
}

export function createServerApp(options: CreateServerAppOptions = {}): express.Express {
  const nodeEnv = options.nodeEnv ?? process.env.NODE_ENV ?? 'development';
  const isProduction = nodeEnv === 'production';
  const distDir = path.resolve(options.distDir ?? path.resolve(process.cwd(), 'dist'));
  const allowedOrigins = buildAllowedOrigins({
    appUrl: options.appUrl ?? process.env.APP_URL,
    corsAllowedOrigins: options.corsAllowedOrigins ?? process.env.CORS_ALLOWED_ORIGINS,
    nodeEnv,
  });

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Baseline security headers compatible with AI Studio iframe hosting
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Strict origin-aware CORS policy for API endpoints (no wildcard '*' on API routes)
  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-paystack-signature');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
    }

    if (req.method === 'OPTIONS') {
      if (origin && !allowedOrigins.has(origin)) {
        res.status(403).json({
          error: {
            code: 'CORS_ORIGIN_FORBIDDEN',
            message: 'Origin is not allowed by CORS policy.',
          },
        });
        return;
      }
      res.status(204).end();
      return;
    }

    next();
  });

  app.use(
    express.json({
      limit: '256kb',
      verify: (req, _res, buf) => {
        (req as RawBodyRequest).rawBody = buf;
      },
    }),
  );

  const apiV1Router = createApiV1Router({
    nodeEnv,
    firebaseProjectId: options.firebaseProjectId,
    webhookSecret: options.webhookSecret,
    verifyToken: options.verifyToken,
    firestoreClient: options.firestoreClient,
    virtualNumberAdapter: options.virtualNumberAdapter,
  });

  app.use('/api/v1', apiV1Router);

  // Unknown API route JSON 404 (prevents HTML SPA fallback from masking bad API paths)
  app.use('/api', (_req, res) => {
    res.status(404).json({
      error: {
        code: 'API_NOT_FOUND',
        message: 'Requested API endpoint does not exist.',
      },
    });
  });

  // Frontend delivery: Vite middleware in development, static dist/ bundle in production
  if (!isProduction && options.viteMiddleware) {
    app.use(options.viteMiddleware);
  } else if (isProduction && fs.existsSync(distDir)) {
    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '1h',
      }),
    );

    const indexHtmlPath = path.resolve(distDir, 'index.html');
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      if (!fs.existsSync(indexHtmlPath)) {
        res.status(503).send('Production build not found. Run npm run build first.');
        return;
      }
      res.sendFile(indexHtmlPath);
    });
  }

  // Centralized JSON error handler
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
      res.status(400).json({
        error: {
          code: 'INVALID_JSON',
          message: 'Request body contains malformed JSON.',
        },
      });
      return;
    }

    if (err instanceof ApiHttpError) {
      res.status(err.statusCode).json({
        error: {
          code: err.code,
          message: err.message,
        },
      });
      return;
    }

    const message =
      isProduction || !req.path.startsWith('/api')
        ? 'An unexpected server error occurred.'
        : err instanceof Error
          ? err.message
          : 'Internal server error.';

    res.status(500).json({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message,
      },
    });
  });

  return app;
}
