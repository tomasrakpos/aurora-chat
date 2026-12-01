import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AppError, handleApiError } from '@/server/errors/app-error';
import { LOCAL_SESSION_COOKIE } from '@/server/auth/guard';
import { identityEmail, normalizeIdentityName, validateIdentityName } from '@/server/auth/identity';
import { enforceRateLimit } from '@/server/security/rate-limit';
import {
  hashPassword,
  isSupabaseReachableFromServer,
  readLocalDb,
  writeLocalDb,
} from '@/server/storage/local-fallback';

const localAuthSchema = z.object({
  action: z.enum(['signin', 'signup', 'signout']),
  /** Primary field: the human name shown in the login form. */
  name: z.string().trim().min(1).max(80).optional(),
  /** Legacy/email identifiers remain accepted for pre-existing sandbox accounts. */
  email: z.string().trim().max(200).optional(),
  password: z.string().min(6).max(128).optional(),
  username: z.string().trim().min(2).max(50).optional(),
  fullName: z.string().trim().max(100).optional(),
});

/**
 * Local encrypted session endpoint strictly for offline/firewalled dev sandboxes & automated tests.
 * Disabled in production where Supabase Auth handles all sessions directly.
 * Accepts the same name + password contract as the production session endpoint.
 */
export async function POST(request: Request) {
  try {
    if (Boolean(process.env.VERCEL)) {
      throw new AppError('NOT_FOUND', 'Local auth is disabled in production.', 404);
    }

    const reachable = await isSupabaseReachableFromServer();
    if (reachable && process.env.AURORA_FORCE_LOCAL_STORE !== 'true') {
      throw new AppError('CONFLICT', 'Use Supabase Auth directly when reachable.', 409);
    }

    const body = localAuthSchema.parse(await request.json());

    if (body.action === 'signout') {
      const res = NextResponse.json({ ok: true });
      res.cookies.delete(LOCAL_SESSION_COOKIE);
      return res;
    }

    enforceRateLimit(
      `auth:${request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'}`,
      'auth',
    );

    const typedName = (body.name || body.email || body.username || '').trim();
    if (!body.password) {
      throw new AppError('VALIDATION_ERROR', 'Name and password are required.', 400);
    }

    // Literal emails keep addressing legacy sandbox accounts created before the name-based form.
    const literalEmail = typedName.includes('@') ? typedName.toLowerCase() : null;
    const validated = literalEmail ? null : validateIdentityName(typedName);
    if (validated && !validated.ok) {
      throw new AppError('VALIDATION_ERROR', validated.message, 400);
    }

    const displayName = literalEmail
      ? (body.username || body.fullName || literalEmail.split('@')[0] || 'User')
      : normalizeIdentityName((validated as { name: string }).name);
    const email = literalEmail ?? identityEmail(displayName);
    const db = readLocalDb();

    let user = db.users.find((u) => u.email === email);

    if (body.action === 'signup') {
      if (user) {
        throw new AppError('CONFLICT', 'This name is already taken. Try signing in instead.', 409);
      }
      const { hash, salt } = hashPassword(body.password);
      const now = new Date().toISOString();
      user = {
        id: crypto.randomUUID(),
        email,
        password_hash: hash,
        salt,
        created_at: now,
      };
      db.users.push(user);

      db.profiles.push({
        id: user.id,
        email,
        username: displayName,
        full_name: body.fullName || displayName,
        avatar_url: null,
        locale: 'en',
        created_at: now,
        updated_at: now,
      });
    } else {
      if (!user) {
        throw new AppError('UNAUTHORIZED', 'Name or password is incorrect.', 401);
      }
      const { hash } = hashPassword(body.password, user.salt);
      if (hash !== user.password_hash) {
        throw new AppError('UNAUTHORIZED', 'Name or password is incorrect.', 401);
      }
    }

    const token = crypto.randomBytes(32).toString('hex');
    db.sessions[token] = {
      user_id: user.id,
      email: user.email,
      expires_at: Date.now() + 7 * 24 * 60 * 60 * 1000,
    };
    writeLocalDb(db);

    const res = NextResponse.json({
      user: { id: user.id, email: user.email },
      token,
    });
    res.cookies.set(LOCAL_SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60,
    });
    return res;
  } catch (err) {
    return handleApiError(err, 'api/auth/local');
  }
}
