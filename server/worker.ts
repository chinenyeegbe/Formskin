/**
 * Cloudflare Worker Entry Point
 * 
 * This file is the dedicated entry point for Cloudflare Workers deployment.
 * It excludes all Node.js-specific dependencies like Vite, @hono/node-server,
 * and other dev-only modules that shouldn't be in the worker bundle.
 */

// Polyfill Node.js globals for Cloudflare Workers
import "./polyfills/node-globals.js";

import { Hono } from "hono";
import { logger } from "hono/logger";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import { type HonoVariables } from "./auth.js";
import honoRoutes from "./hono-routes.js";
import supabaseRoutes from "./supabaseRoutes.js";

const app = new Hono<{ Variables: HonoVariables }>();

// Security headers
app.use("*", secureHeaders({
    contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        imgSrc: ["'self'", "data:", "https:"],
        connectSrc: ["'self'", "ws:", "wss:", "https:"],
        fontSrc: ["'self'", "data:", "https://fonts.gstatic.com"],
        frameSrc: ["'self'"],
    },
    xFrameOptions: "SAMEORIGIN",
}));

// CORS
app.use("*", cors());

// Logging
app.use("*", logger());

// Paddle Webhook
app.post("/api/webhooks/paddle", async (c) => {
    try {
        const { handlePaddleWebhook } = await import("./paddleWebhook.js");
        const rawBody = await c.req.arrayBuffer();
        const body = JSON.parse(new TextDecoder().decode(rawBody));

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

// Mount routes
app.route("/", honoRoutes);
app.route("/", supabaseRoutes);

// Auth session endpoint
import { requireAuth } from "./auth.js";
app.get("/api/auth/session", requireAuth, (c) => {
    return c.json({ user: c.get("user") });
});

// Error handling
app.onError((err, c) => {
    console.error(`Error: ${err.message}`);
    return c.json({ message: err.message || "Internal Server Error" }, (err as any).status || 500);
});

// Export for Cloudflare Workers
// Permissions Policy to reduce console noise
app.use("*", async (c, next) => {
    await next();
    c.res.headers.delete("Permissions-Policy");
});

// Export for Cloudflare Workers with Environment Bridge
export default {
    fetch(request: Request, env: any, ctx: any) {
        // Bridge Cloudflare bindings to Node.js process.env
        // This allows code referencing process.env (like storage.ts) to find secrets
        if (env && typeof globalThis.process !== 'undefined') {
            for (const key in env) {
                if (typeof env[key] === 'string') {
                    globalThis.process.env[key] = env[key];
                }
            }
        }
        return app.fetch(request, env, ctx);
    }
};
