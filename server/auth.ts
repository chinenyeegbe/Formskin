import { Context, Next } from "hono";
import { supabaseAdmin, getSupabaseClient } from "./supabase";
import { getCookie } from "hono/cookie";

export type HonoVariables = {
  user: any;
};

/**
 * Middleware to verify Supabase JWT token
 */
export async function requireAuth(c: Context, next: Next) {
  const authHeader = c.req.header('Authorization');
  let token: string | undefined;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.substring(7);
  } else {
    token = getCookie(c, 'sb_access_token');
  }

  if (!token) {
    return c.json({ error: 'Missing or invalid authorization' }, 401);
  }

  try {
    const supabase = getSupabaseClient(token);
    const { data: { user }, error } = await supabase.auth.getUser();

    if (error || !user) {
      return c.json({ error: 'Invalid or expired token' }, 401);
    }

    c.set('user', user);
    await next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    return c.json({ error: 'Authentication failed' }, 401);
  }
}

/**
 * Optional auth - sets user on context if token is valid
 */
export async function optionalAuth(c: Context, next: Next) {
  const authHeader = c.req.header('Authorization');

  let token: string | undefined;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.substring(7);
  } else {
    token = getCookie(c, 'sb_access_token');
  }

  if (token) {
    try {
      const supabase = getSupabaseClient(token);
      const { data: { user } } = await supabase.auth.getUser();

      if (user) {
        c.set('user', user);
      }
    } catch (error) {
      console.log('Optional auth failed:', error);
    }
  }

  await next();
}
