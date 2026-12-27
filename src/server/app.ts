import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createApiV1Router } from './apiRouter.ts';
import type { VerifyTokenFn } from './firebaseAuth.ts';
import type { FirestoreClient } from './firestoreRest.ts';
import type { VirtualNumberSupplierAdapter } from './virtualNumbersSupplier.ts';
import {
  PUBLIC_INDEXABLE_ROUTES,
  isKnownRoutePath,
  matchAppRoute,
  normalizePathname,
} from '../lib/router.ts';
import {
  buildRouteJsonLd,
  buildRouteSeoMetadata,
  injectHeadSeoTags,
} from '../lib/seo.ts';

export interface CreateServerAppOptions {
  nodeEnv?: string;
  appUrl?: string;
  corsAllowedOrigins?: string;
  distDir?: string;
  firebaseProjectId?: string;
  webhookSecret?: string;
  viteMiddleware?: express.RequestHandler;
  renderDevHtml?: (url: string) => Promise<string>;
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

function resolvePublicBaseUrl(req: Request, configuredAppUrl?: string): string {
  const trimmedConfigured = configuredAppUrl?.trim();
  if (trimmedConfigured) {
    try {
      const parsed = new URL(trimmedConfigured);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin;
      }
    } catch {
      // Fall through to validated request origin
    }
  }

  const host = req.get('host')?.trim();
  if (host) {
    const protocol = req.protocol === 'https' ? 'https' : 'http';
    try {
      const parsed = new URL(`${protocol}://${host}`);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin;
      }
    } catch {
      // Fall through to localhost default
    }
  }

  return 'http://localhost:3000';
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function isHtmlNavigationRequest(req: Request): boolean {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return false;
  }
  const pathname = req.path;
  if (
    pathname.startsWith('/api') ||
    pathname.startsWith('/@') ||
    pathname.startsWith('/src/') ||
    pathname.startsWith('/node_modules/') ||
    pathname.startsWith('/assets/')
  ) {
    return false;
  }
  const lastSegment = pathname.split('/').pop() ?? '';
  if (lastSegment.includes('.')) {
    return false;
  }
  return true;
}

function renderSeoHtml(rawHtml: string, pathname: string, baseUrl: string): {
  html: string;
  statusCode: 200 | 404;
  robotsHeader: string | null;
} {
  const matched = matchAppRoute(pathname);
  const known = isKnownRoutePath(pathname);
  const robotsHeader = !known
    ? 'noindex, nofollow'
    : matched !== null && matched.robots !== 'index, follow'
      ? matched.robots
      : null;
  const statusCode: 200 | 404 = known ? 200 : 404;
  const meta = buildRouteSeoMetadata(pathname, baseUrl);
  const jsonLd = known ? buildRouteJsonLd(normalizePathname(pathname), baseUrl) : null;

  return {
    html: injectHeadSeoTags(rawHtml, meta, jsonLd),
    statusCode,
    robotsHeader,
  };
}

export function createServerApp(options: CreateServerAppOptions = {}): express.Express {
  const nodeEnv = options.nodeEnv ?? process.env.NODE_ENV ?? 'development';
  const isProduction = nodeEnv === 'production';
  const configuredAppUrl = options.appUrl ?? process.env.APP_URL;
  const distDir = path.resolve(options.distDir ?? path.resolve(process.cwd(), 'dist'));
  const allowedOrigins = buildAllowedOrigins({
    appUrl: configuredAppUrl,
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

  // Strict origin-aware CORS policy + crawler protection for all API endpoints
  app.use('/api', (req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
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

  // Dynamic robots.txt aligned with crawlability best practices:
  // disallow /api/ only so search engines can discover noindex directives on private HTML routes
  app.get('/robots.txt', (req, res) => {
    const baseUrl = resolvePublicBaseUrl(req, configuredAppUrl);
    const lines = [
      'User-agent: *',
      'Allow: /',
      'Disallow: /api/',
      '',
      `Sitemap: ${baseUrl}/sitemap.xml`,
      '',
    ];
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.status(200).send(lines.join('\n'));
  });

  // Dynamic XML sitemap containing only existing public, indexable routes
  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = resolvePublicBaseUrl(req, configuredAppUrl);
    const urls = PUBLIC_INDEXABLE_ROUTES.map((routePath) => {
      const loc = escapeXml(routePath === '/' ? `${baseUrl}/` : `${baseUrl}${routePath}`);
      return `  <url>\n    <loc>${loc}</loc>\n  </url>`;
    }).join('\n');
    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      urls,
      '</urlset>',
      '',
    ].join('\n');
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.status(200).send(xml);
  });

  // Frontend delivery: Vite middleware in development, static dist/ bundle in production
  if (!isProduction && options.viteMiddleware) {
    // Inject route-aware SEO metadata, JSON-LD, X-Robots-Tag, and true HTTP 404 before Vite's SPA fallback
    app.use((req, res, next) => {
      if (!isHtmlNavigationRequest(req)) {
        next();
        return;
      }

      const baseUrl = resolvePublicBaseUrl(req, configuredAppUrl);
      const matched = matchAppRoute(req.path);
      const known = isKnownRoutePath(req.path);
      const robotsHeader = !known
        ? 'noindex, nofollow'
        : matched !== null && matched.robots !== 'index, follow'
          ? matched.robots
          : null;

      if (robotsHeader) {
        res.setHeader('X-Robots-Tag', robotsHeader);
      }

      if (!options.renderDevHtml) {
        if (!known) {
          res.status(404).setHeader('Content-Type', 'text/html; charset=utf-8');
          if (req.method === 'HEAD') {
            res.end();
            return;
          }
          const meta = buildRouteSeoMetadata(req.path, baseUrl);
          res.send(injectHeadSeoTags('<!doctype html><html><head></head><body><h1>404 — Page Not Found</h1></body></html>', meta, null));
          return;
        }
        next();
        return;
      }

      options
        .renderDevHtml(req.originalUrl)
        .then((rawHtml) => {
          const rendered = renderSeoHtml(rawHtml, req.path, baseUrl);
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          if (req.method === 'HEAD') {
            res.status(rendered.statusCode).end();
            return;
          }
          res.status(rendered.statusCode).send(rendered.html);
        })
        .catch(next);
    });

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

      const baseUrl = resolvePublicBaseUrl(req, configuredAppUrl);
      const rawHtml = fs.readFileSync(indexHtmlPath, 'utf-8');
      const rendered = renderSeoHtml(rawHtml, req.path, baseUrl);

      if (rendered.robotsHeader) {
        res.setHeader('X-Robots-Tag', rendered.robotsHeader);
      }

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.status(rendered.statusCode).send(rendered.html);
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
