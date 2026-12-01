import {
  currentWeek,
  daysBetween,
  describeWeek,
  formatLong,
  relativeDate,
  weekRange,
  type ActivityDTO,
  type AssignmentRefDTO,
  type BookDTO,
  type CalendarItemDTO,
  type CourseDetailDTO,
  type CourseSummaryDTO,
  type DashboardCourseDTO,
  type EventDTO,
  type SegmentDTO,
  type WeekDTO,
  type WeekStructure,
} from "@acadmy/core";
import { prisma } from "../db";
import type { Prisma } from "../generated/prisma/client";
import { env } from "../env";
import { notFound } from "../errors";

const enrollmentInclude = {
  course: {
    include: {
      author: { select: { name: true } },
      modules: {
        orderBy: { position: "asc" },
        include: { activities: { orderBy: [{ week: "asc" }, { position: "asc" }] }, assignments: { orderBy: [{ dueWeek: "asc" }, { dueDay: "asc" }] } },
      },
      events: { orderBy: { start: "asc" } },
      milestones: { orderBy: { position: "asc" } },
    },
  },
  activities: true,
  attendances: true,
  submissions: { include: { versions: { orderBy: { number: "desc" }, take: 1, include: { review: true } } } },
} satisfies Prisma.EnrollmentInclude;

type Loaded = Prisma.EnrollmentGetPayload<{ include: typeof enrollmentInclude }>;

/** Tout ce qu'il faut pour afficher le suivi d'un apprenant dans un cours, chargé en une requête. */
export async function loadEnrollment(enrollmentId: string, userId: string) {
  const enrollment = await prisma.enrollment.findUnique({ where: { id: enrollmentId }, include: enrollmentInclude });
  if (!enrollment || enrollment.userId !== userId) throw notFound("Inscription");
  return buildContext(enrollment);
}

export type Ctx = ReturnType<typeof buildContext>;

function buildContext(enrollment: Loaded) {
  const course = enrollment.course;
  const modules = course.modules.filter((m) => !m.archived);
  const structure: WeekStructure = {
    nbSemaines: course.weekCount,
    pauses: course.pauses as WeekStructure["pauses"],
    semainesAllegees: course.lightWeeks as number[],
    modules: modules.map((m) => ({ code: m.code, semaines: { de: m.weekFrom, a: m.weekTo } })),
  };
  return {
    enrollment,
    course,
    modules,
    structure,
    start: enrollment.startDate,
    today: env.today(),
    done: new Set(enrollment.activities.map((a) => a.activityId)),
    attendance: new Map(enrollment.attendances.map((a) => [a.eventId, a.status])),
    submissions: new Map(enrollment.submissions.map((s) => [s.assignmentId, s])),
  };
}

export function assignmentRef(ctx: Ctx, a: Loaded["course"]["modules"][number]["assignments"][number], mod: { code: string; title: string }): AssignmentRefDTO {
  const echeance = relativeDate(ctx.start, a.dueWeek, a.dueDay);
  const sub = ctx.submissions.get(a.id);
  const review = sub?.versions[0]?.review ?? null;
  return {
    id: a.id,
    cle: a.key,
    titre: a.title,
    type: a.type,
    echeance,
    joursRestants: daysBetween(ctx.today, echeance),
    module: { code: mod.code, titre: mod.title },
    statut: sub ? sub.status : null,
    note: review?.score ?? null,
    bareme: a.maxScore,
  };
}

function eventDTO(ctx: Ctx, e: Loaded["course"]["events"][number]): EventDTO {
  return {
    id: e.id,
    titre: e.title,
    debut: e.start,
    fin: e.end,
    lieu: e.place,
    lien: e.link,
    dateIncertaine: e.uncertain,
    pourquoi: e.why,
    modules: e.moduleCodes as string[],
    presence: ctx.attendance.get(e.id) ?? "PREVU",
  };
}

const activityDTO = (ctx: Ctx, a: Loaded["course"]["modules"][number]["activities"][number]): ActivityDTO => ({
  id: a.id,
  type: a.type,
  titre: a.title,
  detail: a.detail,
  lien: a.link,
  duree: a.minutes,
  fait: ctx.done.has(a.id),
});

export function weekDTO(ctx: Ctx, n: number): WeekDTO {
  const { debut, fin } = weekRange(ctx.start, n);
  const kind = describeWeek(ctx.structure, n);
  const mod = ctx.modules.find((m) => m.code === kind.module) ?? null;
  const rendus = ctx.modules.flatMap((m) => m.assignments.filter((a) => !a.archived && a.dueWeek === n).map((a) => assignmentRef(ctx, a, m)));
  return {
    numero: n,
    nbSemaines: ctx.course.weekCount,
    debut,
    fin,
    type: kind.type,
    pause: kind.pause,
    module: mod ? { code: mod.code, titre: mod.title, objectifs: mod.objectives as string[], groupe: mod.group } : null,
    activites: ctx.modules.flatMap((m) => m.activities.filter((a) => a.week === n).map((a) => activityDTO(ctx, a))),
    rendus,
    evenements: ctx.course.events.filter((e) => e.start.slice(0, 10) >= debut && e.start.slice(0, 10) <= fin).map((e) => eventDTO(ctx, e)),
    jalons: ctx.course.milestones.filter((j) => j.week === n).map((j) => ({ titre: j.title, date: relativeDate(ctx.start, j.week, j.day) })),
  };
}

/** La frise de l'année : modules et pauses dans l'ordre, à l'échelle de leurs semaines. */
export function frise(ctx: Ctx, current: number | null): SegmentDTO[] {
  const blocks = [
    ...ctx.modules.map((m) => ({ label: m.code, titre: `${m.code} · ${m.title}`, de: m.weekFrom, a: m.weekTo, pause: false })),
    ...ctx.structure.pauses.map((p) => ({ label: "", titre: p.titre, de: p.de, a: p.a, pause: true })),
  ].sort((x, y) => x.de - y.de);
  return blocks.map((b) => ({
    label: b.label,
    titre: b.titre,
    semaines: b.a - b.de + 1,
    pause: b.pause,
    etat: current === null ? (ctx.today < ctx.start ? "avenir" : "passe") : current > b.a ? "passe" : current >= b.de ? "encours" : "avenir",
  }));
}

/** Échéances, événements, jalons, débuts de module et pauses entre `from` et `to` (inclus). */
export function calendarItems(ctx: Ctx, from: string, to: string): CalendarItemDTO[] {
  const cours = { slug: ctx.course.slug, titre: ctx.course.title };
  const items: CalendarItemDTO[] = [];
  const push = (item: Omit<CalendarItemDTO, "cours">) => {
    if (item.date >= from && item.date <= to) items.push({ ...item, cours });
  };
  for (const m of ctx.modules) {
    push({ date: weekRange(ctx.start, m.weekFrom).debut, heure: null, type: "module", titre: `Début de ${m.code} : ${m.title}`, detail: m.group, incertaine: false, refId: null, statut: null });
    for (const a of m.assignments.filter((x) => !x.archived)) {
      const ref = assignmentRef(ctx, a, m);
      push({ date: ref.echeance, heure: null, type: "rendu", titre: a.title, detail: `${m.code} · ${m.title}`, incertaine: false, refId: a.id, statut: ref.statut });
    }
  }
  for (const p of ctx.structure.pauses) {
    const { debut } = weekRange(ctx.start, p.de);
    push({ date: debut, heure: null, type: "pause", titre: p.titre, detail: `Jusqu'au ${formatLong(weekRange(ctx.start, p.a).fin)}`, incertaine: false, refId: null, statut: null });
  }
  for (const e of ctx.course.events) {
    push({ date: e.start.slice(0, 10), heure: e.start.length > 10 ? e.start.slice(11, 16) : null, type: "evenement", titre: e.title, detail: e.place, incertaine: e.uncertain, refId: e.id, statut: null });
  }
  for (const j of ctx.course.milestones) {
    push({ date: relativeDate(ctx.start, j.week, j.day), heure: null, type: "jalon", titre: j.title, detail: null, incertaine: false, refId: null, statut: null });
  }
  const order = { pause: 0, module: 1, jalon: 2, evenement: 3, rendu: 4 };
  return items.sort((x, y) => x.date.localeCompare(y.date) || order[x.type] - order[y.type]);
}

const books = (ctx: Ctx) => (ctx.course.books as unknown as BookDTO[]).map((b) => ({ ...b, annee: b.annee ?? null, difficulte: b.difficulte ?? null, apport: b.apport ?? null, module: b.module ?? null }));

export function dashboardCourse(ctx: Ctx): DashboardCourseDTO {
  const progression = currentWeek(ctx.start, ctx.today, ctx.course.weekCount);
  const semaine = progression.etat === "encours" ? weekDTO(ctx, progression.semaine) : null;
  const allAssignments = ctx.modules.flatMap((m) => m.assignments.filter((a) => !a.archived).map((a) => assignmentRef(ctx, a, m)));
  const prochainRendu = allAssignments.find((a) => a.joursRestants >= 0 && a.statut !== "VALIDE" && a.statut !== "RENDU") ?? null;
  const totalActivities = ctx.modules.reduce((s, m) => s + m.activities.length, 0);
  const moduleCode = semaine?.module?.code ?? (progression.etat === "avant" ? ctx.modules[0]?.code : null);
  const livreDuMois = books(ctx).find((b) => b.module === moduleCode) ?? null;
  const horizonFrom = ctx.today < ctx.start ? ctx.start : ctx.today;
  return {
    enrollmentId: ctx.enrollment.id,
    slug: ctx.course.slug,
    titre: ctx.course.title,
    dateDebut: ctx.start,
    nbSemaines: ctx.course.weekCount,
    progression,
    semaine,
    prochainRendu,
    aVenir: calendarItems(ctx, horizonFrom, relativeDate(horizonFrom, 3, 7)).filter((i) => i.type !== "module").slice(0, 5),
    frise: frise(ctx, progression.semaine),
    pourcentage: totalActivities ? Math.round((ctx.done.size / totalActivities) * 100) : 0,
    rendusValides: allAssignments.filter((a) => a.statut === "VALIDE").length,
    rendusTotal: allAssignments.length,
    livreDuMois,
    message: gribouilleMessage(ctx, progression, semaine, prochainRendu, livreDuMois),
  };
}

/** Le mot de Gribouille : une phrase contextuelle, sans IA, calculée à partir du suivi. */
function gribouilleMessage(
  ctx: Ctx,
  progression: DashboardCourseDTO["progression"],
  semaine: WeekDTO | null,
  rendu: AssignmentRefDTO | null,
  livre: BookDTO | null,
): string {
  if (progression.etat === "avant") {
    const j = progression.joursAvantDebut;
    const quand = j === 1 ? "demain" : `${formatLong(ctx.start)}, dans ${j} jours`;
    return `Le cours commence ${quand}.${livre ? ` D'ici là, procure-toi « ${livre.titre} » de ${livre.auteur}.` : ""}`;
  }
  if (progression.etat === "termine") return "Le programme est terminé. Bravo d'être allé au bout : prends le temps de relire tes fiches.";
  if (semaine?.type === "PAUSE") return `C'est la pause : ${semaine.pause?.toLowerCase()}. Repose-toi, ou rattrape ce qui traîne.`;

  const lastReview = [...ctx.submissions.values()].map((s) => s.versions[0]?.review).filter((r) => r && daysBetween(r.createdAt.toISOString().slice(0, 10), ctx.today) <= 3)[0];
  if (lastReview) {
    return lastReview.verdict === "VALIDE"
      ? "Ta dernière correction est arrivée : c'est validé. Jette un œil à mes remarques, elles préparent la suite."
      : "J'ai corrigé ton dernier rendu : il y a des points à reprendre. Rien de grave, regarde mes remarques.";
  }
  if (rendu && rendu.joursRestants <= 3) {
    const quand = rendu.joursRestants === 0 ? "aujourd'hui" : rendu.joursRestants === 1 ? "demain" : `dans ${rendu.joursRestants} jours`;
    return `« ${rendu.titre} » est à rendre ${quand}. Tu peux le rendre même imparfait : je t'aiderai à l'améliorer.`;
  }
  const todo = semaine?.activites.filter((a) => !a.fait) ?? [];
  const event = semaine?.evenements.find((e) => e.debut.slice(0, 10) >= ctx.today);
  const parts: string[] = [];
  if (todo.length === 0 && semaine?.activites.length) parts.push("Tout est fait cette semaine, beau travail.");
  else if (todo.length) parts.push(`Cette semaine : ${todo.slice(0, 2).map((a) => a.titre).join(", puis ")}.`);
  if (event) parts.push(`${capitalize(formatLong(event.debut.slice(0, 10)))}${event.debut.length > 10 ? ` à ${event.debut.slice(11, 13)} h` : ""}, à ne pas manquer : ${event.titre}.`);
  if (semaine?.type === "ALLEGEE") parts.push("Semaine allégée : finis la lecture et ta fiche.");
  return parts.join(" ") || "Bonne semaine !";
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Résumé d'un cours pour la bibliothèque ou « Mes cours ». */
export async function courseSummaries(userId: string, where: object): Promise<CourseSummaryDTO[]> {
  const courses = await prisma.course.findMany({
    where: { archived: false, ...where },
    orderBy: { updatedAt: "desc" },
    include: {
      author: { select: { name: true } },
      modules: { where: { archived: false }, select: { _count: { select: { assignments: { where: { archived: false } } } } } },
      enrollments: { where: { userId }, select: { id: true, startDate: true } },
      _count: { select: { enrollments: true } },
    },
  });
  return courses.map((c) => ({
    slug: c.slug,
    titre: c.title,
    resume: c.summary,
    nbSemaines: c.weekCount,
    nbModules: c.modules.length,
    nbRendus: c.modules.reduce((s, m) => s + m._count.assignments, 0),
    heuresParSemaine: c.hoursPerWeek,
    dateDebutConseillee: c.suggestedStart,
    auteur: c.author.name,
    estAuteur: c.authorId === userId,
    visibilite: c.visibility,
    inscrits: c._count.enrollments,
    version: c.version,
    inscription: c.enrollments[0] ? { id: c.enrollments[0].id, dateDebut: c.enrollments[0].startDate } : null,
  }));
}

/** Programme complet d'un cours, avec les dates de l'apprenant s'il y est inscrit. */
export async function courseDetail(userId: string, slug: string): Promise<CourseDetailDTO> {
  const course = await prisma.course.findUnique({ where: { slug }, include: { enrollments: { where: { userId }, select: { id: true } } } });
  if (!course || (course.visibility !== "PUBLIC" && course.authorId !== userId && course.enrollments.length === 0)) throw notFound("Cours");
  const [summary] = await courseSummaries(userId, { id: course.id });
  if (!summary) throw notFound("Cours");

  const ctx = summary.inscription ? await loadEnrollment(summary.inscription.id, userId) : null;
  const full = ctx?.course ?? (await prisma.course.findUniqueOrThrow({
    where: { id: course.id },
    include: {
      author: { select: { name: true } },
      modules: { orderBy: { position: "asc" }, include: { activities: true, assignments: { orderBy: [{ dueWeek: "asc" }] } } },
      events: { orderBy: { start: "asc" } },
      milestones: true,
    },
  }));
  const fakeCtx = ctx ?? { ...previewContext(full), start: summary.dateDebutConseillee ?? env.today() };
  return {
    ...summary,
    description: course.description,
    sourceUrl: course.sourceUrl,
    modules: full.modules
      .filter((m) => !m.archived)
      .map((m) => ({
        code: m.code,
        titre: m.title,
        groupe: m.group,
        de: m.weekFrom,
        a: m.weekTo,
        objectifs: m.objectives as string[],
        rendus: m.assignments.filter((a) => !a.archived).map((a) => assignmentRef(fakeCtx as Ctx, a as never, m)),
        dates: ctx ? { debut: weekRange(ctx.start, m.weekFrom).debut, fin: weekRange(ctx.start, m.weekTo).fin } : null,
      })),
    pauses: course.pauses as CourseDetailDTO["pauses"],
    livres: (course.books as unknown as BookDTO[]).map((b) => ({ ...b, annee: b.annee ?? null, difficulte: b.difficulte ?? null, apport: b.apport ?? null, module: b.module ?? null })),
    evenements: full.events.map((e) => eventDTO(fakeCtx as Ctx, e)),
  };
}

/** Contexte minimal pour présenter un cours à quelqu'un qui n'y est pas inscrit. */
function previewContext(course: { weekCount: number }) {
  return { today: env.today(), submissions: new Map(), attendance: new Map(), course } as unknown as Ctx;
}
