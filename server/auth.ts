import type { Express, Request, Response, NextFunction } from "express";
import { supabaseAdmin, getSupabaseClient } from "./supabase";

// Middleware to verify Supabase JWT token
export async function requireAuth(req: Request & { user?: any }, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid authorization header' });
  }

  const token = authHeader.substring(7); // Remove 'Bearer ' prefix
  
  try {
    const supabase = getSupabaseClient(token);
    const { data: { user }, error } = await supabase.auth.getUser();
    
    if (error || !user) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }
    
    req.user = user;
    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    return res.status(401).json({ error: 'Authentication failed' });
  }
}

// Optional auth - sets req.user if token is valid, but doesn't block request
export async function optionalAuth(req: Request & { user?: any }, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    
    try {
      const supabase = getSupabaseClient(token);
      const { data: { user } } = await supabase.auth.getUser();
      
      if (user) {
        req.user = user;
      }
    } catch (error) {
      // Silently fail for optional auth
      console.log('Optional auth failed:', error);
    }
  }
  
  next();
}

export function setupAuth(app: Express) {
  // Supabase handles auth on the client side via SDK
  // We just provide endpoints to check auth status server-side if needed
  
  app.get('/api/auth/session', requireAuth, (req: any, res) => {
    res.json({ user: req.user });
  });
  
  // Logout is handled client-side via supabase.auth.signOut()
  // Signup is handled client-side via supabase.auth.signUp()
  // Login is handled client-side via supabase.auth.signInWithPassword()
  
  console.log('Supabase auth endpoints configured');
}

export type HonoVariables = {
  user?: any;
};
