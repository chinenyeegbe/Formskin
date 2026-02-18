import { Context, Next } from "hono";
import { getSupabaseClient } from "./supabase.js";

export type HonoVariables = {
  user?: any;
};

export async function requireAuth(c: Context<{ Variables: HonoVariables }>, next: Next) {
  const authHeader = c.req.header('Authorization');

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return c.json({ error: 'Missing or invalid authorization header' }, 401);
  }

  const token = authHeader.substring(7);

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

export async function optionalAuth(c: Context<{ Variables: HonoVariables }>, next: Next) {
  const authHeader = c.req.header('Authorization');

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);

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
