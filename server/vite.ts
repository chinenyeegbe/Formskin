import { Hono } from "hono";
import fs from "fs";
import path from "path";
import { createServer as createViteServer, createLogger } from "vite";
import viteConfig from "../vite.config";
import { nanoid } from "nanoid";
import { serveStatic as nodeServeStatic } from "@hono/node-server/serve-static";

const viteLogger = createLogger();

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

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
    server: { middlewareMode: true },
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
            resolve(c.html(page));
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
      return c.html(page);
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

  app.get("*", async (c) => {
    const html = await fs.promises.readFile(path.resolve(distPath, "index.html"), "utf-8");
    return c.html(html);
  });
}
