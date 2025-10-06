import type { Express, Request, Response, NextFunction, RequestHandler } from 'express';
import { createClient } from '@supabase/supabase-js';

// Server-side Supabase client using service role for verifying sessions when needed
const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;

if (process.env.NODE_ENV === 'production') {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Supabase envs required: SUPABASE_URL and SUPABASE_ANON_KEY');
  }
}

export const supabase = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

// Extract user from Supabase auth cookies or Authorization header
export const supabaseAuthMiddleware: RequestHandler = async (req: Request, res: Response, next: NextFunction) => {
  // In dev, if Supabase isn’t configured, allow anonymous with a dev user
  if (!supabase) {
    (req as any).user = { id: 'dev-user', email: 'dev@example.com' };
    return next();
  }

  try {
    // Use Supabase helper to get user from cookies
    const authHeader = req.headers['authorization'];
    let user = null;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring('Bearer '.length);
      const { data, error } = await supabase.auth.getUser(token);
      if (error) throw error;
      user = data.user;
    } else {
      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;
      user = data.user;
    }

    if (!user) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    (req as any).user = user;
    // Ensure user exists in storage for downstream usage
    try {
      const { storage } = await import('./storage');
      await storage.upsertUser({
        id: user.id,
        email: user.email || null,
        firstName: null,
        lastName: null,
        profileImageUrl: null,
      });
    } catch (_) {}
    return next();
  } catch (err) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
};

export async function setupAuth(app: Express) {
  // No sessions required; rely on Supabase cookies/headers
  // Add any CORS or cookie parsing if needed; currently relying on default
  // This maintains parity with previous setupAuth entry point
}