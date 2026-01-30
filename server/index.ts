import "dotenv/config";
import { Hono } from "hono";
import { logger } from "hono/logger";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import { type HonoVariables } from "./auth.js";
import honoRoutes from "./hono-routes.js";
import supabaseRoutes from "./supabaseRoutes.js";
import { startCronJobs } from "./cronJobs.js";

function log(message: string, source = "hono") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
  console.log(`${formattedTime} [${source}] ${message}`);
}

const app = new Hono<{ Variables: HonoVariables }>();

// Security headers (Hono equivalent of helmet)
app.use("*", secureHeaders({
  contentSecurityPolicy: {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https://cdn.paddle.com", "https://sandbox-cdn.paddle.com"],
    scriptSrcElem: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https://cdn.paddle.com", "https://sandbox-cdn.paddle.com"],
    styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
    imgSrc: ["'self'", "data:", "https:"],
    connectSrc: ["'self'", "ws:", "wss:", "https:", "https://*.paddle.com", "https://sandbox-cdn.paddle.com"],
    fontSrc: ["'self'", "data:", "https://fonts.gstatic.com"],
    frameSrc: ["'self'", "https://*.paddle.com", "https://sandbox-cdn.paddle.com"],
  },
  xFrameOptions: "SAMEORIGIN",
}));

// CORS
app.use("*", cors());

// Logging
app.use("*", logger((str) => log(str, "hono")));

// Paddle Webhook - Needs special handling for raw body verification
app.post("/api/webhooks/paddle", async (c) => {
  try {
    const { handlePaddleWebhook } = await import("./paddleWebhook.js");
    const rawBody = await c.req.arrayBuffer();
    const body = JSON.parse(new TextDecoder().decode(rawBody));

    console.log("[Hono] Received Paddle webhook");

    const mockRes = {
      status: (code: number) => ({ json: (data: any) => c.json(data, code as any) }),
      json: (data: any) => c.json(data),
    } as any;
    const mockReq = {
      body,
      headers: c.req.header(),
    } as any;

    await handlePaddleWebhook(mockReq, mockRes);
    return c.json({ received: true });
  } catch (error) {
    console.error("Paddle webhook error:", error);
    return c.json({ error: "Webhook processing failed" }, 500);
  }
});

// Mount specialized routers
// specific routes must be mounted before generic parameter routes (e.g. /api/forms/my-forms before /api/forms/:id)
app.route("/", supabaseRoutes);
app.route("/", honoRoutes);

// Auth session endpoint
import { requireAuth } from "./auth.js";
app.get("/api/auth/session", requireAuth, (c) => {
  return c.json({ user: c.get("user") });
});

// Error handling
app.onError((err, c) => {
  console.error(`Status ${c.res.status}: ${err.message}`);
  return c.json({ message: err.message || "Internal Server Error" }, (err as any).status || 500);
});

// Environment detection
const isProd = process.env.NODE_ENV === "production";

export { app };

// Standard Node.js entry point logic
import { fileURLToPath } from 'url';
if (typeof process !== "undefined" && process.versions?.node && process.argv[1] === fileURLToPath(import.meta.url)) {
  (async () => {
    const { setupVite, serveStatic } = await import("./vite.js");

    if (!isProd) {
      await setupVite(app);
    } else {
      serveStatic(app);
    }

    // Start cron jobs
    startCronJobs();

    const { serve } = await import("@hono/node-server");
    const port = parseInt(process.env.PORT || "5001", 10);

    serve({
      fetch: (req, env) => {
        // Pass standard env but also the node objects if we need them in the bridge
        return app.fetch(req, env);
      },
      port,
    }, (info) => {
      log(`Local Hono server listening on port ${info.port}`);
    });
  })();
}

// Export for Cloudflare Workers
export default app;
