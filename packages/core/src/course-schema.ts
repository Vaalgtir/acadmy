import { z } from "zod";
import { isMonday } from "./calendar";

/**
 * Format d'import d'un cours (YAML ou JSON). C'est le contrat entre Acadmy et l'IA de l'utilisateur :
 * il est documenté dans docs/format-cours.md et servi en JSON Schema par /api/ai/course-format.
 * Les semaines sont relatives (1..nbSemaines) : chaque apprenant choisit son lundi de départ.
 */

export const ACTIVITY_TYPES = ["COURS", "LECTURE", "PRATIQUE", "SYNTHESE"] as const;
export const ASSIGNMENT_TYPES = ["FICHE", "NOTEBOOK", "POINT_ETAPE", "ESSAI", "NOTES_CONFERENCE", "AUTRE"] as const;
export const DIFFICULTES = ["FACILE", "MOYEN", "DIFFICILE"] as const;

const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "minuscules, chiffres et tirets uniquement (ex. « fiche-m1 »)")
  .max(80);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date au format AAAA-MM-JJ");
const isoDateTime = z.string().regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/, "date AAAA-MM-JJ ou date et heure AAAA-MM-JJTHH:MM (heure de Paris)");
const semaine = z.number().int().min(1);
const texte = (max: number) => z.string().trim().min(1).max(max);
const lien = z.url({ protocol: /^https?$/ }).max(500);

export const activitySchema = z.object({
  cle: slug.optional().describe("Identifiant stable ; par défaut dérivé de la semaine et du titre"),
  semaine,
  type: z.enum(ACTIVITY_TYPES),
  titre: texte(200),
  detail: z.string().max(4000).optional().describe("Markdown"),
  lien: lien.optional(),
  duree: z.number().int().min(5).max(1200).optional().describe("Durée estimée en minutes"),
});

export const assignmentSchema = z.object({
  cle: slug,
  titre: texte(200),
  type: z.enum(ASSIGNMENT_TYPES).default("FICHE"),
  consignes: texte(8000).describe("Markdown"),
  criteres: z.array(texte(400)).max(20).default([]).describe("Ce sur quoi l'enseignant IA juge le rendu"),
  semaine: semaine.describe("Semaine de l'échéance"),
  jour: z.number().int().min(1).max(7).default(7).describe("1 = lundi … 7 = dimanche"),
  bareme: z.number().int().min(1).max(100).default(20),
});

export const moduleSchema = z.object({
  code: z.string().regex(/^[A-Za-z0-9_-]{1,12}$/, "code court, ex. « M1 »"),
  titre: texte(160),
  groupe: z.string().max(80).optional().describe("Regroupement affiché, ex. « T1 — Fondations »"),
  semaines: z.object({ de: semaine, a: semaine }),
  objectifs: z.array(texte(400)).max(20).default([]),
  activites: z.array(activitySchema).max(200).default([]),
  rendus: z.array(assignmentSchema).max(20).default([]),
});

export const eventSchema = z.object({
  cle: slug,
  titre: texte(200),
  debut: isoDateTime,
  fin: isoDateTime.optional(),
  lieu: z.string().max(200).optional(),
  lien: lien.optional(),
  dateIncertaine: z.boolean().default(false),
  pourquoi: z.string().max(600).optional(),
  modules: z.array(z.string()).default([]),
});

export const courseSchema = z
  .object({
    slug,
    titre: texte(120),
    resume: texte(400),
    description: z.string().max(20000).optional().describe("Markdown"),
    dateDebutConseillee: isoDate.optional().describe("Un lundi"),
    heuresParSemaine: z.number().positive().max(60).optional(),
    nbSemaines: z.number().int().min(1).max(260),
    sourceUrl: lien.optional(),
    pauses: z.array(z.object({ de: semaine, a: semaine, titre: texte(120) })).default([]),
    semainesAllegees: z.array(semaine).default([]),
    modules: z.array(moduleSchema).min(1).max(60),
    evenements: z.array(eventSchema).max(200).default([]),
    jalons: z.array(z.object({ semaine, jour: z.number().int().min(1).max(7).default(1), titre: texte(200) })).max(100).default([]),
    livres: z
      .array(
        z.object({
          module: z.string().optional(),
          auteur: texte(200),
          titre: texte(200),
          annee: z.number().int().min(1000).max(2100).optional(),
          difficulte: z.enum(DIFFICULTES).optional(),
          apport: z.string().max(400).optional(),
        }),
      )
      .max(100)
      .default([]),
  })
  .superRefine((c, ctx) => {
    const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: "custom", path, message });
    const inRange = (n: number) => n >= 1 && n <= c.nbSemaines;

    if (c.dateDebutConseillee && !isMonday(c.dateDebutConseillee)) issue(["dateDebutConseillee"], "doit être un lundi");

    c.pauses.forEach((p, i) => {
      if (p.de > p.a || !inRange(p.de) || !inRange(p.a)) issue(["pauses", i], `semaines hors du cours (1 à ${c.nbSemaines})`);
    });
    c.semainesAllegees.forEach((n, i) => !inRange(n) && issue(["semainesAllegees", i], "semaine hors du cours"));

    const codes = new Set<string>();
    const assignmentKeys = new Set<string>();
    const occupied = new Map<number, string>();
    c.modules.forEach((m, i) => {
      if (codes.has(m.code)) issue(["modules", i, "code"], `code « ${m.code} » en double`);
      codes.add(m.code);
      const { de, a } = m.semaines;
      if (de > a || !inRange(de) || !inRange(a)) issue(["modules", i, "semaines"], `semaines hors du cours (1 à ${c.nbSemaines})`);
      for (let n = de; n <= a; n++) {
        if (occupied.has(n)) issue(["modules", i, "semaines"], `la semaine ${n} appartient déjà à ${occupied.get(n)}`);
        occupied.set(n, m.code);
        if (c.pauses.some((p) => n >= p.de && n <= p.a)) issue(["modules", i, "semaines"], `la semaine ${n} est une pause`);
      }
      m.activites.forEach((act, j) => {
        if (act.semaine < de || act.semaine > a) issue(["modules", i, "activites", j, "semaine"], `hors du module ${m.code} (semaines ${de} à ${a})`);
      });
      m.rendus.forEach((r, j) => {
        if (assignmentKeys.has(r.cle)) issue(["modules", i, "rendus", j, "cle"], `clé « ${r.cle} » en double`);
        assignmentKeys.add(r.cle);
        if (!inRange(r.semaine)) issue(["modules", i, "rendus", j, "semaine"], "semaine hors du cours");
      });
    });

    const eventKeys = new Set<string>();
    c.evenements.forEach((e, i) => {
      if (eventKeys.has(e.cle)) issue(["evenements", i, "cle"], `clé « ${e.cle} » en double`);
      eventKeys.add(e.cle);
      e.modules.forEach((code, j) => !codes.has(code) && issue(["evenements", i, "modules", j], `module « ${code} » inconnu`));
    });
    c.jalons.forEach((j, i) => !inRange(j.semaine) && issue(["jalons", i, "semaine"], "semaine hors du cours"));
    c.livres.forEach((l, i) => l.module && !codes.has(l.module) && issue(["livres", i, "module"], `module « ${l.module} » inconnu`));
  });

export type CourseInput = z.input<typeof courseSchema>;
export type CourseFile = z.output<typeof courseSchema>;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];
export type AssignmentType = (typeof ASSIGNMENT_TYPES)[number];

/** Clé stable d'une activité : celle fournie, sinon « s3-lecture-tirole-parties-i-et-ii ». */
export function activityKey(a: { cle?: string; semaine: number; type: string; titre: string }) {
  if (a.cle) return a.cle;
  const base = a.titre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return `s${a.semaine}-${a.type.toLowerCase()}-${base}`;
}

/** Messages d'erreur lisibles par un humain ou une IA : « modules.0.semaines : la semaine 3 est une pause ». */
export function formatIssues(error: z.ZodError) {
  return error.issues.map((i) => `${i.path.join(".") || "(racine)"} : ${i.message}`);
}

export const courseJsonSchema = () => z.toJSONSchema(courseSchema, { io: "input", unrepresentable: "any" });
