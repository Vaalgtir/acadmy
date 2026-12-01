import { addDays, type CalendarItemDTO } from "@acadmy/core";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db";
import { env } from "../env";
import { badRequest, notFound } from "../errors";
import { calendarItems, loadEnrollment, weekDTO } from "../services/views";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

async function ownEnrollment(userId: string, id: string) {
  const enrollment = await prisma.enrollment.findUnique({ where: { id } });
  if (!enrollment || enrollment.userId !== userId) throw notFound("Inscription");
  return enrollment;
}

export async function trackingRoutes(app: FastifyInstance) {
  app.get("/enrollments/:id/weeks/:n", async (req) => {
    const { id, n } = z.object({ id: z.string(), n: z.coerce.number().int().min(1) }).parse(req.params);
    const ctx = await loadEnrollment(id, req.userId);
    if (n > ctx.course.weekCount) throw notFound("Semaine");
    return weekDTO(ctx, n);
  });

  app.put("/enrollments/:id/activities/:activityId", async (req) => {
    const { id, activityId } = req.params as { id: string; activityId: string };
    const { fait } = z.object({ fait: z.boolean() }).parse(req.body);
    const enrollment = await ownEnrollment(req.userId, id);
    const activity = await prisma.activity.findUnique({ where: { id: activityId }, include: { module: true } });
    if (!activity || activity.module.courseId !== enrollment.courseId) throw notFound("Activité");
    const key = { enrollmentId_activityId: { enrollmentId: id, activityId } };
    if (fait) await prisma.activityProgress.upsert({ where: key, create: { enrollmentId: id, activityId }, update: {} });
    else await prisma.activityProgress.deleteMany({ where: { enrollmentId: id, activityId } });
    return { ok: true, fait };
  });

  app.put("/enrollments/:id/events/:eventId", async (req) => {
    const { id, eventId } = req.params as { id: string; eventId: string };
    const { presence, notes } = z.object({ presence: z.enum(["PREVU", "INSCRIT", "ASSISTE", "REPLAY"]), notes: z.string().max(10_000).optional() }).parse(req.body);
    const enrollment = await ownEnrollment(req.userId, id);
    const event = await prisma.event.findUnique({ where: { id: eventId } });
    if (!event || event.courseId !== enrollment.courseId) throw notFound("Événement");
    await prisma.eventAttendance.upsert({
      where: { enrollmentId_eventId: { enrollmentId: id, eventId } },
      create: { enrollmentId: id, eventId, status: presence, notes },
      update: { status: presence, notes },
    });
    return { ok: true, presence };
  });

  /** Calendrier de tous les cours suivis, entre deux dates (par défaut : une semaine en arrière, trois mois en avant). */
  app.get("/calendar", async (req): Promise<CalendarItemDTO[]> => {
    const today = env.today();
    const q = z.object({ from: isoDate.optional(), to: isoDate.optional() }).parse(req.query);
    const from = q.from ?? addDays(today, -7);
    const to = q.to ?? addDays(today, 90);
    if (from > to) throw badRequest("La date de début doit précéder la date de fin.");
    const enrollments = await prisma.enrollment.findMany({ where: { userId: req.userId, status: "ACTIVE" }, select: { id: true } });
    const items: CalendarItemDTO[] = [];
    for (const e of enrollments) items.push(...calendarItems(await loadEnrollment(e.id, req.userId), from, to));
    return items.sort((x, y) => x.date.localeCompare(y.date));
  });
}
