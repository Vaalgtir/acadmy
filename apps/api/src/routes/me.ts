import { connectionPrompt, type AiTeacherDTO, type DashboardDTO } from "@acadmy/core";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db";
import { env } from "../env";
import { dashboardCourse, loadEnrollment } from "../services/views";
import { ensureAiTeacher, issueToken, revokeTokens } from "../tokens";

const urls = () => ({ plateforme: env.PUBLIC_URL, guide: env.GUIDE_URL, mcp: `${env.PUBLIC_URL}/mcp` });

export async function meRoutes(app: FastifyInstance) {
  app.get("/me/dashboard", async (req): Promise<DashboardDTO> => {
    const [user, teacher, enrollments] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: req.userId } }),
      ensureAiTeacher(req.userId),
      prisma.enrollment.findMany({ where: { userId: req.userId, status: "ACTIVE" }, orderBy: { createdAt: "asc" }, select: { id: true } }),
    ]);
    const activeToken = await prisma.aiToken.findFirst({ where: { aiTeacherId: teacher.id, revokedAt: null } });
    const cours = [];
    for (const e of enrollments) cours.push(dashboardCourse(await loadEnrollment(e.id, req.userId)));
    return {
      aujourdhui: env.today(),
      utilisateur: { nom: user.name },
      enseignant: { nom: teacher.name, connecte: !!activeToken?.lastUsedAt },
      cours,
    };
  });

  app.get("/me/ai-teacher", async (req): Promise<AiTeacherDTO> => {
    const teacher = await ensureAiTeacher(req.userId);
    const [token, activity] = await Promise.all([
      prisma.aiToken.findFirst({ where: { aiTeacherId: teacher.id, revokedAt: null }, orderBy: { createdAt: "desc" } }),
      prisma.aiActivity.findMany({ where: { aiTeacherId: teacher.id }, orderBy: { createdAt: "desc" }, take: 15 }),
    ]);
    return {
      nom: teacher.name,
      jeton: token ? { prefixe: token.prefix, creeLe: token.createdAt.toISOString(), derniereUtilisation: token.lastUsedAt?.toISOString() ?? null } : null,
      activite: activity.map((a) => ({ type: a.kind, resume: a.summary, creeLe: a.createdAt.toISOString() })),
      urls: urls(),
    };
  });

  app.patch("/me/ai-teacher", async (req) => {
    const { nom } = z.object({ nom: z.string().trim().min(1).max(40) }).parse(req.body);
    const teacher = await ensureAiTeacher(req.userId);
    await prisma.aiTeacher.update({ where: { id: teacher.id }, data: { name: nom } });
    return { ok: true };
  });

  /** Nouveau jeton (l'ancien est révoqué) : le seul moment où il est visible en clair, dans l'encart. */
  app.post("/me/ai-teacher/token", async (req) => {
    const { raw, teacher } = await issueToken(req.userId);
    const u = urls();
    return { jeton: raw, encart: connectionPrompt({ nom: teacher.name, plateforme: u.plateforme, guide: u.guide, jeton: raw }), urls: u };
  });

  app.delete("/me/ai-teacher/token", async (req) => {
    await revokeTokens(req.userId);
    return { ok: true };
  });
}
