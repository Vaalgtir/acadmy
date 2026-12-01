import { addDays, formatLong, isoWeekday, todayInParis, type CalendarItemDTO } from "@acadmy/core";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Icon } from "../components/Icon";
import { DateBox, Empty, ErrorBox, Loading, StatusBadge } from "../components/ui";
import { useCalendar, useDashboard } from "../lib/queries";

type Filter = "tout" | "rendu" | "evenement" | "jalon";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "tout", label: "Tout" },
  { id: "rendu", label: "Rendus" },
  { id: "evenement", label: "Événements" },
  { id: "jalon", label: "Jalons" },
];
const KIND: Record<CalendarItemDTO["type"], { label: string; tone: "encre" | "corail" | "neutre" }> = {
  rendu: { label: "Rendu", tone: "corail" },
  evenement: { label: "Événement", tone: "encre" },
  jalon: { label: "Jalon", tone: "neutre" },
  pause: { label: "Pause", tone: "neutre" },
  module: { label: "Module", tone: "encre" },
};
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

const monthBounds = (y: number, m: number) => {
  const from = `${y}-${String(m + 1).padStart(2, "0")}-01`;
  const next = m === 11 ? `${y + 1}-01-01` : `${y}-${String(m + 2).padStart(2, "0")}-01`;
  return { from, to: addDays(next, -1) };
};

export function CalendarPage() {
  const dashboard = useDashboard();
  const today = dashboard.data?.aujourdhui ?? todayInParis();
  const [cursor, setCursor] = useState<{ y: number; m: number } | null>(null);
  const [filter, setFilter] = useState<Filter>("tout");
  const ym = cursor ?? { y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 };
  const { from, to } = monthBounds(ym.y, ym.m);
  const { data, isPending, error } = useCalendar(from, to);

  const groups = useMemo(() => {
    const items = (data ?? []).filter((i) => filter === "tout" || i.type === filter);
    const byWeek = new Map<string, CalendarItemDTO[]>();
    for (const i of items) {
      const monday = addDays(i.date, 1 - isoWeekday(i.date));
      byWeek.set(monday, [...(byWeek.get(monday) ?? []), i]);
    }
    return [...byWeek.entries()];
  }, [data, filter]);

  const shift = (d: number) => setCursor({ y: ym.m + d < 0 ? ym.y - 1 : ym.m + d > 11 ? ym.y + 1 : ym.y, m: (ym.m + d + 12) % 12 });
  const enrollmentFor = (slug: string) => dashboard.data?.cours.find((c) => c.slug === slug)?.enrollmentId;

  return (
    <div className="conteneur page">
      <div className="ligne entre">
        <h1 style={{ fontSize: 34 }}>Calendrier</h1>
        <div className="ligne" style={{ "--gap": "8px" } as React.CSSProperties}>
          <button type="button" className="btn secondaire petit" onClick={() => shift(-1)} aria-label="Mois précédent">
            <Icon name="gauche" />
          </button>
          <strong style={{ minWidth: 150, textAlign: "center", fontSize: 17 }}>
            {MOIS[ym.m].charAt(0).toUpperCase() + MOIS[ym.m].slice(1)} {ym.y}
          </strong>
          <button type="button" className="btn secondaire petit" onClick={() => shift(1)} aria-label="Mois suivant">
            <Icon name="droite" />
          </button>
          {cursor && (
            <button type="button" className="btn discret-btn petit" onClick={() => setCursor(null)}>
              Aujourd'hui
            </button>
          )}
        </div>
      </div>

      <div className="ligne" role="group" aria-label="Filtrer" style={{ "--gap": "8px" } as React.CSSProperties}>
        {FILTERS.map((f) => (
          <button key={f.id} type="button" className={`btn petit ${filter === f.id ? "" : "secondaire"}`} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
            {f.label}
          </button>
        ))}
      </div>

      {isPending && !data ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : groups.length === 0 ? (
        <div className="carte">
          <Empty pose="pause" title="Rien de prévu ce mois-ci" />
        </div>
      ) : (
        <div className="pile" style={{ "--gap": "22px" } as React.CSSProperties}>
          {groups.map(([monday, items]) => (
            <section key={monday} className="pile" style={{ "--gap": "8px" } as React.CSSProperties}>
              <h2 className="surtitre">Semaine du {formatLong(monday)}</h2>
              <div className="carte" style={{ padding: "4px 20px" }}>
                <div className="liste-lignes">
                  {items.map((i) => {
                    const k = KIND[i.type];
                    const eid = enrollmentFor(i.cours.slug);
                    const isToday = i.date === today;
                    const body = (
                      <>
                        <DateBox date={i.date} tone={k.tone} top={isToday ? "AUJ." : undefined} />
                        <div className="pile" style={{ "--gap": "3px", flex: 1, minWidth: 0 } as React.CSSProperties}>
                          <span className="surtitre" style={{ color: k.tone === "corail" ? "var(--corail-700)" : k.tone === "encre" ? "var(--encre-600)" : undefined }}>
                            {k.label}
                            {i.heure ? ` · ${i.heure.replace(":", " h ").replace(" h 00", " h")}` : ""}
                            {i.incertaine ? " · date à confirmer" : ""}
                          </span>
                          <strong style={{ fontSize: 16 }}>{i.titre}</strong>
                          <span className="discret">{[i.detail, (dashboard.data?.cours.length ?? 0) > 1 ? i.cours.titre : null].filter(Boolean).join(" · ")}</span>
                        </div>
                        {i.type === "rendu" && <StatusBadge statut={i.statut} />}
                      </>
                    );
                    return i.type === "rendu" && eid && i.refId ? (
                      <Link key={i.type + i.date + i.titre} to={`/suivi/${eid}/rendus/${i.refId}`} className="ligne-item" style={{ textDecoration: "none", color: "inherit" }}>
                        {body}
                      </Link>
                    ) : (
                      <div key={i.type + i.date + i.titre} className="ligne-item">
                        {body}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
