import { describe, expect, it } from "vitest";
import {
  addDays,
  currentWeek,
  describeWeek,
  formatRange,
  formatShort,
  isMonday,
  nextMonday,
  relativeDate,
  todayInParis,
  weekRange,
} from "./calendar";

const START = "2026-12-07"; // lundi

describe("semaines relatives", () => {
  it("donne les bornes d'une semaine", () => {
    expect(weekRange(START, 1)).toEqual({ debut: "2026-12-07", fin: "2026-12-13" });
    expect(weekRange(START, 49)).toEqual({ debut: "2027-11-08", fin: "2027-11-14" });
  });

  it("place une échéance (semaine, jour)", () => {
    expect(relativeDate(START, 2, 7)).toBe("2026-12-20");
    expect(relativeDate(START, 1, 4)).toBe("2026-12-10");
  });

  it("situe aujourd'hui avant, pendant et après le cours", () => {
    expect(currentWeek(START, "2026-12-01", 51)).toEqual({ etat: "avant", joursAvantDebut: 6, semaine: null });
    expect(currentWeek(START, "2026-12-07", 51)).toEqual({ etat: "encours", semaine: 1 });
    expect(currentWeek(START, "2026-12-13", 51)).toEqual({ etat: "encours", semaine: 1 });
    expect(currentWeek(START, "2026-12-14", 51)).toEqual({ etat: "encours", semaine: 2 });
    expect(currentWeek(START, "2027-11-28", 51)).toEqual({ etat: "encours", semaine: 51 });
    expect(currentWeek(START, "2027-11-29", 51)).toEqual({ etat: "termine", semaine: null });
  });

  it("fonctionne pour un démarrage à une autre date", () => {
    expect(currentWeek("2027-03-01", "2027-03-10", 51)).toEqual({ etat: "encours", semaine: 2 });
  });

  it("décrit pauses, semaines allégées et modules", () => {
    const s = {
      nbSemaines: 8,
      pauses: [{ de: 3, a: 4, titre: "Pause" }],
      semainesAllegees: [2, 8],
      modules: [
        { code: "M1", semaines: { de: 1, a: 2 } },
        { code: "M2", semaines: { de: 5, a: 8 } },
      ],
    };
    expect(describeWeek(s, 1)).toEqual({ type: "NORMALE", module: "M1", pause: null });
    expect(describeWeek(s, 2)).toEqual({ type: "ALLEGEE", module: "M1", pause: null });
    expect(describeWeek(s, 3)).toEqual({ type: "PAUSE", module: null, pause: "Pause" });
    expect(describeWeek(s, 6)).toEqual({ type: "NORMALE", module: "M2", pause: null });
  });
});

describe("dates", () => {
  it("trouve le prochain lundi", () => {
    expect(isMonday("2026-12-07")).toBe(true);
    expect(nextMonday("2026-12-01")).toBe("2026-12-07");
    expect(nextMonday("2026-12-07")).toBe("2026-12-07");
    expect(nextMonday("2026-12-13")).toBe("2026-12-14");
  });

  it("traverse les fins de mois et d'année", () => {
    expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
  });

  it("calcule la date de Paris", () => {
    expect(todayInParis(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
  });

  it("formate en français", () => {
    expect(formatShort("2026-12-01")).toBe("1er déc.");
    expect(formatRange("2026-12-07", "2026-12-13")).toBe("du 7 au 13 décembre");
    expect(formatRange("2026-12-28", "2027-01-03")).toBe("du 28 déc. au 3 janv.");
  });
});
