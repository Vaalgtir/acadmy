import { formatLong } from "@acadmy/core";
import { Link } from "react-router";
import { Empty, ErrorBox, Loading, StatusBadge, dueLabel } from "../components/ui";
import { useSubmissions } from "../lib/queries";

export function SubmissionsPage() {
  const { data, isPending, error } = useSubmissions();
  if (isPending) return <Loading />;
  if (!data) return <ErrorBox error={error} />;

  const enAttente = data.filter((s) => s.assignment.statut === "RENDU");
  const aFaire = data.filter((s) => s.assignment.statut === null || s.assignment.statut === "BROUILLON" || s.assignment.statut === "A_REVOIR");
  const corriges = data.filter((s) => s.assignment.statut === "VALIDE");

  const section = (titre: string, items: typeof data, vide: string) => (
    <section className="pile">
      <h2 className="titre-section">
        {titre} <span className="discret">({items.length})</span>
      </h2>
      {items.length === 0 ? (
        <p className="discret">{vide}</p>
      ) : (
        <div className="carte" style={{ padding: "4px 20px" }}>
          <div className="liste-lignes">
            {items.map((s) => (
              <Link key={s.assignment.id} to={`/suivi/${s.enrollmentId}/rendus/${s.assignment.id}`} className="ligne-item" style={{ textDecoration: "none", color: "inherit" }}>
                <div className="pile" style={{ "--gap": "3px", flex: 1, minWidth: 0 } as React.CSSProperties}>
                  <span className="surtitre">
                    {s.assignment.module.code} · {s.cours.titre}
                  </span>
                  <strong style={{ fontSize: 16 }}>{s.assignment.titre}</strong>
                  <span className="discret">
                    À rendre le {formatLong(s.assignment.echeance)}
                    {s.assignment.note != null ? ` · ${s.assignment.note}/${s.assignment.bareme}` : ""}
                  </span>
                </div>
                {s.assignment.statut === null && s.assignment.joursRestants >= 0 && s.assignment.joursRestants <= 14 ? (
                  <span className={`badge ${s.assignment.joursRestants <= 3 ? "corail" : "encre"}`}>{dueLabel(s.assignment.joursRestants)}</span>
                ) : (
                  <StatusBadge statut={s.assignment.statut} />
                )}
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );

  if (data.length === 0) {
    return (
      <div className="conteneur page">
        <h1 style={{ fontSize: 34 }}>Rendus</h1>
        <div className="carte">
          <Empty title="Aucun devoir pour l'instant">
            <p className="texte-secondaire">Les devoirs de tes cours apparaîtront ici.</p>
          </Empty>
        </div>
      </div>
    );
  }

  return (
    <div className="conteneur page" style={{ maxWidth: 980 }}>
      <h1 style={{ fontSize: 34 }}>Rendus</h1>
      {section("À faire", aFaire, "Rien à faire pour le moment.")}
      {section("En attente de correction", enAttente, "Aucun rendu en attente. Après avoir rendu un devoir, dis à ton IA « va voir mon rendu ».")}
      {section("Validés", corriges, "Pas encore de rendu validé.")}
    </div>
  );
}
