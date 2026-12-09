import type { NextFunction, Request, Response } from 'express';
import { getSupabaseAdmin, isLocalMode } from '../lib/supabase.js';
import { localDb, LOCAL_JWT_SECRET } from '../lib/localdb.js';
import type { Role } from '@telemed/schemas';
import { unauthorized } from '../lib/http.js';
import jwt from 'jsonwebtoken';

export type AuthUser = { id: string; email: string; role: Role; fullName: string };

declare global {
  namespace Express {
    interface Request { user?: AuthUser; }
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) { unauthorized(res); return; }
    const token = header.slice(7);

    let userId: string;
    let userEmail: string;

    if (isLocalMode()) {
      // Verify JWT locally
      let payload: any;
      try { payload = jwt.verify(token, LOCAL_JWT_SECRET); }
      catch { unauthorized(res, 'Invalid or expired session'); return; }
      userId = payload.sub;
      userEmail = payload.email ?? '';
    } else {
      const supabase = getSupabaseAdmin();
      const { data: userData, error: userErr } = await supabase.auth.getUser(token);
      if (userErr || !userData?.user) { unauthorized(res, 'Invalid or expired session'); return; }
      userId = userData.user.id;
      userEmail = userData.user.email ?? '';
    }

    const supabase = getSupabaseAdmin();
    const { data: profile } = await supabase
      .from('profiles').select('id, role, display_name, email').eq('id', userId).single();

    if (!profile) { unauthorized(res, 'No profile found for this account'); return; }

    req.user = { id: userId, email: (profile.email as string) || userEmail, role: profile.role as Role, fullName: profile.display_name as string };
    next();
  } catch (err) { next(err); }
}
