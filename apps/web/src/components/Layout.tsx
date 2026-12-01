import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { signOut, useSession } from "../lib/auth";
import { useAiTeacher } from "../lib/queries";
import { Icon } from "./Icon";
import { Goutte, Mascotte } from "./Mascotte";

const NAV = [
  { to: "/tableau-de-bord", label: "Tableau de bord", court: "Aujourd'hui", icon: "accueil" },
  { to: "/cours", label: "Mes cours", court: "Cours", icon: "cours" },
  { to: "/calendrier", label: "Calendrier", court: "Calendrier", icon: "calendrier" },
  { to: "/rendus", label: "Rendus", court: "Rendus", icon: "rendus" },
  { to: "/bibliotheque", label: "Bibliothèque", court: "Bibliothèque", icon: "bibliotheque" },
] as const;

export function Logo({ to = "/" }: { to?: string }) {
  return (
    <Link to={to} className="logo" aria-label="Acadmy, accueil">
      <Goutte />
      acadmy
    </Link>
  );
}

function ProfileMenu({ name }: { name: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const location = useLocation();
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div className="menu-profil" ref={ref}>
      <button type="button" className="avatar" aria-haspopup="menu" aria-expanded={open} aria-label="Mon compte" onClick={() => setOpen((v) => !v)}>
        {name.charAt(0).toUpperCase()}
      </button>
      {open && (
        <div className="menu-profil-liste" role="menu">
          <span className="discret" style={{ padding: "8px 12px" }}>
            {name}
          </span>
          <Link role="menuitem" to="/enseignant-ia">
            Mon enseignant IA
          </Link>
          <Link role="menuitem" to="/cours">
            Mes cours et imports
          </Link>
          <button
            role="menuitem"
            type="button"
            onClick={async () => {
              await signOut();
              qc.clear();
              navigate("/");
            }}
          >
            Se déconnecter
          </button>
        </div>
      )}
    </div>
  );
}

/** Coquille de l'application connectée : en-tête sur ordinateur, navigation basse sur téléphone. */
export function AppLayout() {
  const { data: session } = useSession();
  const { data: teacher } = useAiTeacher();
  const connected = !!teacher?.jeton?.derniereUtilisation;
  return (
    <div className="avec-nav-mobile">
      <header className="entete">
        <div className="conteneur entete-inner">
          <Logo to="/tableau-de-bord" />
          <nav className="nav-principale" aria-label="Navigation principale">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to}>
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="ligne" style={{ "--gap": "14px", flexWrap: "nowrap" } as React.CSSProperties}>
            <NavLink to="/enseignant-ia" className="pastille-ia" aria-label={`${teacher?.nom ?? "Gribouille"}, ${connected ? "connecté" : "pas encore connecté"}`}>
              <Mascotte pose="content" size={30} anime={false} decorative />
              <span className="nom">{teacher?.nom ?? "Gribouille"}</span>
              <span className={`point ${connected ? "vert" : ""}`} />
            </NavLink>
            <ProfileMenu name={session?.user.name ?? ""} />
          </div>
        </div>
      </header>
      <Outlet />
      <nav className="nav-mobile" aria-label="Navigation">
        {NAV.filter((n) => n.to !== "/bibliotheque").map((n) => (
          <NavLink key={n.to} to={n.to}>
            <Icon name={n.icon} size={22} stroke={2.2} />
            {n.court}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
