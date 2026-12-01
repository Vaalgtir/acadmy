import type { BookDTO, CourseSummaryDTO } from "@acadmy/core";
import { useDeferredValue, useState } from "react";
import { Link } from "react-router";
import { Icon } from "../components/Icon";
import { Illustration } from "../components/Illustration";
import { Mascotte } from "../components/Mascotte";
import { Empty, ErrorBox, Loading } from "../components/ui";
import { useLibrary } from "../lib/queries";

export function CourseCard({ c, children }: { c: CourseSummaryDTO; children?: React.ReactNode }) {
  return (
    <article className="carte" style={{ overflow: "hidden", display: "flex", flexDirection: "column" }}>
      <Link to={`/cours/${c.slug}`} style={{ background: "var(--encre-600)", padding: "20px 22px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, textDecoration: "none" }}>
        <div className="pile" style={{ "--gap": "4px", minWidth: 0 } as React.CSSProperties}>
          <span className="surtitre" style={{ color: "var(--encre-200)" }}>
            {c.nbSemaines} semaines · {c.nbModules} modules
          </span>
          <h3 style={{ color: "#fff", fontSize: 24 }}>{c.titre}</h3>
        </div>
        <span style={{ background: "#fff", borderRadius: 999, padding: 5, flexShrink: 0 }}>
          <Mascotte pose="lit" size={56} anime={false} decorative />
        </span>
      </Link>
      <div className="pile" style={{ "--gap": "10px", padding: "18px 22px", flex: 1 } as React.CSSProperties}>
        <p className="texte-secondaire">{c.resume}</p>
        <div className="ligne discret" style={{ "--gap": "16px" } as React.CSSProperties}>
          <span>{c.nbRendus} rendus</span>
          {c.heuresParSemaine && <span>≈ {c.heuresParSemaine} h / semaine</span>}
          <span>
            {c.inscrits} inscrit{c.inscrits > 1 ? "s" : ""}
          </span>
          <span>par {c.estAuteur ? "toi" : c.auteur}</span>
        </div>
        <div style={{ flex: 1 }} />
        {children ?? (
          <Link to={`/cours/${c.slug}`} className={`btn ${c.inscription ? "secondaire" : ""}`} style={{ alignSelf: "flex-start" }}>
            {c.inscription ? "Tu suis ce cours" : "Voir le programme"}
          </Link>
        )}
      </div>
    </article>
  );
}

export function LibraryPage() {
  const [q, setQ] = useState("");
  const deferred = useDeferredValue(q);
  const { data, isPending, error } = useLibrary(deferred.trim());

  return (
    <>
      <section className="bandeau">
        <div className="conteneur ligne" style={{ "--gap": "40px", padding: "32px 32px" } as React.CSSProperties}>
          <div className="pile" style={{ "--gap": "14px", flex: "1 1 480px" } as React.CSSProperties}>
            <h1 style={{ fontSize: "clamp(30px, 4vw, 42px)" }}>Bibliothèque</h1>
            <p className="texte-secondaire" style={{ fontSize: 18 }}>
              Des programmes partagés par la communauté. Choisis ton lundi de départ : tu seras corrigé par ta propre IA.
            </p>
            <div className="champ" style={{ maxWidth: 520, position: "relative" }}>
              <label htmlFor="q" className="sr-only">
                Rechercher un cours
              </label>
              <span style={{ position: "absolute", left: 14, top: 14, color: "var(--gris-500)" }}>
                <Icon name="recherche" size={20} />
              </span>
              <input id="q" type="search" placeholder="Rechercher un cours" value={q} onChange={(e) => setQ(e.target.value)} style={{ paddingLeft: 44 }} />
            </div>
          </div>
          <div className="masquer-mobile" style={{ flex: "0 1 320px", minWidth: 0 }}>
            <Illustration scene="groupe" decorative />
          </div>
        </div>
      </section>
      <div className="conteneur page">
        {isPending && !data ? (
          <Loading />
        ) : error ? (
          <ErrorBox error={error} />
        ) : data && data.length > 0 ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: 24 }}>
            {data.map((c) => (
              <CourseCard key={c.slug} c={c} />
            ))}
          </div>
        ) : (
          <div className="carte">
            <Empty title={q ? "Aucun cours ne correspond" : "La bibliothèque est encore vide"}>
              <p className="texte-secondaire">Un de tes cours est réussi ? Rends-le public depuis « Mes cours ».</p>
              <Link to="/cours" className="btn secondaire">
                Mes cours
              </Link>
            </Empty>
          </div>
        )}
      </div>
    </>
  );
}

const DIFF: Record<string, string> = { FACILE: "Facile", MOYEN: "Moyen", DIFFICILE: "Difficile" };

export function BookBlock({ livres }: { livres: BookDTO[] }) {
  return (
    <section className="carte" style={{ padding: "8px 20px" }}>
      <h2 className="surtitre" style={{ margin: "12px 0 4px" }}>
        Bibliothèque du cours
      </h2>
      <div className="liste-lignes">
        {livres.map((b) => (
          <div key={b.titre} className="pile" style={{ "--gap": "2px", padding: "10px 0" } as React.CSSProperties}>
            <span className="ligne entre" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
              <strong style={{ fontSize: 15 }}>
                {b.module ? `${b.module} · ` : ""}
                {b.titre}
              </strong>
              {b.difficulte && <span className={`badge ${b.difficulte === "DIFFICILE" ? "corail" : ""}`}>{DIFF[b.difficulte]}</span>}
            </span>
            <span className="discret">
              {b.auteur}
              {b.annee ? ` (${b.annee})` : ""}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
