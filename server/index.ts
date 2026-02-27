import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();

import express, { type Request, Response, NextFunction } from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import * as Sentry from "@sentry/node";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { formCache } from "./cache";
import { initializeStorage } from "./storage";

// Cleanup cache periodically in Node.js environment
setInterval(() => {
  formCache.cleanup();
}, 10 * 60 * 1000);

// Initialize Sentry for error tracking
Sentry.init({
  dsn: process.env.SENTRY_DSN || "", // Will be empty if not set
  environment: process.env.NODE_ENV || "development",
  tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
  enabled: !!process.env.SENTRY_DSN, // Only enable if DSN is provided
});

const app = express();

// Trust proxy - required for rate limiting and IP detection behind proxies (Replit, etc.)
// Use 1 to trust the first proxy in the chain
app.set('trust proxy', 1);

// Sentry middleware (optional) - only if DSN is configured
if (process.env.SENTRY_DSN) {
  // Basic request tracking without deprecated handlers
  app.use((req, res, next) => {
    Sentry.setContext("request", {
      method: req.method,
      url: req.url,
      ip: req.ip,
    });
    next();
  });
}

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https://static.cloudflareinsights.com", "https://*.paddle.com"], // Needed for Vite in dev, Cloudflare Analytics, and Paddle
      scriptSrcAttr: ["'unsafe-inline'"], // Allow inline event handlers for embed testing
      styleSrc: ["'self'", "'unsafe-inline'", "https://*.paddle.com", "https://fonts.googleapis.com"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "ws:", "wss:", "https://fyll.cc", "https://*.fyll.cc", "https://static.cloudflareinsights.com", "https://*.paddle.com", "https://dmtpjcsncsxcbfboentj.supabase.co", "https://*.supabase.co"], // Allow analytics, api calls, Paddle, and Supabase
      fontSrc: ["'self'", "data:", "https://fonts.gstatic.com"],
      frameSrc: ["'self'", "https://buy.paddle.com", "https://*.paddle.com"], // Allow Paddle checkout iframe
    },
  },
  crossOriginEmbedderPolicy: false, // Allow embedding for form display
  frameguard: { action: 'sameorigin' }, // Explicitly set X-Frame-Options to SAMEORIGIN
}));

// Set Permissions-Policy header to avoid errors
app.use((req, res, next) => {
  res.setHeader(
    'Permissions-Policy',
    'attribution-reporting=(), private-aggregation=(), private-state-token-issuance=(), private-state-token-redemption=(), join-ad-interest-group=(), run-ad-auction=(), browsing-topics=()'
  );
  next();
});

// Rate limiting for API endpoints
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  message: { error: "Too many requests, please try again later." },
  standardHeaders: true,
  legacyHeaders: false,
});

// Stricter rate limiting for form parsing (expensive operation)
const parseLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 10, // Limit each IP to 10 parse requests per 5 minutes
  message: { error: "Too many form parsing requests, please try again later." },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use("/api", apiLimiter);
app.use("/api/parse", parseLimiter);

// Paddle webhook needs raw body for signature verification - parse BEFORE express.json
app.post('/api/webhooks/paddle', express.raw({ type: 'application/json' }), async (req, res) => {
  try {
    const { handlePaddleWebhook } = await import('./paddleWebhook');
    // Parse body manually for webhook handler
    req.body = JSON.parse(req.body.toString());
    await handlePaddleWebhook(req, res);
  } catch (error) {
    console.error('Paddle webhook error:', error);
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: false }));

// Production-safe logging middleware (no sensitive data)
app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      // Only log basic request info, never response bodies in production
      const logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      log(logLine);
    }
  });

  next();
});

(async () => {
  // Import and set up Fyll features
  const { setupAuth } = await import('./auth');
  const { setupSupabaseRoutes } = await import('./supabaseRoutes');
  const { handlePaddleWebhook } = await import('./paddleWebhook');
  const { startCronJobs } = await import('./cronJobs');

  // Initialize storage (connects to Supabase if environment variable is present)
  await initializeStorage();

  // Set up Supabase authentication
  setupAuth(app);

  // Set up Fyll-specific routes
  setupSupabaseRoutes(app);

  // Paddle webhook is now registered above (before JSON parsing)

  // Register legacy routes
  const server = await registerRoutes(app);

  // Start cron jobs for form archiving and discovery
  if (process.env.NODE_ENV === 'production') {
    startCronJobs();
  } else {
    console.log('Cron jobs disabled in development mode');
  }

  app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    // Log error to Sentry if configured
    if (process.env.SENTRY_DSN) {
      Sentry.captureException(err, {
        contexts: {
          request: {
            method: req.method,
            url: req.url,
            headers: req.headers,
          },
        },
      });
    }

    res.status(status).json({ message });
    log(`Error ${status}: ${message}`);
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || '5000', 10);
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true,
  }, () => {
    log(`serving on port ${port}`);
  });
})();
