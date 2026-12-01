/** Illustrations à plat, sans visage, dans la palette d'Acadmy (reprises de la maquette V3). */

export type Scene = "bureau" | "lecture" | "conference" | "groupe";

export function Illustration({ scene, decorative = false }: { scene: Scene; decorative?: boolean }) {
  switch (scene) {
    case "bureau":
      return (
        <svg viewBox="0 0 400 300" width="100%" style={{ display: "block" }} role={decorative ? undefined : "img"} aria-hidden={decorative || undefined} aria-label={decorative ? undefined : "Une étudiante travaille sur son ordinateur, Gribouille assis sur le bureau"}>
        <circle cx="200" cy="160" r="135" fill="#F1F2FD" />
        <rect x="58" y="44" width="92" height="82" rx="6" fill="#E1E4FA" />
        <path d="M104 44 V126 M58 85 H150" stroke="#FFFFFF" strokeWidth="4" />
        <rect x="262" y="70" width="96" height="6" rx="3" fill="#C3C8F4" />
        <rect x="270" y="40" width="10" height="30" rx="2" fill="#2F3CC9" />
        <rect x="283" y="46" width="9" height="24" rx="2" fill="#C3C8F4" />
        <rect x="295" y="36" width="11" height="34" rx="2" fill="#1A1A2E" />
        <rect x="309" y="44" width="9" height="26" rx="2" fill="#E8603C" />
        <path d="M324 70 L334 42 L342 45 L332 72 Z" fill="#2129A0" />
        <path d="M186 200 L184 140 Q184 128 196 126 L226 126 Q238 128 238 140 L236 200 Z" fill="#2F3CC9" />
        <rect x="203" y="114" width="14" height="14" rx="4" fill="#F1C7A6" />
        <circle cx="210" cy="100" r="20" fill="#F1C7A6" />
        <path d="M189 104 Q186 78 210 78 Q236 78 232 108 Q238 124 228 132 Q230 112 222 96 Q206 100 196 94 Q192 100 189 104 Z" fill="#1A1A2E" />
        <path d="M190 150 Q176 172 186 190" fill="none" stroke="#2F3CC9" strokeWidth="14" strokeLinecap="round" />
        <path d="M232 150 Q246 172 236 190" fill="none" stroke="#2F3CC9" strokeWidth="14" strokeLinecap="round" />
        <rect x="172" y="152" width="78" height="48" rx="5" fill="#D9D9E3" />
        <path d="M211 166 C 209 172 203 176 203 182 C 203 186 207 189 211 189 C 215 189 219 186 219 182 C 219 176 213 172 211 166 Z" fill="#2F3CC9" />
        <rect x="62" y="200" width="284" height="10" rx="3" fill="#1A1A2E" />
        <rect x="84" y="210" width="8" height="66" rx="2" fill="#1A1A2E" />
        <rect x="316" y="210" width="8" height="66" rx="2" fill="#1A1A2E" />
        <rect x="112" y="182" width="18" height="18" rx="3" fill="#E8603C" />
        <path d="M130 186 Q138 188 130 196" fill="none" stroke="#E8603C" strokeWidth="3" />
        <path d="M112 176 Q116 170 114 164 M120 176 Q124 170 122 164" fill="none" stroke="#C3C8F4" strokeWidth="2" strokeLinecap="round" />
        <g transform="translate(268 160) scale(0.25)">
        <path d="M84 16 C 78 36, 36 66, 36 100 C 36 126, 56 144, 80 144 C 104 144, 124 126, 124 100 C 124 70, 96 46, 84 16 Z" fill="#2F3CC9" stroke="#1A1A2E" strokeWidth="5" />
        <ellipse cx="66" cy="98" rx="10" ry="11" fill="#FFFFFF" /><ellipse cx="94" cy="98" rx="10" ry="11" fill="#FFFFFF" />
        <circle cx="68" cy="100" r="5.5" fill="#1A1A2E" /><circle cx="96" cy="100" r="5.5" fill="#1A1A2E" />
        </g>
        <rect x="300" y="176" width="20" height="24" rx="3" fill="#C3C8F4" />
        <path d="M310 176 Q296 160 300 146 Q312 158 310 176 Q318 156 330 150 Q330 168 310 176" fill="#2129A0" />
        <rect x="40" y="276" width="320" height="4" rx="2" fill="#D9D9E3" />
        </svg>
      );
    case "lecture":
      return (
        <svg viewBox="0 0 400 300" width="100%" style={{ display: "block" }} role={decorative ? undefined : "img"} aria-hidden={decorative || undefined} aria-label={decorative ? undefined : "Un étudiant lit dans un fauteuil sous une lampe"}>
        <circle cx="200" cy="160" r="135" fill="#F1F2FD" />
        <path d="M300 92 L360 92 L330 250 L300 250 Z" fill="#FFFFFF" opacity="0.7" />
        <path d="M318 70 L342 70 L352 94 L308 94 Z" fill="#2F3CC9" />
        <rect x="328" y="94" width="4" height="170" fill="#1A1A2E" />
        <ellipse cx="330" cy="266" rx="20" ry="5" fill="#1A1A2E" />
        <rect x="118" y="100" width="156" height="120" rx="30" fill="#C3C8F4" />
        <rect x="98" y="160" width="36" height="86" rx="16" fill="#C3C8F4" />
        <rect x="258" y="160" width="36" height="86" rx="16" fill="#C3C8F4" />
        <rect x="124" y="196" width="144" height="46" rx="14" fill="#E1E4FA" />
        <rect x="112" y="244" width="8" height="22" rx="2" fill="#1A1A2E" />
        <rect x="272" y="244" width="8" height="22" rx="2" fill="#1A1A2E" />
        <path d="M168 206 L232 206 L262 246 L248 252 L222 222 L170 222 Z" fill="#1A1A2E" />
        <ellipse cx="258" cy="252" rx="12" ry="6" fill="#E8603C" />
        <path d="M166 210 L164 146 Q164 132 178 130 L214 130 Q228 132 228 146 L226 210 Z" fill="#2F3CC9" />
        <rect x="189" y="116" width="14" height="16" rx="4" fill="#8D5A3B" />
        <circle cx="196" cy="100" r="20" fill="#8D5A3B" />
        <path d="M176 100 Q176 78 196 78 Q218 78 216 100 Q212 88 196 88 Q182 88 176 100 Z" fill="#1A1A2E" />
        <path d="M200 168 L172 160 L172 196 L200 204 Z" fill="#FFFFFF" />
        <path d="M200 168 L228 160 L228 196 L200 204 Z" fill="#F5F5F9" />
        <path d="M170 158 L170 198 L200 206 L230 198 L230 158" fill="none" stroke="#E8603C" strokeWidth="4" strokeLinejoin="round" />
        <path d="M178 172 L194 176 M178 180 L194 184 M206 176 L222 172 M206 184 L222 180" stroke="#C3C8F4" strokeWidth="2" strokeLinecap="round" />
        <path d="M168 150 Q156 178 172 188" fill="none" stroke="#2F3CC9" strokeWidth="13" strokeLinecap="round" />
        <path d="M226 150 Q238 178 228 188" fill="none" stroke="#2F3CC9" strokeWidth="13" strokeLinecap="round" />
        <rect x="46" y="244" width="60" height="12" rx="2" fill="#2F3CC9" />
        <rect x="52" y="232" width="52" height="12" rx="2" fill="#D9D9E3" />
        <rect x="48" y="220" width="56" height="12" rx="2" fill="#1A1A2E" />
        <rect x="40" y="266" width="320" height="4" rx="2" fill="#D9D9E3" />
        </svg>
      );
    case "conference":
      return (
        <svg viewBox="0 0 400 300" width="100%" style={{ display: "block" }} role={decorative ? undefined : "img"} aria-hidden={decorative || undefined} aria-label={decorative ? undefined : "Une conférencière présente un graphique devant un public"}>
        <rect x="0" y="0" width="400" height="300" rx="20" fill="#F1F2FD" />
        <rect x="44" y="34" width="200" height="124" rx="8" fill="#FFFFFF" stroke="#D9D9E3" strokeWidth="3" />
        <rect x="70" y="112" width="20" height="30" rx="2" fill="#C3C8F4" />
        <rect x="100" y="96" width="20" height="46" rx="2" fill="#C3C8F4" />
        <rect x="130" y="80" width="20" height="62" rx="2" fill="#2F3CC9" />
        <rect x="160" y="62" width="20" height="80" rx="2" fill="#2F3CC9" />
        <path d="M66 100 L110 84 L140 70 L196 50 L220 46" fill="none" stroke="#E8603C" strokeWidth="3" strokeLinecap="round" />
        <rect x="44" y="164" width="200" height="4" fill="#D9D9E3" />
        <path d="M286 192 L284 132 Q284 118 298 116 L322 116 Q336 118 336 132 L334 192 Z" fill="#2F3CC9" />
        <rect x="302" y="102" width="14" height="16" rx="4" fill="#C68B59" />
        <circle cx="309" cy="88" r="18" fill="#C68B59" />
        <path d="M290 92 Q288 68 310 68 Q330 68 328 90 L328 112 Q320 104 320 90 Q308 86 296 90 L292 110 Q288 104 290 92 Z" fill="#5B3A29" />
        <path d="M288 136 Q262 128 248 112" fill="none" stroke="#2F3CC9" strokeWidth="12" strokeLinecap="round" />
        <circle cx="246" cy="110" r="6" fill="#C68B59" />
        <path d="M270 176 L350 176 L342 250 L278 250 Z" fill="#1A1A2E" />
        <rect x="262" y="168" width="96" height="12" rx="3" fill="#1A1A2E" />
        <path d="M40 300 L40 262 Q40 240 66 240 L114 240 Q140 240 140 262 L140 300 Z" fill="#C3C8F4" />
        <circle cx="90" cy="222" r="24" fill="#1A1A2E" />
        <path d="M150 300 L150 270 Q150 250 172 250 L212 250 Q234 250 234 270 L234 300 Z" fill="#2F3CC9" />
        <circle cx="192" cy="234" r="21" fill="#F1C7A6" />
        <path d="M171 236 Q170 212 192 212 Q214 212 213 236 Q206 224 192 224 Q178 224 171 236 Z" fill="#5B3A29" />
        <path d="M244 300 L244 274 Q244 256 264 256 L300 256 Q320 256 320 274 L320 300 Z" fill="#D9D9E3" />
        <circle cx="282" cy="242" r="19" fill="#8D5A3B" />
        <circle cx="282" cy="234" r="16" fill="#1A1A2E" />
        </svg>
      );
    case "groupe":
      return (
        <svg viewBox="0 0 400 300" width="100%" style={{ display: "block" }} role={decorative ? undefined : "img"} aria-hidden={decorative || undefined} aria-label={decorative ? undefined : "Trois étudiants discutent autour d'un cours"}>
        <circle cx="200" cy="160" r="135" fill="#F1F2FD" />
        <rect x="150" y="30" width="100" height="44" rx="12" fill="#FFFFFF" stroke="#D9D9E3" strokeWidth="3" />
        <path d="M190 74 L200 88 L208 74" fill="#FFFFFF" stroke="#D9D9E3" strokeWidth="3" strokeLinejoin="round" />
        <rect x="166" y="44" width="44" height="6" rx="3" fill="#2F3CC9" />
        <rect x="166" y="56" width="66" height="6" rx="3" fill="#C3C8F4" />
        <path d="M78 276 L80 168 Q80 150 98 148 L122 148 Q140 150 140 168 L142 276 Z" fill="#C3C8F4" />
        <rect x="102" y="134" width="14" height="16" rx="4" fill="#F1C7A6" />
        <circle cx="110" cy="118" r="20" fill="#F1C7A6" />
        <path d="M90 120 Q88 96 110 96 Q132 96 130 118 Q124 108 110 108 Q96 108 90 120 Z" fill="#E8603C" />
        <path d="M168 276 L170 160 Q170 142 188 140 L214 140 Q232 142 232 160 L234 276 Z" fill="#2F3CC9" />
        <rect x="194" y="126" width="14" height="16" rx="4" fill="#8D5A3B" />
        <circle cx="201" cy="110" r="20" fill="#8D5A3B" />
        <path d="M181 112 Q180 88 201 88 Q222 88 221 112 Q214 98 201 98 Q188 98 181 112 Z" fill="#1A1A2E" />
        <rect x="182" y="176" width="40" height="30" rx="4" fill="#D9D9E3" />
        <path d="M176 168 Q172 190 184 196 M226 168 Q230 190 220 196" fill="none" stroke="#2F3CC9" strokeWidth="12" strokeLinecap="round" />
        <path d="M262 276 L264 172 Q264 154 282 152 L304 152 Q322 154 322 172 L324 276 Z" fill="#1A1A2E" />
        <rect x="286" y="138" width="14" height="16" rx="4" fill="#C68B59" />
        <circle cx="293" cy="122" r="20" fill="#C68B59" />
        <path d="M273 124 Q272 100 293 100 Q314 100 313 124 L314 146 Q306 136 306 122 Q293 114 280 122 L276 144 Q271 136 273 124 Z" fill="#5B3A29" />
        <rect x="40" y="276" width="320" height="4" rx="2" fill="#D9D9E3" />
        </svg>
      );
  }
}
