import { isMonday, nextMonday, type CourseSummaryDTO } from "@acadmy/core";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db";
import { env } from "../env";
import { badRequest, forbidden, notFound } from "../errors";
import { assertAuthor, importCourse } from "../services/import";
import { courseDetail, courseSummaries } from "../services/views";

const mondaySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isMonday, "le cours démarre un lundi");

export async function courseRoutes(app: FastifyInstance) {
  /** Bibliothèque : cours publics, filtrés par titre ou résumé. */
  app.get("/library", async (req): Promise<CourseSummaryDTO[]> => {
    const { q } = z.object({ q: z.string().max(100).optional() }).parse(req.query);
    const search = q?.trim();
    return courseSummaries(req.userId, {
      visibility: "PUBLIC",
      ...(search ? { OR: [{ title: { contains: search, mode: "insensitive" } }, { summary: { contains: search, mode: "insensitive" } }] } : {}),
    });
  });

  /** Mes cours : ceux que je suis et ceux dont je suis l'auteur. */
  app.get("/me/courses", async (req) =>
    courseSummaries(req.userId, { OR: [{ authorId: req.userId }, { enrollments: { some: { userId: req.userId } } }] }),
  );

  app.get("/courses/:slug", async (req) => courseDetail(req.userId, (req.params as { slug: string }).slug));

  /** Import depuis l'interface (fichier YAML ou JSON). */
  app.post("/courses/import", async (req) => {
    const { contenu } = z.object({ contenu: z.string().min(1).max(1_000_000) }).parse(req.body);
    return importCourse(req.userId, contenu);
  });

  /** S'inscrire à un cours (public, ou le sien) en choisissant son lundi de départ. */
  app.post("/courses/:slug/enroll", async (req) => {
    const { slug } = req.params as { slug: string };
    const { dateDebut } = z.object({ dateDebut: mondaySchema.optional() }).parse(req.body ?? {});
    const course = await prisma.course.findUnique({ where: { slug } });
    if (!course || course.archived || (course.visibility !== "PUBLIC" && course.authorId !== req.userId)) throw notFound("Cours");
    const start = dateDebut ?? (course.suggestedStart && course.suggestedStart >= env.today() ? course.suggestedStart : nextMonday(env.today()));
    const enrollment = await prisma.enrollment.upsert({
      where: { userId_courseId: { userId: req.userId, courseId: course.id } },
      create: { userId: req.userId, courseId: course.id, startDate: start },
      update: { status: "ACTIVE", startDate: start },
    });
    return { id: enrollment.id, dateDebut: enrollment.startDate };
  });

  /** Rendre public ou privé : réservé à l'auteur. Les inscrits existants gardent l'accès. */
  app.patch("/courses/:slug", async (req) => {
    const { slug } = req.params as { slug: string };
    const { visibilite } = z.object({ visibilite: z.enum(["PRIVATE", "PUBLIC"]) }).parse(req.body);
    const course = await assertAuthor(req.userId, slug);
    await prisma.course.update({ where: { id: course.id }, data: { visibility: visibilite } });
    return { ok: true, visibilite };
  });

  /** Supprimer un cours : impossible tant que d'autres le suivent (il est alors archivé). */
  app.delete("/courses/:slug", async (req) => {
    const { slug } = req.params as { slug: string };
    const course = await assertAuthor(req.userId, slug);
    const others = await prisma.enrollment.count({ where: { courseId: course.id, userId: { not: req.userId } } });
    if (others > 0) {
      await prisma.course.update({ where: { id: course.id }, data: { archived: true, visibility: "PRIVATE" } });
      return { ok: true, archive: true };
    }
    await prisma.course.delete({ where: { id: course.id } });
    return { ok: true, archive: false };
  });

  /** Modération minimale : un administrateur peut retirer un cours de la bibliothèque. */
  app.post("/admin/courses/:slug/unpublish", async (req) => {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.userId } });
    if (user.role !== "ADMIN") throw forbidden();
    const { slug } = req.params as { slug: string };
    const course = await prisma.course.findUnique({ where: { slug } });
    if (!course) throw notFound("Cours");
    await prisma.course.update({ where: { id: course.id }, data: { visibility: "PRIVATE" } });
    return { ok: true };
  });

  app.patch("/enrollments/:id", async (req) => {
    const { id } = req.params as { id: string };
    const body = z.object({ dateDebut: mondaySchema.optional(), statut: z.enum(["ACTIVE", "DONE", "DROPPED"]).optional() }).parse(req.body);
    const enrollment = await prisma.enrollment.findUnique({ where: { id } });
    if (!enrollment || enrollment.userId !== req.userId) throw notFound("Inscription");
    if (!body.dateDebut && !body.statut) throw badRequest("Rien à modifier.");
    await prisma.enrollment.update({ where: { id }, data: { startDate: body.dateDebut, status: body.statut } });
    return { ok: true };
  });
}
