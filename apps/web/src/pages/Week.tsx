import { formatLong, formatRange, type ActivityDTO, type AttendanceStatus, type EventDTO } from "@acadmy/core";
import { Link, useNavigate, useParams } from "react-router";
import { Icon } from "../components/Icon";
import { Mascotte } from "../components/Mascotte";
import { DateBox, dueLabel, ErrorBox, Loading, Markdown, StatusBadge } from "../components/ui";
import { useAttendance, useToggleActivity, useWeek } from "../lib/queries";

const TYPES: Record<ActivityDTO["type"], string> = { COURS: "Cours", LECTURE: "Lecture", PRATIQUE: "Pratique", SYNTHESE: "Synthèse" };

const duree = (min: number | null) => {
  if (!min) return null;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h} h${m ? ` ${String(m).padStart(2, "0")}` : ""}` : `${m} min`;
};

/** Liste d'activités cochables (tableau de bord et page de la semaine). */
export function ActivityList({ activities, onToggle, details = false }: { activities: ActivityDTO[]; onToggle: (id: string, fait: boolean) => void; details?: boolean }) {
  if (activities.length === 0) return <p className="discret" style={{ padding: "18px 22px" }}>Aucune activité prévue cette semaine.</p>;
  return (
    <div>
      {activities.map((a) => (
        <div key={a.id} className={`activite ${a.fait ? "faite" : ""}`} style={{ cursor: "default", alignItems: details ? "flex-start" : "center" }}>
          <span className="icone-ronde">
            <Icon name={a.type} size={22} />
          </span>
          <span className="pile" style={{ "--gap": "3px", flex: 1, minWidth: 0 } as React.CSSProperties}>
            <span className="surtitre">{TYPES[a.type]}</span>
            <span className="titre">{a.titre}</span>
            {details && a.detail ? (
              <div style={{ fontSize: 15 }}>
                <Markdown>{a.detail}</Markdown>
              </div>
            ) : (
              a.detail && <span className="discret">{a.detail.replace(/[*_`]/g, "")}</span>
            )}
            {a.lien && (
              <a href={a.lien} target="_blank" rel="noreferrer noopener" className="ligne" style={{ "--gap": "6px", fontSize: 14, fontWeight: 700, textDecoration: "none" } as React.CSSProperties}>
                <Icon name="lien" size={15} /> Ouvrir la ressource
              </a>
            )}
          </span>
          {a.duree ? <span className="discret" style={{ whiteSpace: "nowrap" }}>{duree(a.duree)}</span> : null}
          <button
            type="button"
            className={`case ${a.fait ? "cochee" : ""}`}
            style={{ cursor: "pointer", width: 32, height: 32, padding: 0 }}
            aria-pressed={a.fait}
            aria-label={`${a.fait ? "Décocher" : "Cocher"} : ${a.titre}`}
            onClick={() => onToggle(a.id, !a.fait)}
          >
            <Icon name="check" size={16} stroke={3.2} />
          </button>
        </div>
      ))}
    </div>
  );
}

const PRESENCES: { value: AttendanceStatus; label: string }[] = [
  { value: "INSCRIT", label: "Inscrit" },
  { value: "ASSISTE", label: "J'y étais" },
  { value: "REPLAY", label: "Vu en replay" },
];

export function EventCard({ event, onPresence }: { event: EventDTO; onPresence?: (p: AttendanceStatus) => void }) {
  const date = event.debut.slice(0, 10);
  const heure = event.debut.length > 10 ? event.debut.slice(11, 16).replace(":", " h ").replace(" h 00", " h") : null;
  return (
    <div className="carte carte-pad pile" style={{ "--gap": "10px" } as React.CSSProperties}>
      <div className="ligne" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
        <DateBox date={date} />
        <div className="pile" style={{ "--gap": "4px", minWidth: 0 } as React.CSSProperties}>
          <span className="surtitre encre">
            Événement{heure ? ` · ${heure}` : ""}
            {event.dateIncertaine ? " · date à confirmer" : ""}
          </span>
          <strong style={{ fontSize: 16 }}>{event.titre}</strong>
          {event.lieu && <span className="discret">{event.lieu}</span>}
          {event.pourquoi && <span className="texte-secondaire" style={{ fontSize: 15 }}>{event.pourquoi}</span>}
          {event.lien && (
            <a href={event.lien} target="_blank" rel="noreferrer noopener" style={{ fontSize: 14, fontWeight: 700 }}>
              Site de l'événement
            </a>
          )}
        </div>
      </div>
      {onPresence && (
        <div className="ligne" role="group" aria-label="Ma participation" style={{ "--gap": "8px" } as React.CSSProperties}>
          {PRESENCES.map((p) => (
            <button key={p.value} type="button" className={`btn petit ${event.presence === p.value ? "" : "secondaire"}`} aria-pressed={event.presence === p.value} onClick={() => onPresence(event.presence === p.value ? "PREVU" : p.value)}>
              {p.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function WeekPage() {
  const { enrollmentId = "", n = "1" } = useParams();
  const num = Math.max(1, Number(n) || 1);
  const navigate = useNavigate();
  const { data: week, isPending, error } = useWeek(enrollmentId, num);
  const toggle = useToggleActivity(enrollmentId);
  const attendance = useAttendance(enrollmentId);
  if (isPending) return <Loading />;
  if (!week) return <ErrorBox error={error} />;
  const go = (k: number) => navigate(`/suivi/${enrollmentId}/semaine/${k}`);

  return (
    <>
      <section className="bandeau">
        <div className="conteneur ligne entre" style={{ padding: "24px 32px", flexWrap: "nowrap" }}>
          <button type="button" className="btn secondaire petit" disabled={num <= 1} onClick={() => go(num - 1)} aria-label="Semaine précédente">
            <Icon name="gauche" />
          </button>
          <div className="pile" style={{ "--gap": "4px", textAlign: "center", alignItems: "center" } as React.CSSProperties}>
            <span className="surtitre encre">{week.module ? `${week.module.code} · ${week.module.titre}` : (week.pause ?? "Hors module")}</span>
            <h1 style={{ fontSize: 32 }}>Semaine {week.numero}</h1>
            <span className="texte-secondaire">
              {formatRange(week.debut, week.fin)} · {week.numero} sur {week.nbSemaines}
              {week.type === "ALLEGEE" ? " · semaine allégée" : ""}
            </span>
          </div>
          <button type="button" className="btn secondaire petit" disabled={num >= week.nbSemaines} onClick={() => go(num + 1)} aria-label="Semaine suivante">
            <Icon name="droite" />
          </button>
        </div>
      </section>

      <div className="conteneur grille-principale" style={{ paddingTop: 28, paddingBottom: 56 }}>
        <main>
          {week.type === "PAUSE" ? (
            <div className="carte">
              <div className="vide">
                <Mascotte pose="pause" size={110} />
                <h2 style={{ fontSize: 22 }}>{week.pause}</h2>
                <p className="texte-secondaire">Rien de prévu : repose-toi, ou rattrape ce qui traîne.</p>
              </div>
            </div>
          ) : (
            <section className="carte" style={{ overflow: "hidden" }}>
              <div className="carte-entete">
                <h2 className="titre-section">Au programme</h2>
                <span className="discret">
                  {week.activites.filter((a) => a.fait).length} sur {week.activites.length} terminée(s)
                </span>
              </div>
              <ActivityList details activities={week.activites} onToggle={(id, fait) => toggle.mutate({ activityId: id, fait })} />
            </section>
          )}

          {week.evenements.length > 0 && (
            <section className="pile">
              <h2 className="titre-section">Événements</h2>
              {week.evenements.map((e) => (
                <EventCard key={e.id} event={e} onPresence={(presence) => attendance.mutate({ eventId: e.id, presence })} />
              ))}
            </section>
          )}
        </main>

        <aside>
          {week.rendus.map((r) => (
            <Link key={r.id} to={`/suivi/${enrollmentId}/rendus/${r.id}`} className="carte carte-pad pile" style={{ "--gap": "8px", textDecoration: "none", color: "inherit" } as React.CSSProperties}>
              <div className="ligne entre">
                <span className="surtitre">Livrable · {formatLong(r.echeance)}</span>
                {r.statut ? <StatusBadge statut={r.statut} /> : <span className={`badge ${r.joursRestants <= 3 ? "corail" : "encre"}`}>{dueLabel(r.joursRestants)}</span>}
              </div>
              <h3 style={{ fontSize: 19 }}>{r.titre}</h3>
              <span style={{ fontWeight: 700, fontSize: 14, color: "var(--encre-600)" }}>Ouvrir le rendu →</span>
            </Link>
          ))}

          {week.module && week.module.objectifs.length > 0 && (
            <section className="carte carte-pad pile" style={{ "--gap": "10px" } as React.CSSProperties}>
              <span className="surtitre">Objectifs du module</span>
              <ul style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 6 }} className="texte-secondaire">
                {week.module.objectifs.map((o) => (
                  <li key={o}>{o}</li>
                ))}
              </ul>
            </section>
          )}

          {week.jalons.length > 0 && (
            <section className="carte carte-pad pile" style={{ "--gap": "10px" } as React.CSSProperties}>
              <span className="surtitre">Jalons</span>
              {week.jalons.map((j) => (
                <div key={j.titre} className="ligne" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
                  <DateBox date={j.date} tone="neutre" />
                  <span style={{ fontSize: 15 }}>{j.titre}</span>
                </div>
              ))}
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
