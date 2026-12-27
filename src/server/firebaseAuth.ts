import fs from 'node:fs';
import path from 'node:path';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import type { NextFunction, Request, Response } from 'express';
import { ApiHttpError } from './app.ts';

export interface FirebaseAppletConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId: string;
}

export interface VerifiedFirebaseCaller {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
  idToken: string;
}

export type VerifyTokenFn = (idToken: string) => Promise<VerifiedFirebaseCaller>;

declare global {
  namespace Express {
    interface Request {
      firebaseAuth?: VerifiedFirebaseCaller;
    }
  }
}

export function loadFirebaseAppletConfig(): FirebaseAppletConfig | null {
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (!fs.existsSync(configPath)) {
    return null;
  }
  try {
    const raw = fs.readFileSync(configPath, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<FirebaseAppletConfig>;
    if (!parsed.projectId || parsed.projectId === 'remixed-project-id') {
      return null;
    }
    return {
      projectId: parsed.projectId,
      appId: parsed.appId ?? '',
      apiKey: parsed.apiKey ?? '',
      authDomain: parsed.authDomain ?? '',
      firestoreDatabaseId: parsed.firestoreDatabaseId || '(default)',
    };
  } catch {
    return null;
  }
}

export interface FirebaseDecodedTokenLike {
  uid: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
}

export function createTokenVerifierFromFn(
  verifyIdTokenFn: (idToken: string, checkRevoked?: boolean) => Promise<FirebaseDecodedTokenLike>,
): VerifyTokenFn {
  return async (idToken: string): Promise<VerifiedFirebaseCaller> => {
    try {
      const decoded = await verifyIdTokenFn(idToken, true);
      return {
        uid: decoded.uid,
        email: typeof decoded.email === 'string' ? decoded.email : '',
        emailVerified: decoded.email_verified === true,
        name: typeof decoded.name === 'string' ? decoded.name : '',
        idToken,
      };
    } catch (err) {
      const errCode =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';
      if (errCode === 'auth/id-token-revoked' || errCode === 'auth/user-disabled') {
        throw new ApiHttpError(
          401,
          'AUTH_TOKEN_REVOKED',
          'Your session token has been revoked. Please sign in again.',
        );
      }
      throw err;
    }
  };
}

export function createDefaultTokenVerifier(): VerifyTokenFn {
  return async (idToken: string): Promise<VerifiedFirebaseCaller> => {
    const config = loadFirebaseAppletConfig();
    if (!config) {
      throw new ApiHttpError(
        503,
        'FIREBASE_NOT_CONFIGURED',
        'Firebase project configuration is not initialized.',
      );
    }

    const app = getApps().length
      ? getApp()
      : initializeApp({
          projectId: config.projectId,
        });

    const verifier = createTokenVerifierFromFn((token, checkRevoked) =>
      getAuth(app).verifyIdToken(token, checkRevoked),
    );
    return verifier(idToken);
  };
}

export function createRequireFirebaseAuth(verifyToken: VerifyTokenFn) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw new ApiHttpError(
          401,
          'AUTH_TOKEN_MISSING',
          'Authentication bearer token is required.',
        );
      }

      const idToken = authHeader.slice('Bearer '.length).trim();
      if (!idToken) {
        throw new ApiHttpError(
          401,
          'AUTH_TOKEN_MISSING',
          'Authentication bearer token is empty.',
        );
      }

      const caller = await verifyToken(idToken);
      req.firebaseAuth = caller;
      next();
    } catch (err) {
      if (err instanceof ApiHttpError) {
        next(err);
        return;
      }
      next(
        new ApiHttpError(
          401,
          'AUTH_TOKEN_INVALID',
          'Your session token is invalid or expired. Please sign in again.',
        ),
      );
    }
  };
}

export function requireVerifiedEmail(req: Request, _res: Response, next: NextFunction) {
  if (!req.firebaseAuth) {
    next(new ApiHttpError(401, 'AUTH_TOKEN_MISSING', 'Authentication is required.'));
    return;
  }
  if (!req.firebaseAuth.emailVerified) {
    next(
      new ApiHttpError(
        403,
        'EMAIL_NOT_VERIFIED',
        'Verify your email address before accessing store setup.',
      ),
    );
    return;
  }
  next();
}
