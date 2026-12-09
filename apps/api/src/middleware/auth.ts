import type { NextFunction, Request, Response } from 'express';
import { getSupabaseAdmin } from '../lib/supabase.js';
import type { Role } from '@telemed/schemas';
import { unauthorized } from '../lib/http.js';

export type AuthUser = {
  id: string;
  email: string;
  role: Role;
  fullName: string;
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

/** Extracts and verifies the Supabase JWT, then loads the user's role from profiles. */
export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      unauthorized(res);
      return;
    }
    const token = header.slice(7);

    const supabase = getSupabaseAdmin();
    const { data: userData, error: userErr } = await supabase.auth.getUser(token);
    if (userErr || !userData?.user) {
      unauthorized(res, 'Invalid or expired session');
      return;
    }

    const { data: profile, error: profileErr } = await supabase
      .from('profiles')
      .select('id, role, display_name, email')
      .eq('id', userData.user.id)
      .single();

    if (profileErr || !profile) {
      unauthorized(res, 'No profile found for this account');
      return;
    }

    req.user = {
      id: profile.id,
      email: profile.email ?? userData.user.email ?? '',
      role: profile.role as Role,
      fullName: profile.display_name,
    };
    next();
  } catch (err) {
    next(err);
  }
}
