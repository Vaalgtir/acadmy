import { addDays, formatLong, formatRange, formatShort, nextMonday, todayInParis, type CourseDetailDTO } from "@acadmy/core";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Icon } from "../components/Icon";
import { Illustration } from "../components/Illustration";
import { ErrorBox, Loading, Markdown, StatusBadge, useToast } from "../components/ui";
import { useCourse, useCourseMutations, useEnroll } from "../lib/queries";
import { BookBlock } from "./Library";
import { EventCard } from "./Week";

/** Les lundis proposés pour démarrer : la date conseillée si elle est à venir, puis les 12 prochains lundis. */
function mondays(suggested: string | null) {
  const first = nextMonday(todayInParis());
  const list = Array.from({ length: 12 }, (_, i) => addDays(first, i * 7));
  if (suggested && suggested >= first && !list.includes(suggested)) list.unshift(suggested);
  return list.sort();
}

export function StartPicker({ course, onDone, label = "Commencer ce cours" }: { course: Pick<CourseDetailDTO, "slug" | "dateDebutConseillee">; onDone?: (enrollmentId: string) => void; label?: string }) {
  const options = mondays(course.dateDebutConseillee);
  const [date, setDate] = useState(course.dateDebutConseillee && options.includes(course.dateDebutConseillee) ? course.dateDebutConseillee : options[0]);
  const enroll = useEnroll();
  return (
    <form
      className="ligne"
      onSubmit={(e) => {
        e.preventDefault();
        enroll.mutate({ slug: course.slug, dateDebut: date }, { onSuccess: (r) => onDone?.(r.id) });
      }}
    >
      <div className="champ">
        <label htmlFor={`depart-${course.slug}`}>Mon lundi de départ</label>
        <select id={`depart-${course.slug}`} value={date} onChange={(e) => setDate(e.target.value)} style={{ minWidth: 220 }}>
          {options.map((d) => (
            <option key={d} value={d}>
              {formatLong(d, true)}
              {d === course.dateDebutConseillee ? " (conseillé)" : ""}
            </option>
          ))}
        </select>
      </div>
      <button className="btn" style={{ alignSelf: "flex-end", height: 48 }} disabled={enroll.isPending}>
        {label}
      </button>
      <ErrorBox error={enroll.error} />
    </form>
  );
}

export function CoursePage() {
  const { slug = "" } = useParams();
  const { data: c, isPending, error } = useCourse(slug);
  const navigate = useNavigate();
  const { visibility, startDate } = useCourseMutations();
  const [toast, setToast] = useToast();
  const [changing, setChanging] = useState(false);
  if (isPending) return <Loading />;
  if (!c) return <ErrorBox error={error} />;

  return (
    <>
      {toast}
      <section className="bandeau">
        <div className="conteneur ligne" style={{ "--gap": "40px", padding: "36px 32px" } as React.CSSProperties}>
          <div className="pile" style={{ "--gap": "14px", flex: "1 1 520px", minWidth: 0 } as React.CSSProperties}>
            <span className="discret">
              <Link to={c.inscription ? "/cours" : "/bibliotheque"} style={{ textDecoration: "none" }}>
                {c.inscription ? "Mes cours" : "Bibliothèque"}
              </Link>{" "}
              › {c.titre}
            </span>
            <div className="ligne">
              <h1 style={{ fontSize: "clamp(30px, 4vw, 44px)" }}>{c.titre}</h1>
              <span className={`badge ${c.visibilite === "PUBLIC" ? "encre" : ""}`}>
                <Icon name={c.visibilite === "PUBLIC" ? "globe" : "cadenas"} size={14} />
                {c.visibilite === "PUBLIC" ? "Public" : "Privé"}
              </span>
            </div>
            <p className="texte-secondaire" style={{ fontSize: 18 }}>
              {c.resume}
            </p>
            <div className="ligne discret" style={{ "--gap": "20px" } as React.CSSProperties}>
              <span>
                <strong style={{ color: "var(--nuit)" }}>{c.nbSemaines}</strong> semaines
              </span>
              <span>
                <strong style={{ color: "var(--nuit)" }}>{c.nbModules}</strong> modules
              </span>
              <span>
                <strong style={{ color: "var(--nuit)" }}>{c.nbRendus}</strong> rendus
              </span>
              {c.heuresParSemaine && (
                <span>
                  <strong style={{ color: "var(--nuit)" }}>≈ {c.heuresParSemaine} h</strong> / semaine
                </span>
              )}
              <span>par {c.estAuteur ? "toi" : c.auteur}</span>
            </div>
            {c.inscription ? (
              <div className="pile" style={{ "--gap": "10px" } as React.CSSProperties}>
                <span className="texte-secondaire">
                  Tu suis ce cours depuis le <strong>{formatLong(c.inscription.dateDebut, true)}</strong>.{" "}
                  <button type="button" className="btn petit discret-btn" onClick={() => setChanging((v) => !v)}>
                    Changer de date de départ
                  </button>
                </span>
                {changing && (
                  <form
                    className="ligne"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const dateDebut = String(new FormData(e.currentTarget).get("date"));
                      startDate.mutate({ enrollmentId: c.inscription!.id, dateDebut }, { onSuccess: () => (setChanging(false), setToast("Date de départ modifiée : ton calendrier a été recalculé.")) });
                    }}
                  >
                    <div className="champ">
                      <label htmlFor="date">Nouveau lundi de départ</label>
                      <input id="date" name="date" type="date" defaultValue={c.inscription.dateDebut} required />
                    </div>
                    <button className="btn" style={{ alignSelf: "flex-end", height: 48 }}>
                      Recalculer
                    </button>
                    <ErrorBox error={startDate.error} />
                  </form>
                )}
                <div className="ligne">
                  <Link to="/tableau-de-bord" className="btn">
                    Aller à ma semaine
                  </Link>
                  {c.estAuteur && (
                    <button
                      type="button"
                      className="btn secondaire"
                      onClick={() => {
                        const pub = c.visibilite !== "PUBLIC";
                        if (pub && !confirm("Rendre ce cours public ? Il apparaîtra dans la bibliothèque, avec ton prénom comme auteur. Chaque personne inscrite sera corrigée par sa propre IA.")) return;
                        visibility.mutate({ slug: c.slug, visibilite: pub ? "PUBLIC" : "PRIVATE" }, { onSuccess: () => setToast(pub ? "Ton cours est dans la bibliothèque." : "Ton cours est redevenu privé.") });
                      }}
                    >
                      <Icon name={c.visibilite === "PUBLIC" ? "cadenas" : "globe"} size={18} />
                      {c.visibilite === "PUBLIC" ? "Rendre privé" : "Rendre public"}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <StartPicker course={c} onDone={() => navigate("/tableau-de-bord")} />
            )}
          </div>
          <div className="masquer-mobile" style={{ flex: "0 1 360px", minWidth: 0 }}>
            <Illustration scene="lecture" decorative />
          </div>
        </div>
      </section>

      <div className="conteneur grille-principale" style={{ paddingTop: 32, paddingBottom: 56 }}>
        <main>
          <section className="pile" style={{ "--gap": "12px" } as React.CSSProperties}>
            <h2 className="titre-section">Programme</h2>
            {c.modules.map((m, i) => (
              <details key={m.code} className="carte" open={i === 0}>
                <summary className="ligne entre" style={{ padding: "16px 20px", cursor: "pointer", listStyle: "none", flexWrap: "nowrap" }}>
                  <div className="ligne" style={{ flexWrap: "nowrap", minWidth: 0 }}>
                    <span className="icone-ronde" style={{ fontFamily: "var(--titre)", fontWeight: 700 }}>
                      {m.code}
                    </span>
                    <div className="pile" style={{ "--gap": "2px", minWidth: 0 } as React.CSSProperties}>
                      <strong style={{ fontSize: 17 }}>{m.titre}</strong>
                      <span className="discret">
                        {m.groupe ? `${m.groupe} · ` : ""}
                        {m.dates ? formatRange(m.dates.debut, m.dates.fin) : `semaines ${m.de} à ${m.a}`}
                      </span>
                    </div>
                  </div>
                  {c.inscription && (
                    <Link to={`/suivi/${c.inscription.id}/semaine/${m.de}`} className="btn petit secondaire" onClick={(e) => e.stopPropagation()}>
                      Voir
                    </Link>
                  )}
                </summary>
                <div className="pile" style={{ padding: "0 20px 18px", "--gap": "12px" } as React.CSSProperties}>
                  {m.objectifs.length > 0 && (
                    <ul className="texte-secondaire" style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 4 }}>
                      {m.objectifs.map((o) => (
                        <li key={o}>{o}</li>
                      ))}
                    </ul>
                  )}
                  {m.rendus.map((r) => (
                    <div key={r.id} className="ligne entre" style={{ background: "var(--gris-50)", borderRadius: 10, padding: "10px 14px" }}>
                      <span>
                        <span className="surtitre">Rendu · {c.inscription ? formatShort(r.echeance) : `fin de ${m.code}`}</span>
                        <br />
                        {c.inscription ? (
                          <Link to={`/suivi/${c.inscription.id}/rendus/${r.id}`} style={{ fontWeight: 700 }}>
                            {r.titre}
                          </Link>
                        ) : (
                          <strong>{r.titre}</strong>
                        )}
                      </span>
                      {c.inscription && <StatusBadge statut={r.statut} />}
                    </div>
                  ))}
                </div>
              </details>
            ))}
            {c.pauses.map((p) => (
              <p key={p.titre} className="discret">
                {p.titre} : semaines {p.de} à {p.a}.
              </p>
            ))}
          </section>

          {c.description && (
            <section className="carte carte-pad">
              <Markdown>{c.description}</Markdown>
            </section>
          )}
        </main>
        <aside>
          {c.livres.length > 0 && <BookBlock livres={c.livres} />}
          {c.evenements.length > 0 && (
            <section className="pile">
              <h2 style={{ fontSize: 18 }}>Événements</h2>
              {c.evenements.slice(0, 8).map((e) => (
                <EventCard key={e.id} event={e} />
              ))}
            </section>
          )}
          {c.sourceUrl && (
            <a href={c.sourceUrl} target="_blank" rel="noreferrer noopener" className="discret">
              Source du programme ↗
            </a>
          )}
        </aside>
      </div>
    </>
  );
}
