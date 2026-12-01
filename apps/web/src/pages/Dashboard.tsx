import { formatLong, formatRange, formatShort, type DashboardCourseDTO, type SegmentDTO } from "@acadmy/core";
import { Link } from "react-router";
import { Icon } from "../components/Icon";
import { Illustration } from "../components/Illustration";
import { Mascotte, type Pose } from "../components/Mascotte";
import { DateBox, dueLabel, Empty, ErrorBox, Loading, Progress } from "../components/ui";
import { useDashboard, useToggleActivity } from "../lib/queries";
import { ActivityList } from "./Week";

export function DashboardPage() {
  const { data, isPending, error } = useDashboard();
  if (isPending) return <Loading />;
  if (!data) return <ErrorBox error={error} />;

  if (data.cours.length === 0) {
    return (
      <div className="conteneur page">
        <div className="carte">
          <Empty pose="coucou" title={`Bonjour ${data.utilisateur.nom}, tu ne suis encore aucun cours.`}>
            <p className="texte-secondaire" style={{ maxWidth: 520 }}>
              Demande à ton IA de rédiger un programme et de l'importer (« importe ce cours dans Acadmy »), ou choisis-en un dans la bibliothèque.
            </p>
            <div className="ligne" style={{ justifyContent: "center" }}>
              <Link to="/bibliotheque" className="btn">
                Parcourir la bibliothèque
              </Link>
              <Link to="/enseignant-ia" className="btn secondaire">
                Brancher {data.enseignant.nom}
              </Link>
            </div>
          </Empty>
        </div>
      </div>
    );
  }

  return (
    <>
      {data.cours.map((c, i) => (
        <CourseDashboard key={c.enrollmentId} course={c} prenom={data.utilisateur.nom} enseignant={data.enseignant.nom} first={i === 0} />
      ))}
    </>
  );
}

function heading(c: DashboardCourseDTO, prenom: string) {
  const p = c.progression;
  if (p.etat === "avant") return { titre: `Bonjour ${prenom}, ton cours commence ${p.joursAvantDebut === 1 ? "demain" : `dans ${p.joursAvantDebut} jours`}.`, sous: `Premier jour : ${formatLong(c.dateDebut, true)}` };
  if (p.etat === "termine") return { titre: `Bravo ${prenom}, le programme est terminé.`, sous: `${c.rendusValides} rendu(s) validé(s) sur ${c.rendusTotal}` };
  const s = c.semaine!;
  if (s.type === "PAUSE") return { titre: `Bonjour ${prenom}, c'est la pause.`, sous: `${s.pause} · ${formatRange(s.debut, s.fin)}` };
  return { titre: `Bonjour ${prenom}, c'est la semaine ${s.numero}.`, sous: `${s.module ? `Module ${s.module.code.replace(/^M/, "")} · ${s.module.titre} · ` : ""}${formatRange(s.debut, s.fin)}${s.type === "ALLEGEE" ? " · semaine allégée" : ""}` };
}

function poseFor(c: DashboardCourseDTO): Pose {
  if (c.progression.etat === "termine") return "bravo";
  if (c.semaine?.type === "PAUSE") return "pause";
  if (c.prochainRendu && c.prochainRendu.joursRestants <= 3) return "attention";
  return "lit";
}

function CourseDashboard({ course: c, prenom, enseignant, first }: { course: DashboardCourseDTO; prenom: string; enseignant: string; first: boolean }) {
  const toggle = useToggleActivity(c.enrollmentId);
  const h = heading(c, prenom);
  const week = c.semaine;
  const current = c.progression.etat === "encours" ? c.progression.semaine : null;
  const next = week?.activites.find((a) => !a.fait);
  const weekLink = `/suivi/${c.enrollmentId}/semaine/${current ?? 1}`;
  const done = week?.activites.filter((a) => a.fait).length ?? 0;
  const minutes = week?.activites.reduce((s, a) => s + (a.duree ?? 0), 0) ?? 0;

  return (
    <div style={first ? undefined : { borderTop: "1px solid var(--gris-200)", marginTop: 24 }}>
      <section className="bandeau">
        <div className="conteneur ligne" style={{ "--gap": "40px", padding: "36px 32px" } as React.CSSProperties}>
          <div className="pile" style={{ "--gap": "14px", flex: "1 1 520px", minWidth: 0 } as React.CSSProperties}>
            <span className="discret">
              <Link to="/cours" style={{ textDecoration: "none" }}>
                Mes cours
              </Link>{" "}
              › {c.titre}
            </span>
            <h1 style={{ fontSize: "clamp(30px, 4vw, 44px)", letterSpacing: "-0.03em", lineHeight: 1.05 }}>{h.titre}</h1>
            <p style={{ fontSize: 18 }} className="texte-secondaire">
              {h.sous}
            </p>
            <div className="ligne" style={{ "--gap": "14px", maxWidth: 520, flexWrap: "nowrap" } as React.CSSProperties}>
              <div style={{ flex: 1 }}>
                <Progress value={current ? (current / c.nbSemaines) * 100 : c.progression.etat === "termine" ? 100 : 0} label="Avancement dans le programme" />
              </div>
              <strong style={{ fontSize: 14, whiteSpace: "nowrap" }}>{current ? `Semaine ${current} sur ${c.nbSemaines}` : `${c.nbSemaines} semaines`}</strong>
            </div>
            <div className="ligne" style={{ marginTop: 6 }}>
              {next ? (
                <Link to={weekLink} className="btn">
                  Reprendre : {next.titre.length > 42 ? `${next.titre.slice(0, 40)}…` : next.titre}
                  <Icon name="fleche" size={18} stroke={2.4} />
                </Link>
              ) : (
                current && (
                  <Link to={weekLink} className="btn">
                    Voir la semaine
                  </Link>
                )
              )}
              <Link to={`/cours/${c.slug}`} className="btn secondaire">
                Programme complet
              </Link>
            </div>
          </div>
          <div className="masquer-mobile" style={{ flex: "0 1 380px", minWidth: 0 }}>
            <Illustration scene={week?.type === "PAUSE" ? "lecture" : "bureau"} decorative />
          </div>
        </div>
      </section>

      <div className="conteneur grille-principale" style={{ paddingTop: 32, paddingBottom: 56 }}>
        <main>
          <Frise segments={c.frise} current={current} debut={c.dateDebut} />

          {week && week.type !== "PAUSE" && (
            <section className="carte" style={{ overflow: "hidden" }}>
              <div className="carte-entete">
                <div className="pile" style={{ "--gap": "2px" } as React.CSSProperties}>
                  <h2 className="titre-section">Cette semaine</h2>
                  <span className="discret">
                    Environ {Math.round(minutes / 60)} h · {done} activité{done > 1 ? "s" : ""} sur {week.activites.length} terminée{done > 1 ? "s" : ""}
                  </span>
                </div>
                <Link to={weekLink} style={{ fontWeight: 700, fontSize: 14, textDecoration: "none" }}>
                  Détail de la semaine →
                </Link>
              </div>
              <ActivityList activities={week.activites} onToggle={(id, fait) => toggle.mutate({ activityId: id, fait })} />
            </section>
          )}

          {c.livreDuMois && (
            <section className="carte carte-pad ligne" style={{ "--gap": "20px", flexWrap: "nowrap" } as React.CSSProperties}>
              <BookCover auteur={c.livreDuMois.auteur} titre={c.livreDuMois.titre} />
              <div className="pile" style={{ "--gap": "4px", minWidth: 0 } as React.CSSProperties}>
                <span className="surtitre">Le livre du mois</span>
                <h3 style={{ fontSize: 20 }}>
                  {c.livreDuMois.auteur}, {c.livreDuMois.titre}
                </h3>
                {c.livreDuMois.apport && <p className="texte-secondaire">{c.livreDuMois.apport}</p>}
              </div>
            </section>
          )}
        </main>

        <aside>
          <section className="carte carte-pad pile" style={{ "--gap": "14px" } as React.CSSProperties}>
            <div className="ligne" style={{ flexWrap: "nowrap" }}>
              <Mascotte pose={poseFor(c)} size={72} />
              <div className="pile" style={{ "--gap": "2px" } as React.CSSProperties}>
                <h2 style={{ fontSize: 18 }}>Le mot de {enseignant}</h2>
                <span className="discret">Ton enseignant IA</span>
              </div>
            </div>
            <p className="bulle">{c.message}</p>
          </section>

          {c.prochainRendu && (
            <section className="carte carte-pad pile" style={{ "--gap": "10px" } as React.CSSProperties}>
              <div className="ligne entre">
                <span className="surtitre">Prochaine échéance</span>
                <span className={`badge ${c.prochainRendu.joursRestants <= 3 ? "corail" : "encre"}`}>{dueLabel(c.prochainRendu.joursRestants)}</span>
              </div>
              <h3 style={{ fontSize: 20 }}>{c.prochainRendu.titre}</h3>
              <span className="discret">
                {formatLong(c.prochainRendu.echeance)} · {c.prochainRendu.statut === "BROUILLON" ? "brouillon commencé" : c.prochainRendu.statut === "A_REVOIR" ? "à reprendre" : "pas encore commencé"}
              </span>
              <Link to={`/suivi/${c.enrollmentId}/rendus/${c.prochainRendu.id}`} className="btn secondaire plein">
                {c.prochainRendu.statut ? "Continuer mon rendu" : "Commencer mon rendu"}
              </Link>
            </section>
          )}

          {c.aVenir.length > 0 && (
            <section className="carte" style={{ padding: "8px 20px" }}>
              <h2 className="surtitre" style={{ margin: "12px 0 4px" }}>
                À venir
              </h2>
              <div className="liste-lignes">
                {c.aVenir.map((item) => (
                  <div key={`${item.type}${item.date}${item.titre}`} className="ligne-item">
                    <DateBox date={item.date} tone={item.type === "rendu" ? "corail" : item.type === "evenement" ? "encre" : "neutre"} />
                    <div className="pile" style={{ "--gap": "2px", minWidth: 0 } as React.CSSProperties}>
                      <span style={{ fontWeight: 700, fontSize: 15 }}>{item.type === "rendu" ? `Rendu : ${item.titre}` : item.titre}</span>
                      <span className="discret">
                        {[item.heure && `${item.heure.replace(":", " h ")}`.replace(" h 00", " h"), item.detail, item.incertaine && "date à confirmer"].filter(Boolean).join(" · ")}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <Link to="/calendrier" className="discret" style={{ display: "block", padding: "10px 0 6px", fontWeight: 700 }}>
                Tout le calendrier →
              </Link>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

/** La frise de l'année, à l'échelle des semaines, avec Gribouille au-dessus de la semaine en cours. */
function Frise({ segments, current, debut }: { segments: SegmentDTO[]; current: number | null; debut: string }) {
  const total = segments.reduce((s, x) => s + x.semaines, 0);
  const left = current ? ((current - 0.5) / total) * 100 : 0;
  return (
    <section className="pile" style={{ "--gap": "12px" } as React.CSSProperties}>
      <div className="ligne entre">
        <h2 className="titre-section">Ton année</h2>
        <span className="discret">À partir du {formatShort(debut, true)}</span>
      </div>
      <div style={{ position: "relative", paddingTop: 42 }}>
        <div style={{ position: "absolute", top: 0, left: `clamp(0px, calc(${left}% - 19px), calc(100% - 38px))` }}>
          <Mascotte pose="content" size={38} decorative />
        </div>
        <div className="frise">
          {segments.map((s) => (
            <div key={s.titre} className={`${s.etat} ${s.pause ? "pause" : ""}`} style={{ flex: `${s.semaines} 1 0` }} title={s.titre}>
              <div className="barre" />
              <span className="etiquette">{s.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function BookCover({ auteur, titre }: { auteur: string; titre: string }) {
  return (
    <div
      aria-hidden
      style={{
        width: 76,
        height: 108,
        flexShrink: 0,
        borderRadius: "3px 8px 8px 3px",
        background: "var(--encre-700)",
        boxShadow: "4px 4px 0 var(--encre-200)",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "10px 8px 10px 12px",
        color: "#fff",
      }}
    >
      <span style={{ fontSize: 8, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{auteur.split(/,| et /)[0].split(" ").slice(-1)[0]}</span>
      <span style={{ fontFamily: "var(--titre)", fontSize: 11, fontWeight: 700, lineHeight: 1.1 }}>{titre}</span>
    </div>
  );
}
