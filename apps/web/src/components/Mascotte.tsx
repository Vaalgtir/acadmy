import { useEffect, useState } from "react";

/**
 * Gribouille, la mascotte : une goutte d'encre qui incarne l'enseignant IA.
 * Animations SVG natives et discrètes (respiration, clignement) ; les gestes plus amples (coucou,
 * fête, réveil) sont réservés aux moments rares. Tout s'arrête si l'utilisateur réduit les animations.
 */

export type Pose = "content" | "coucou" | "lit" | "reflechit" | "bravo" | "attention" | "pause";

const NUIT = "#1A1A2E";
const ENCRE = "#2F3CC9";
const CORAIL = "#E8603C";
const PERVENCHE = "#C3C8F4";

const LABELS: Record<Pose, string> = {
  content: "Gribouille sourit",
  coucou: "Gribouille fait coucou",
  lit: "Gribouille lit un livre",
  reflechit: "Gribouille réfléchit",
  bravo: "Gribouille fait la fête",
  attention: "Gribouille montre un réveil",
  pause: "Gribouille dort",
};

function useReducedMotion() {
  const [reduce, setReduce] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduce(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduce;
}

const EASE = "0.45 0 0.55 1";

export function Mascotte({ pose = "content", size = 120, anime = true, decorative = false }: { pose?: Pose; size?: number; anime?: boolean; decorative?: boolean }) {
  const reduce = useReducedMotion();
  const anim = anime && !reduce;
  const joie = pose === "bravo";
  const dodo = pose === "pause";
  const yeuxOuverts = !joie && !dodo;

  let pupil = { x1: 68, x2: 96, y: 100 };
  if (pose === "lit") pupil = { x1: 66, x2: 94, y: 104 };
  if (pose === "reflechit") pupil = { x1: 63, x2: 91, y: 94 };
  if (pose === "attention") pupil = { x1: 70, x2: 98, y: 98 };

  const brasGauche = pose !== "bravo" && pose !== "lit";
  const brasDroit = pose === "content" || pose === "pause";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 160 160"
      role={decorative ? undefined : "img"}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : LABELS[pose]}
      style={{ display: "block", overflow: "visible", flexShrink: 0 }}
    >
      <g>
        {anim && (
          <animateTransform attributeName="transform" type="translate" values="0 0;0 -3;0 0" dur="3.2s" repeatCount="indefinite" calcMode="spline" keyTimes="0;0.5;1" keySplines={`${EASE};${EASE}`} />
        )}
        <g>
          {anim && joie && (
            <animateTransform attributeName="transform" type="translate" values="0 0;0 -10;0 0" dur="0.55s" repeatCount="3" calcMode="spline" keyTimes="0;0.5;1" keySplines={`0.23 1 0.32 1;${EASE}`} />
          )}

          {joie && (
            <g stroke={NUIT} strokeWidth="2">
              <rect x="22" y="30" width="8" height="8" rx="2" fill={CORAIL} transform="rotate(20 26 34)" />
              <rect x="128" y="24" width="8" height="8" rx="2" fill={PERVENCHE} transform="rotate(-15 132 28)" />
              <circle cx="140" cy="56" r="4.5" fill={ENCRE} />
              <circle cx="16" cy="62" r="4" fill="#FFFFFF" />
              <path d="M112 10 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill={CORAIL} strokeLinejoin="round" />
            </g>
          )}

          {pose === "reflechit" && (
            <g fill="#FFFFFF" stroke={NUIT}>
              <circle cx="122" cy="44" r="4" strokeWidth="2" />
              <circle cx="132" cy="30" r="6" strokeWidth="2" />
              <circle cx="146" cy="12" r="12" strokeWidth="2.5" />
              <text x="146" y="18" textAnchor="middle" fontFamily="Bricolage Grotesque, sans-serif" fontWeight="800" fontSize="17" fill={ENCRE} stroke="none">
                ?
              </text>
            </g>
          )}

          {dodo && (
            <g fontFamily="Bricolage Grotesque, sans-serif" fontWeight="800" fill={ENCRE}>
              <text x="112" y="40" fontSize="14">
                z{anim && <animate attributeName="opacity" values="0;1;0" dur="2.4s" repeatCount="indefinite" />}
              </text>
              <text x="124" y="26" fontSize="19">
                Z{anim && <animate attributeName="opacity" values="0;1;0" dur="2.4s" begin="0.6s" repeatCount="indefinite" />}
              </text>
            </g>
          )}

          <ellipse cx="66" cy="146" rx="11" ry="5" fill={NUIT} />
          <ellipse cx="94" cy="146" rx="11" ry="5" fill={NUIT} />
          <path
            d="M84 16 C 78 36, 36 66, 36 100 C 36 126, 56 144, 80 144 C 104 144, 124 126, 124 100 C 124 70, 96 46, 84 16 Z"
            fill={ENCRE}
            stroke={NUIT}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <path d="M84 16 Q 90 6 101 9" fill="none" stroke={NUIT} strokeWidth="3.5" strokeLinecap="round" />
          <ellipse cx="54" cy="96" rx="6" ry="12" fill="#FFFFFF" opacity="0.28" transform="rotate(18 54 96)" />

          {yeuxOuverts && (
            <g>
              {[66, 94].map((cx) => (
                <ellipse key={cx} cx={cx} cy="98" rx="10" ry="11" fill="#FFFFFF" stroke={NUIT} strokeWidth="2.5">
                  <animate attributeName="ry" values="11;11;1;11" keyTimes="0;0.93;0.965;1" dur="4.6s" repeatCount="indefinite" />
                </ellipse>
              ))}
              {[pupil.x1, pupil.x2].map((cx) => (
                <ellipse key={cx} cx={cx} cy={pupil.y} rx="5.5" ry="5.5" fill={NUIT}>
                  <animate attributeName="ry" values="5.5;5.5;0.6;5.5" keyTimes="0;0.93;0.965;1" dur="4.6s" repeatCount="indefinite" />
                </ellipse>
              ))}
              <circle cx={pupil.x1 + 2} cy={pupil.y - 3} r="1.8" fill="#FFFFFF" />
              <circle cx={pupil.x2 + 2} cy={pupil.y - 3} r="1.8" fill="#FFFFFF" />
            </g>
          )}
          {joie && (
            <g fill="none" stroke={NUIT} strokeWidth="3.5" strokeLinecap="round">
              <path d="M57 101 Q66 89 75 101" />
              <path d="M85 101 Q94 89 103 101" />
            </g>
          )}
          {dodo && (
            <g fill="none" stroke={NUIT} strokeWidth="3.5" strokeLinecap="round">
              <path d="M57 98 Q66 106 75 98" />
              <path d="M85 98 Q94 106 103 98" />
            </g>
          )}

          <ellipse cx="52" cy="115" rx="7" ry="4.5" fill="#FF9EB5" />
          <ellipse cx="108" cy="115" rx="7" ry="4.5" fill="#FF9EB5" />

          {pose === "bravo" || pose === "attention" ? (
            <path d="M71 114 Q80 130 89 114 Z" fill={NUIT} stroke={NUIT} strokeWidth="2" strokeLinejoin="round" />
          ) : (
            <path d="M71 115 Q80 124 89 115" fill="none" stroke={NUIT} strokeWidth="3.5" strokeLinecap="round" />
          )}

          <g fill="none" stroke={NUIT} strokeWidth="5" strokeLinecap="round">
            {brasGauche && <path d="M38 110 Q27 116 25 127" />}
            {brasDroit && <path d="M122 110 Q133 116 135 127" />}
            {joie && (
              <>
                <path d="M40 104 Q27 90 24 72" />
                <path d="M120 104 Q133 90 136 72" />
              </>
            )}
          </g>

          {pose === "coucou" && (
            <g>
              {anim && (
                <animateTransform
                  attributeName="transform"
                  type="rotate"
                  values="0 121 106;-22 121 106;0 121 106;-22 121 106;0 121 106"
                  dur="1.4s"
                  begin="0.3s"
                  repeatCount="2"
                  calcMode="spline"
                  keyTimes="0;0.25;0.5;0.75;1"
                  keySplines={[EASE, EASE, EASE, EASE].join(";")}
                />
              )}
              <path d="M121 106 Q135 94 138 76" fill="none" stroke={NUIT} strokeWidth="5" strokeLinecap="round" />
              <circle cx="138.5" cy="72" r="5.5" fill={ENCRE} stroke={NUIT} strokeWidth="2.5" />
            </g>
          )}

          {pose === "lit" && (
            <g>
              <g fill="none" stroke={NUIT} strokeWidth="3" strokeLinecap="round">
                <circle cx="66" cy="99" r="14" />
                <circle cx="94" cy="99" r="14" />
              </g>
              <path d="M48 116 L80 123 L112 116 L112 143 L80 150 L48 143 Z" fill={CORAIL} stroke={NUIT} strokeWidth="3" strokeLinejoin="round" />
              <path d="M53 116 L80 122 L80 145 L53 139 Z" fill="#FFFFFF" stroke={NUIT} strokeWidth="2.5" strokeLinejoin="round" />
              <path d="M80 122 L107 116 L107 139 L80 145 Z" fill="#FFFFFF" stroke={NUIT} strokeWidth="2.5" strokeLinejoin="round" />
              <path d="M58 125 L74 128 M58 131 L74 134 M86 128 L102 125 M86 134 L102 131" stroke={PERVENCHE} strokeWidth="2" strokeLinecap="round" />
              <path d="M38 108 Q42 118 50 122 M122 108 Q118 118 110 122" fill="none" stroke={NUIT} strokeWidth="5" strokeLinecap="round" />
            </g>
          )}

          {pose === "reflechit" && (
            <g>
              <path d="M122 110 Q120 126 100 128" fill="none" stroke={NUIT} strokeWidth="5" strokeLinecap="round" />
              <circle cx="98" cy="127" r="5.5" fill={ENCRE} stroke={NUIT} strokeWidth="2.5" />
            </g>
          )}

          {pose === "attention" && (
            <g>
              <ellipse cx="44" cy="70" rx="4.5" ry="7" fill={PERVENCHE} stroke={NUIT} strokeWidth="2" />
              <g>
                {anim && <animateTransform attributeName="transform" type="rotate" values="-6 137 108;6 137 108;-6 137 108" dur="0.5s" repeatCount="6" />}
                <path d="M128 92 L124 86 M146 92 L150 86" stroke={NUIT} strokeWidth="3.5" strokeLinecap="round" />
                <circle cx="137" cy="108" r="15" fill={CORAIL} stroke={NUIT} strokeWidth="3" />
                <path d="M137 99 L137 108 L143 112" fill="none" stroke={NUIT} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
              </g>
              <path d="M122 112 Q126 112 124 110" fill="none" stroke={NUIT} strokeWidth="5" strokeLinecap="round" />
            </g>
          )}
        </g>
      </g>
    </svg>
  );
}

/** Le logo : la goutte de Gribouille et le mot « acadmy ». */
export function Goutte({ size = 26 }: { size?: number }) {
  return (
    <svg aria-hidden width={size * 0.87} height={size} viewBox="30 10 100 140">
      <path d="M84 16 C 78 36, 36 66, 36 100 C 36 126, 56 144, 80 144 C 104 144, 124 126, 124 100 C 124 70, 96 46, 84 16 Z" fill={ENCRE} />
    </svg>
  );
}
