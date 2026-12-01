/**
 * Calendrier d'un cours. Les semaines d'un cours sont relatives (1..n) : elles prennent des dates
 * réelles à partir du lundi de démarrage choisi par l'apprenant. Toutes les dates sont des chaînes
 * ISO « AAAA-MM-JJ », manipulées en UTC pour éviter les surprises de fuseau.
 */

export type IsoDate = string;

const DAY_MS = 86_400_000;

const toUtc = (iso: IsoDate) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) throw new Error(`Date invalide : ${iso}`);
  return Date.parse(`${iso}T00:00:00Z`);
};
const fromUtc = (ms: number): IsoDate => new Date(ms).toISOString().slice(0, 10);

export const addDays = (iso: IsoDate, days: number): IsoDate => fromUtc(toUtc(iso) + days * DAY_MS);

/** Nombre de jours de `from` à `to` (positif si `to` est après). */
export const daysBetween = (from: IsoDate, to: IsoDate) => Math.round((toUtc(to) - toUtc(from)) / DAY_MS);

/** 1 = lundi … 7 = dimanche. */
export const isoWeekday = (iso: IsoDate) => {
  const d = new Date(toUtc(iso)).getUTCDay();
  return d === 0 ? 7 : d;
};

export const isMonday = (iso: IsoDate) => isoWeekday(iso) === 1;

/** Le lundi qui suit (ou `iso` s'il s'agit déjà d'un lundi). */
export const nextMonday = (iso: IsoDate) => addDays(iso, (8 - isoWeekday(iso)) % 7);

/** La date du jour à Paris (les cours sont pensés pour un public francophone). */
export function todayInParis(now: Date = new Date()): IsoDate {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Premier et dernier jour (lundi, dimanche) de la semaine `n` d'un cours démarré le lundi `start`. */
export function weekRange(start: IsoDate, n: number): { debut: IsoDate; fin: IsoDate } {
  const debut = addDays(start, (n - 1) * 7);
  return { debut, fin: addDays(debut, 6) };
}

/** Date d'une échéance exprimée en (semaine, jour) relatifs. */
export const relativeDate = (start: IsoDate, semaine: number, jour = 7): IsoDate => addDays(start, (semaine - 1) * 7 + (jour - 1));

export type Progression =
  | { etat: "avant"; joursAvantDebut: number; semaine: null }
  | { etat: "encours"; semaine: number }
  | { etat: "termine"; semaine: null };

/** Où en est l'apprenant aujourd'hui dans un cours de `nbSemaines` semaines démarré le `start`. */
export function currentWeek(start: IsoDate, today: IsoDate, nbSemaines: number): Progression {
  const offset = daysBetween(start, today);
  if (offset < 0) return { etat: "avant", joursAvantDebut: -offset, semaine: null };
  const semaine = Math.floor(offset / 7) + 1;
  if (semaine > nbSemaines) return { etat: "termine", semaine: null };
  return { etat: "encours", semaine };
}

export type WeekKind = "NORMALE" | "ALLEGEE" | "PAUSE";

export interface WeekStructure {
  nbSemaines: number;
  pauses: { de: number; a: number; titre: string }[];
  semainesAllegees: number[];
  modules: { code: string; semaines: { de: number; a: number } }[];
}

/** Nature de la semaine `n` et module auquel elle appartient. */
export function describeWeek(structure: WeekStructure, n: number): { type: WeekKind; module: string | null; pause: string | null } {
  const pause = structure.pauses.find((p) => n >= p.de && n <= p.a);
  if (pause) return { type: "PAUSE", module: null, pause: pause.titre };
  const mod = structure.modules.find((m) => n >= m.semaines.de && n <= m.semaines.a);
  return { type: structure.semainesAllegees.includes(n) ? "ALLEGEE" : "NORMALE", module: mod?.code ?? null, pause: null };
}

const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const MOIS_LONG = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

const parts = (iso: IsoDate) => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return { y, m, d };
};

/** « 7 déc. » ou « 7 déc. 2026 ». */
export function formatShort(iso: IsoDate, withYear = false) {
  const { y, m, d } = parts(iso);
  return `${d === 1 ? "1er" : d} ${MOIS[m - 1]}${withYear ? ` ${y}` : ""}`;
}

/** « dimanche 20 décembre ». */
export function formatLong(iso: IsoDate, withYear = false) {
  const { y, m, d } = parts(iso);
  return `${JOURS[isoWeekday(iso.slice(0, 10)) - 1]} ${d === 1 ? "1er" : d} ${MOIS_LONG[m - 1]}${withYear ? ` ${y}` : ""}`;
}

/** « du 7 au 13 décembre », « du 28 déc. au 3 janv. ». */
export function formatRange(debut: IsoDate, fin: IsoDate) {
  const a = parts(debut);
  const b = parts(fin);
  if (a.m === b.m && a.y === b.y) return `du ${a.d === 1 ? "1er" : a.d} au ${b.d} ${MOIS_LONG[b.m - 1]}`;
  return `du ${formatShort(debut)} au ${formatShort(fin)}`;
}

export const monthShort = (iso: IsoDate) => MOIS[parts(iso).m - 1].replace(".", "").toUpperCase();
export const dayOfMonth = (iso: IsoDate) => parts(iso).d;
export const weekdayShort = (iso: IsoDate) => JOURS[isoWeekday(iso.slice(0, 10)) - 1].slice(0, 3).toUpperCase() + ".";
