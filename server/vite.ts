import { Hono } from "hono";
import fs from "fs";
import path from "path";
import { createServer as createViteServer, createLogger } from "vite";
import viteConfig from "../vite.config";
import { nanoid } from "nanoid";
import { serveStatic as nodeServeStatic } from "@hono/node-server/serve-static";
import { injectMetaTags } from "./utils/seo.js";

const viteLogger = createLogger();

// Log function moved to ./utils/log.ts

export async function setupVite(app: Hono<any>) {
  const vite = await createViteServer({
    ...viteConfig,
    configFile: false,
    customLogger: {
      ...viteLogger,
      error: (msg, options) => {
        viteLogger.error(msg, options);
        process.exit(1);
      },
    },
    server: { middlewareMode: true, hmr: { port: 24680 } },
    appType: "custom",
  });

  // Bridge Vite's connect middleware to Hono in development
  app.use("*", async (c, next) => {
    const url = c.req.path;
    if (url.startsWith('/api/')) return await next();

    // In development with @hono/node-server, the raw node objects are in c.env
    const nodeReq = (c.env as any)?.incoming || (c.env as any)?.nodeReq;
    const nodeRes = (c.env as any)?.outgoing || (c.env as any)?.nodeRes;

    if (nodeReq && nodeRes) {
      return new Promise((resolve) => {
        vite.middlewares(nodeReq, nodeRes, async () => {
          try {
            const clientTemplate = path.resolve(
              import.meta.dirname,
              "..",
              "client",
              "index.html",
            );

            let template = await fs.promises.readFile(clientTemplate, "utf-8");
            template = template.replace(
              `src="/src/main.tsx"`,
              `src="/src/main.tsx?v=${nanoid()}"`,
            );
            const page = await vite.transformIndexHtml(url, template);
            const enrichedPage = await injectMetaTags(page, url);
            resolve(c.html(enrichedPage));
          } catch (e) {
            vite.ssrFixStacktrace(e as Error);
            resolve(next());
          }
        });
      });
    }

    // Fallback for cases where node objects aren't available
    try {
      const clientTemplate = path.resolve(import.meta.dirname, "..", "client", "index.html");
      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      const page = await vite.transformIndexHtml(url, template);
      const enrichedPage = await injectMetaTags(page, url);
      return c.html(enrichedPage);
    } catch (e) {
      return await next();
    }
  });
}

export function serveStatic(app: Hono<any>) {
  const distPath = path.resolve(import.meta.dirname, "public");

  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}`,
    );
  }

  app.use("/assets/*", nodeServeStatic({ root: distPath }));
  app.use("/robots.txt", nodeServeStatic({ root: distPath }));
  app.use("/sitemap.xml", nodeServeStatic({ root: distPath }));
  app.use("/manifest.json", nodeServeStatic({ root: distPath }));
  app.use("/favicon.svg", nodeServeStatic({ root: distPath }));
  app.use("/llms.txt", nodeServeStatic({ root: distPath }));

  app.get("*", async (c) => {
    const html = await fs.promises.readFile(path.resolve(distPath, "index.html"), "utf-8");
    const enrichedHtml = await injectMetaTags(html, c.req.path);
    return c.html(enrichedHtml);
  });
}
