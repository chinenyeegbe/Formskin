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
import { type HonoVariables } from "./hono-auth.js";
import honoRoutes from "./hono-routes.js";
import supabaseRoutes from "./hono-supabase-routes.js";
import { injectMetaTags } from "./utils/seo.js";
import { initializeStorage } from "./storage.js";

const app = new Hono<{ Variables: HonoVariables }>();

// Middleware to populate process.env with Cloudflare bindings
// This ensures compatibility with libraries expecting process.env (like Supabase client)
app.use("*", async (c, next) => {
    if (c.env) {
        const processEnv = process.env as any;
        // Copy string environment variables
        for (const [key, value] of Object.entries(c.env)) {
            if (typeof value === 'string') {
                processEnv[key] = value;
            }
        }
    }
    
    // Initialize storage with the environment variables
    await initializeStorage(c.env);
    
    await next();
});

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
import { requireAuth } from "./hono-auth.js";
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

// Catch-all: serve static assets from ASSETS binding with SEO injection for form pages
app.get("*", async (c) => {
    const env = c.env as any;
    const url = new URL(c.req.url);
    const path = url.pathname;

    // Skip API routes (already handled by earlier route mounts)
    if (path.startsWith('/api/')) {
        return c.notFound();
    }
    
    // Prevent access to internal worker files
    if (path === '/_worker.js' || path.endsWith('.map')) {
        return c.notFound();
    }

    // Try to serve static assets directly (CSS, JS, images, etc.)
    if (env?.ASSETS) {
        // For known static file extensions, serve directly
        const staticExtensions = /\.(js|css|svg|png|jpg|jpeg|gif|ico|woff|woff2|ttf|eot|json|xml|txt|webmanifest|map)$/i;
        if (staticExtensions.test(path)) {
            try {
                const assetResponse = await env.ASSETS.fetch(c.req.raw);
                if (assetResponse.status === 200) {
                    return assetResponse;
                }
            } catch { }
        }

        // For HTML pages (SPA routes), serve index.html with SEO injection
        try {
            const indexUrl = new URL('/', url.origin);
            const indexResponse = await env.ASSETS.fetch(new Request(indexUrl.toString()));
            if (indexResponse.status === 200) {
                const html = await indexResponse.text();
                const enrichedHtml = await injectMetaTags(html, path);
                return new Response(enrichedHtml, {
                    status: 200,
                    headers: {
                        'Content-Type': 'text/html; charset=utf-8',
                        'Cache-Control': 'no-cache',
                    },
                });
            }
        } catch (e) {
            console.error('Error serving SPA page:', e);
        }
    }

    return c.notFound();
});

// Export for Cloudflare Workers with Environment Bridge
export default {
    async fetch(request: Request, env: any, ctx: any) {
        // Bridge Cloudflare bindings to Node.js process.env
        // This allows code referencing process.env (like storage.ts) to find secrets
        if (env && typeof globalThis.process !== 'undefined') {
            for (const key in env) {
                if (typeof env[key] === 'string') {
                    globalThis.process.env[key] = env[key];
                }
            }
        }
        
        // Ensure storage is initialized with correct environment variables
        await initializeStorage();

        return app.fetch(request, env, ctx);
    }
};
