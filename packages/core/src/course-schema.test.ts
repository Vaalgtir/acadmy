import { describe, expect, it } from "vitest";
import { activityKey, courseSchema, formatIssues } from "./course-schema";

const base = {
  slug: "mini-cours",
  titre: "Mini cours",
  resume: "Un cours de test",
  nbSemaines: 4,
  pauses: [{ de: 3, a: 3, titre: "Pause" }],
  modules: [
    {
      code: "M1",
      titre: "Module 1",
      semaines: { de: 1, a: 2 },
      activites: [{ semaine: 1, type: "COURS", titre: "Chapitre 1" }],
      rendus: [{ cle: "fiche-m1", titre: "Fiche", consignes: "Écrire une page", semaine: 2 }],
    },
    { code: "M2", titre: "Module 2", semaines: { de: 4, a: 4 } },
  ],
};

describe("format de cours", () => {
  it("accepte un cours valide et applique les valeurs par défaut", () => {
    const c = courseSchema.parse(base);
    expect(c.modules[0].rendus[0]).toMatchObject({ jour: 7, bareme: 20, type: "FICHE", criteres: [] });
    expect(c.evenements).toEqual([]);
  });

  it("refuse un module qui chevauche une pause", () => {
    const r = courseSchema.safeParse({ ...base, modules: [{ ...base.modules[0], semaines: { de: 1, a: 3 } }] });
    expect(r.success).toBe(false);
    if (!r.success) expect(formatIssues(r.error).join("\n")).toContain("la semaine 3 est une pause");
  });

  it("refuse une activité hors de son module et une date de départ qui n'est pas un lundi", () => {
    const r = courseSchema.safeParse({
      ...base,
      dateDebutConseillee: "2026-12-08",
      modules: [{ ...base.modules[0], activites: [{ semaine: 4, type: "COURS", titre: "Hors module" }] }],
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      const messages = formatIssues(r.error).join("\n");
      expect(messages).toContain("doit être un lundi");
      expect(messages).toContain("hors du module M1");
    }
  });

  it("refuse les clés de rendu en double et les modules inconnus", () => {
    const r = courseSchema.safeParse({
      ...base,
      modules: [base.modules[0], { ...base.modules[1], rendus: [{ cle: "fiche-m1", titre: "x", consignes: "y", semaine: 4 }] }],
      evenements: [{ cle: "conf", titre: "Conf", debut: "2026-12-10T18:00", modules: ["M9"] }],
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      const messages = formatIssues(r.error).join("\n");
      expect(messages).toContain("en double");
      expect(messages).toContain("module « M9 » inconnu");
    }
  });

  it("dérive une clé d'activité stable", () => {
    expect(activityKey({ semaine: 3, type: "LECTURE", titre: "Tirole, parties I et II" })).toBe("s3-lecture-tirole-parties-i-et-ii");
    expect(activityKey({ cle: "ma-cle", semaine: 3, type: "LECTURE", titre: "x" })).toBe("ma-cle");
  });
});
