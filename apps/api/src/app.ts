import helmet from "@fastify/helmet";
import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
import { fromNodeHeaders } from "better-auth/node";
import Fastify, { type FastifyError, type FastifyReply, type FastifyRequest } from "fastify";
import { ZodError } from "zod";
import { auth } from "./auth";
import { env } from "./env";
import { HttpError } from "./errors";
import { aiPublicRoutes, aiRoutes } from "./routes/ai";
import { courseRoutes } from "./routes/courses";
import { mcpRoutes } from "./routes/mcp";
import { meRoutes } from "./routes/me";
import { submissionRoutes } from "./routes/submissions";
import { trackingRoutes } from "./routes/tracking";
import { MAX_ATTACHMENT_BYTES } from "./services/submissions";

declare module "fastify" {
  interface FastifyRequest {
    userId: string;
  }
}

const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Protection CSRF en complément du cookie SameSite=Lax : une requête qui modifie des données avec
 * la session du navigateur doit venir du front Acadmy.
 */
async function sameOriginOnly(req: FastifyRequest, reply: FastifyReply) {
  if (!UNSAFE_METHODS.has(req.method)) return;
  const origin = req.headers.origin;
  const fetchSite = req.headers["sec-fetch-site"];
  if ((origin && !env.WEB_ORIGINS.includes(origin)) || (!origin && fetchSite === "cross-site")) {
    return reply.code(403).send({ error: "Origine de la requête refusée" });
  }
}

export function buildApp() {
  const app = Fastify({
    logger: { level: process.env.LOG_LEVEL ?? "info" },
    // Un cours importé ou une fiche peut peser quelques centaines de Ko.
    bodyLimit: 2 * 1024 * 1024,
    trustProxy: env.TRUST_PROXY ? (_address: string, hop: number) => hop < Number(env.TRUST_PROXY) : false,
  });

  app.decorateRequest("userId", "");

  app.register(helmet, {
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
    crossOriginResourcePolicy: { policy: "same-origin" },
  });

  app.addHook("onSend", async (_req, reply) => {
    reply.header("cache-control", "no-store");
  });

  // Un fichier de cours peut arriver en YAML brut (text/yaml, text/plain) sur l'API de l'enseignant IA.
  app.addContentTypeParser(["text/yaml", "application/yaml", "application/x-yaml"], { parseAs: "string" }, (_req, body, done) => done(null, body));

  app.setErrorHandler((err: FastifyError | ZodError | HttpError, req, reply) => {
    if (err instanceof ZodError) {
      return reply.code(400).send({ error: "Données invalides", details: err.issues.map((i) => `${i.path.join(".") || "(corps)"} : ${i.message}`) });
    }
    const status = err.statusCode ?? 500;
    if (status >= 500) req.log.error(err);
    return reply.code(status).send({ error: status < 500 ? err.message : "Erreur interne", ...(err instanceof HttpError && err.details ? { details: err.details } : {}) });
  });

  app.get("/api/health", { logLevel: "silent" }, async () => ({ ok: true }));
  app.register(aiPublicRoutes);

  // Better Auth : on transmet la requête brute, sans parser le corps.
  app.register(async (instance) => {
    instance.removeAllContentTypeParsers();
    instance.addContentTypeParser("*", { parseAs: "string" }, (_req, body, done) => done(null, body));
    instance.route({
      method: ["GET", "POST"],
      url: "/api/auth/*",
      handler: async (req, reply) => {
        const headers = fromNodeHeaders(req.headers);
        headers.set("x-forwarded-for", req.ip);
        const body = req.method === "GET" ? undefined : (req.body as string | undefined) || undefined;
        const res = await auth.handler(new Request(new URL(req.url, env.BETTER_AUTH_URL), { method: req.method, headers, body }));
        reply.status(res.status);
        res.headers.forEach((value, key) => {
          if (key !== "set-cookie" && key !== "content-length") reply.header(key, value);
        });
        const cookies = res.headers.getSetCookie();
        if (cookies.length) reply.header("set-cookie", cookies);
        return reply.send(res.body ? Buffer.from(await res.arrayBuffer()) : null);
      },
    });
  });

  // L'enseignant IA : API REST et serveur MCP, authentifiés par jeton (jamais par cookie).
  app.register(
    async (instance) => {
      await instance.register(rateLimit, { max: 120, timeWindow: "1 minute" });
      instance.addContentTypeParser("text/plain", { parseAs: "string" }, (_req, body, done) => done(null, body));
      await instance.register(aiRoutes, { prefix: "/api/ai" });
      await instance.register(mcpRoutes);
    },
  );

  // Routes de l'application : session obligatoire.
  app.register(
    async (instance) => {
      instance.removeContentTypeParser("text/plain");
      await instance.register(rateLimit, { max: 300, timeWindow: "1 minute" });
      await instance.register(multipart, { limits: { fileSize: MAX_ATTACHMENT_BYTES, files: 1, fields: 5 } });
      instance.addHook("onRequest", sameOriginOnly);
      instance.addHook("preHandler", async (req, reply) => {
        const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
        if (!session) return reply.code(401).send({ error: "Connecte-toi pour continuer" });
        req.userId = session.user.id;
      });
      instance.register(meRoutes);
      instance.register(courseRoutes);
      instance.register(trackingRoutes);
      instance.register(submissionRoutes);
    },
    { prefix: "/api" },
  );

  return app;
}
