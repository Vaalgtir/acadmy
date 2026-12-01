import { activityKey, courseSchema, formatIssues, nextMonday, type CourseFile } from "@acadmy/core";
import { parse as parseYaml } from "yaml";
import { prisma, type Tx } from "../db";
import { env } from "../env";
import { badRequest, forbidden, HttpError } from "../errors";

/** Lit un cours fourni en YAML ou en JSON (texte) ou déjà en objet. */
export function parseCourseInput(input: unknown): unknown {
  if (typeof input !== "string") return input;
  try {
    return parseYaml(input, { maxAliasCount: 50 });
  } catch (e) {
    throw badRequest(`Fichier illisible : ${(e as Error).message}`);
  }
}

export function validateCourse(input: unknown): CourseFile {
  const parsed = courseSchema.safeParse(parseCourseInput(input));
  if (!parsed.success) throw badRequest("Le cours ne respecte pas le format attendu.", formatIssues(parsed.error));
  return parsed.data;
}

export interface ImportResult {
  slug: string;
  titre: string;
  cree: boolean;
  version: number;
  modules: number;
  activites: number;
  rendus: number;
  evenements: number;
  archives: string[];
  inscription: { id: string; dateDebut: string };
}

/**
 * Crée ou met à jour un cours. L'import est idempotent : les éléments sont rapprochés par leurs clés
 * (code de module, clé de rendu, clé d'activité, clé d'événement), si bien que la progression et les
 * rendus des apprenants survivent aux mises à jour. Un rendu déjà travaillé par quelqu'un n'est jamais
 * supprimé : il est archivé.
 */
export async function importCourse(authorId: string, input: unknown, expectedSlug?: string): Promise<ImportResult> {
  const course = validateCourse(input);
  if (expectedSlug && course.slug !== expectedSlug) {
    throw badRequest(`Le slug du fichier (« ${course.slug} ») ne correspond pas à l'adresse (« ${expectedSlug} »).`);
  }

  const existing = await prisma.course.findUnique({ where: { slug: course.slug } });
  if (existing && existing.authorId !== authorId) {
    throw new HttpError(409, `Le slug « ${course.slug} » est déjà pris par un autre cours : choisis-en un autre.`);
  }

  const archives: string[] = [];
  const result = await prisma.$transaction(
    async (tx) => {
      const data = {
        title: course.titre,
        summary: course.resume,
        description: course.description ?? null,
        weekCount: course.nbSemaines,
        hoursPerWeek: course.heuresParSemaine ?? null,
        suggestedStart: course.dateDebutConseillee ?? null,
        sourceUrl: course.sourceUrl ?? null,
        pauses: course.pauses,
        lightWeeks: course.semainesAllegees,
        books: course.livres,
        source: course as object,
        archived: false,
      };
      const saved = existing
        ? await tx.course.update({ where: { id: existing.id }, data: { ...data, version: { increment: 1 } } })
        : await tx.course.create({ data: { ...data, slug: course.slug, authorId } });

      const counts = { activites: 0, rendus: 0 };
      const keptModules: string[] = [];
      for (const [position, m] of course.modules.entries()) {
        const mod = await tx.module.upsert({
          where: { courseId_code: { courseId: saved.id, code: m.code } },
          create: { courseId: saved.id, code: m.code, title: m.titre, group: m.groupe ?? null, weekFrom: m.semaines.de, weekTo: m.semaines.a, objectives: m.objectifs, position },
          update: { title: m.titre, group: m.groupe ?? null, weekFrom: m.semaines.de, weekTo: m.semaines.a, objectives: m.objectifs, position, archived: false },
        });
        keptModules.push(mod.id);

        const activityKeys: string[] = [];
        for (const [i, a] of m.activites.entries()) {
          const key = activityKey(a);
          activityKeys.push(key);
          const fields = { week: a.semaine, type: a.type, title: a.titre, detail: a.detail ?? null, link: a.lien ?? null, minutes: a.duree ?? null, position: i };
          await tx.activity.upsert({ where: { moduleId_key: { moduleId: mod.id, key } }, create: { moduleId: mod.id, key, ...fields }, update: fields });
        }
        await tx.activity.deleteMany({ where: { moduleId: mod.id, key: { notIn: activityKeys } } });
        counts.activites += m.activites.length;

        const assignmentKeys: string[] = [];
        for (const r of m.rendus) {
          assignmentKeys.push(r.cle);
          const fields = { title: r.titre, type: r.type, instructions: r.consignes, criteria: r.criteres, dueWeek: r.semaine, dueDay: r.jour, maxScore: r.bareme, archived: false };
          await tx.assignment.upsert({ where: { moduleId_key: { moduleId: mod.id, key: r.cle } }, create: { moduleId: mod.id, key: r.cle, ...fields }, update: fields });
        }
        archives.push(...(await removeAssignments(tx, { moduleId: mod.id, key: { notIn: assignmentKeys } })));
        counts.rendus += m.rendus.length;
      }

      // Modules retirés du fichier : supprimés, sauf s'ils portent des rendus déjà travaillés.
      const gone = await tx.module.findMany({ where: { courseId: saved.id, id: { notIn: keptModules } } });
      for (const mod of gone) {
        const kept = await removeAssignments(tx, { moduleId: mod.id });
        archives.push(...kept);
        if (kept.length) await tx.module.update({ where: { id: mod.id }, data: { archived: true } });
        else await tx.module.delete({ where: { id: mod.id } });
      }

      const eventKeys = course.evenements.map((e) => e.cle);
      for (const e of course.evenements) {
        const fields = { title: e.titre, start: e.debut, end: e.fin ?? null, place: e.lieu ?? null, link: e.lien ?? null, uncertain: e.dateIncertaine, why: e.pourquoi ?? null, moduleCodes: e.modules };
        await tx.event.upsert({ where: { courseId_key: { courseId: saved.id, key: e.cle } }, create: { courseId: saved.id, key: e.cle, ...fields }, update: fields });
      }
      await tx.event.deleteMany({ where: { courseId: saved.id, key: { notIn: eventKeys } } });

      await tx.milestone.deleteMany({ where: { courseId: saved.id } });
      await tx.milestone.createMany({ data: course.jalons.map((j, position) => ({ courseId: saved.id, week: j.semaine, day: j.jour, title: j.titre, position })) });

      // L'auteur suit son propre cours : inscription automatique à la date conseillée (ou au prochain lundi).
      const today = env.today();
      const start = course.dateDebutConseillee && course.dateDebutConseillee >= addWeeksBack(today) ? course.dateDebutConseillee : nextMonday(today);
      const enrollment = await tx.enrollment.upsert({
        where: { userId_courseId: { userId: authorId, courseId: saved.id } },
        create: { userId: authorId, courseId: saved.id, startDate: start },
        update: {},
      });

      return { saved, counts, enrollment };
    },
    { timeout: 30_000 },
  );

  return {
    slug: result.saved.slug,
    titre: result.saved.title,
    cree: !existing,
    version: result.saved.version,
    modules: course.modules.length,
    activites: result.counts.activites,
    rendus: result.counts.rendus,
    evenements: course.evenements.length,
    archives,
    inscription: { id: result.enrollment.id, dateDebut: result.enrollment.startDate },
  };
}

/** Une date de démarrage conseillée récente (moins de 4 semaines) reste proposée telle quelle. */
const addWeeksBack = (today: string) => {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 28);
  return d.toISOString().slice(0, 10);
};

/** Supprime les rendus visés, sauf ceux qu'un apprenant a déjà travaillés (archivés). Renvoie les clés archivées. */
async function removeAssignments(tx: Tx, where: { moduleId: string; key?: { notIn: string[] } }) {
  const targets = await tx.assignment.findMany({ where, include: { _count: { select: { submissions: true } } } });
  const archived: string[] = [];
  for (const a of targets) {
    if (a._count.submissions > 0) {
      if (!a.archived) await tx.assignment.update({ where: { id: a.id }, data: { archived: true } });
      archived.push(a.key);
    } else {
      await tx.assignment.delete({ where: { id: a.id } });
    }
  }
  return archived;
}

export async function assertAuthor(userId: string, slug: string) {
  const course = await prisma.course.findUnique({ where: { slug } });
  if (!course) throw new HttpError(404, "Cours introuvable");
  if (course.authorId !== userId) throw forbidden("Seul l'auteur du cours peut faire cela.");
  return course;
}
