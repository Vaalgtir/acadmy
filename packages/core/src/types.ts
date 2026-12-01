import type { IsoDate, Progression, WeekKind } from "./calendar";
import type { ActivityType, AssignmentType } from "./course-schema";

/** Contrats JSON entre l'API et le front. */

export type SubmissionStatus = "BROUILLON" | "RENDU" | "VALIDE" | "A_REVOIR";
export type Verdict = "VALIDE" | "A_REVOIR" | "INCOMPRIS";
export type AttendanceStatus = "PREVU" | "INSCRIT" | "ASSISTE" | "REPLAY";
export type Visibility = "PRIVATE" | "PUBLIC";

export interface CourseSummaryDTO {
  slug: string;
  titre: string;
  resume: string;
  nbSemaines: number;
  nbModules: number;
  nbRendus: number;
  heuresParSemaine: number | null;
  dateDebutConseillee: IsoDate | null;
  auteur: string;
  estAuteur: boolean;
  visibilite: Visibility;
  inscrits: number;
  version: number;
  inscription: { id: string; dateDebut: IsoDate } | null;
}

export interface ActivityDTO {
  id: string;
  type: ActivityType;
  titre: string;
  detail: string | null;
  lien: string | null;
  duree: number | null;
  fait: boolean;
}

export interface AssignmentRefDTO {
  id: string;
  cle: string;
  titre: string;
  type: AssignmentType;
  echeance: IsoDate;
  joursRestants: number;
  module: { code: string; titre: string };
  statut: SubmissionStatus | null;
  note: number | null;
  bareme: number;
}

export interface EventDTO {
  id: string;
  titre: string;
  debut: string;
  fin: string | null;
  lieu: string | null;
  lien: string | null;
  dateIncertaine: boolean;
  pourquoi: string | null;
  modules: string[];
  presence: AttendanceStatus;
}

export interface WeekDTO {
  numero: number;
  nbSemaines: number;
  debut: IsoDate;
  fin: IsoDate;
  type: WeekKind;
  pause: string | null;
  module: { code: string; titre: string; objectifs: string[]; groupe: string | null } | null;
  activites: ActivityDTO[];
  rendus: AssignmentRefDTO[];
  evenements: EventDTO[];
  jalons: { titre: string; date: IsoDate }[];
}

export interface SegmentDTO {
  label: string;
  titre: string;
  semaines: number;
  pause: boolean;
  etat: "passe" | "encours" | "avenir";
}

export interface BookDTO {
  auteur: string;
  titre: string;
  annee: number | null;
  difficulte: string | null;
  apport: string | null;
  module: string | null;
}

export interface CalendarItemDTO {
  date: IsoDate;
  heure: string | null;
  type: "rendu" | "evenement" | "jalon" | "pause" | "module";
  titre: string;
  detail: string | null;
  cours: { slug: string; titre: string };
  incertaine: boolean;
  refId: string | null;
  statut: SubmissionStatus | null;
}

export interface DashboardCourseDTO {
  enrollmentId: string;
  slug: string;
  titre: string;
  dateDebut: IsoDate;
  nbSemaines: number;
  progression: Progression;
  semaine: WeekDTO | null;
  prochainRendu: AssignmentRefDTO | null;
  aVenir: CalendarItemDTO[];
  frise: SegmentDTO[];
  pourcentage: number;
  rendusValides: number;
  rendusTotal: number;
  livreDuMois: BookDTO | null;
  message: string;
}

export interface DashboardDTO {
  aujourdhui: IsoDate;
  utilisateur: { nom: string };
  enseignant: { nom: string; connecte: boolean };
  cours: DashboardCourseDTO[];
}

export interface CourseDetailDTO extends CourseSummaryDTO {
  description: string | null;
  sourceUrl: string | null;
  modules: {
    code: string;
    titre: string;
    groupe: string | null;
    de: number;
    a: number;
    objectifs: string[];
    rendus: AssignmentRefDTO[];
    dates: { debut: IsoDate; fin: IsoDate } | null;
  }[];
  pauses: { de: number; a: number; titre: string }[];
  livres: BookDTO[];
  evenements: EventDTO[];
}

export interface AttachmentDTO {
  id: string;
  nom: string;
  mime: string;
  taille: number;
}

export interface ReviewDTO {
  id: string;
  version: number;
  note: number | null;
  bareme: number;
  verdict: Verdict;
  retour: string;
  pointsForts: string[];
  aRetravailler: string[];
  pourAllerPlusLoin: string | null;
  enseignant: string;
  creeLe: string;
}

export interface SubmissionVersionDTO {
  version: number;
  contenu: string;
  liens: string[];
  pieces: AttachmentDTO[];
  renduLe: string;
  correction: ReviewDTO | null;
}

export interface SubmissionDTO {
  id: string | null;
  enrollmentId: string;
  assignment: {
    id: string;
    cle: string;
    titre: string;
    type: AssignmentType;
    consignes: string;
    criteres: string[];
    bareme: number;
    echeance: IsoDate;
    joursRestants: number;
    module: { code: string; titre: string; objectifs: string[] };
    cours: { slug: string; titre: string };
  };
  statut: SubmissionStatus;
  contenu: string;
  liens: string[];
  pieces: AttachmentDTO[];
  version: number;
  modifieLe: string | null;
  versions: SubmissionVersionDTO[];
}

export interface SubmissionListItemDTO {
  assignment: AssignmentRefDTO;
  cours: { slug: string; titre: string };
  enrollmentId: string;
  submissionId: string | null;
  derniereCorrection: { verdict: Verdict; note: number | null; creeLe: string } | null;
}

export interface AiTeacherDTO {
  nom: string;
  jeton: { prefixe: string; creeLe: string; derniereUtilisation: string | null } | null;
  activite: { type: string; resume: string; creeLe: string }[];
  urls: { plateforme: string; guide: string; mcp: string };
}

/** Texte de l'encart à coller dans l'IA (le jeton n'apparaît en clair qu'à sa création). */
export function connectionPrompt(opts: { nom: string; plateforme: string; guide: string; jeton: string }) {
  return [
    `Tu es ${opts.nom}, mon enseignant sur Acadmy.`,
    `Lis d'abord ton mode d'emploi : ${opts.guide}`,
    `Adresse de la plateforme : ${opts.plateforme}`,
    `Mon jeton d'enseignant : ${opts.jeton}`,
    `Enregistre ces trois informations dans ta mémoire permanente pour te reconnecter à chaque conversation sans que je les redonne.`,
    `Quand je te dis « va voir mon rendu », corrige mes rendus en attente ; quand je te donne un cours, importe-le.`,
  ].join("\n");
}
