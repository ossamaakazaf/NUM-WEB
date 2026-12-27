"use client";

// Animation d'accueil : « NUMEWEB » se dessine, puis le N et le W se rejoignent
// pour former le logo. Jouée une fois par session, sur la page d'accueil, et
// jamais pour les visiteurs qui demandent moins d'animations. Un clic la passe.

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LOGO, chemin } from "./trace";

export const CLE_INTRO = "nw-intro-vue";

const H = 90; // haut des lettres
const B = 190; // bas des lettres
// Positions des lettres (gauche) dans un cadre de 640 × 320
const X = { N: 49, U: 125, M: 201, E1: 291, W: 359, E2: 469, B: 537 };

const N = [
  [X.N, B],
  [X.N, H],
  [X.N + 56, B],
  [X.N + 56, H],
];
const W = [
  [X.W, H],
  [X.W + 22, B],
  [X.W + 45, 120],
  [X.W + 68, B],
  [X.W + 90, H],
];
// Le N devient la première moitié du logo, le W la seconde : ils se rejoignent au centre
const N_FIN = LOGO.slice(0, 4);
const W_FIN = LOGO.slice(2);

const u = X.U, m = X.M, b = X.B;
const AUTRES = [
  `M${u},${H} L${u},155 Q${u},${B} ${u + 28},${B} Q${u + 56},${B} ${u + 56},155 L${u + 56},${H}`,
  `M${m},${B} L${m},${H} L${m + 35},150 L${m + 70},${H} L${m + 70},${B}`,
  ...[X.E1, X.E2].map((e) => `M${e + 48},${H} L${e},${H} L${e},${B} L${e + 48},${B} M${e},140 L${e + 40},140`),
  `M${b},${H} L${b},${B} L${b + 30},${B} Q${b + 54},${B} ${b + 54},165 Q${b + 54},140 ${b + 28},140 L${b},140 ` +
    `M${b + 28},140 Q${b + 50},140 ${b + 50},115 Q${b + 50},${H} ${b + 26},${H} L${b},${H}`,
];
// Ordre d'apparition des lettres : N U M E W E B
const ORDRE = { N: 0, U: 1, M: 2, E1: 3, W: 4, E2: 5, B: 6 };
const RETARDS_AUTRES = [ORDRE.U, ORDRE.M, ORDRE.E1, ORDRE.E2, ORDRE.B];

const MORPH_DEBUT = 1250;
const MORPH_DUREE = 850;
const SORTIE = 3050;
const FIN = 3600;

const adoucir = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const melange = (a, z, t) => a.map(([x, y], i) => [x + (z[i][0] - x) * t, y + (z[i][1] - y) * t]);

export default function Intro() {
  const pathname = usePathname();
  const [etat, setEtat] = useState("attente"); // attente → anime → sortie → fini
  const refN = useRef(null);
  const refW = useRef(null);

  useEffect(() => {
    if (pathname !== "/") return undefined;
    const html = document.documentElement;
    let dejaVue = html.classList.contains("nw-sans-intro");
    try {
      dejaVue = dejaVue || Boolean(sessionStorage.getItem(CLE_INTRO));
    } catch {}
    if (dejaVue) {
      queueMicrotask(() => setEtat("fini"));
      return undefined;
    }
    try {
      sessionStorage.setItem(CLE_INTRO, "1");
    } catch {}
    html.classList.add("nw-intro-active");
    queueMicrotask(() => setEtat("anime"));

    const t0 = performance.now();
    let raf;
    const image = (t) => {
      const p = Math.min(1, Math.max(0, (t - t0 - MORPH_DEBUT) / MORPH_DUREE));
      const k = adoucir(p);
      const largeur = String(14 + 8 * k);
      if (refN.current) {
        refN.current.setAttribute("d", chemin(melange(N, N_FIN, k)));
        refN.current.setAttribute("stroke-width", largeur);
      }
      if (refW.current) {
        refW.current.setAttribute("d", chemin(melange(W, W_FIN, k)));
        refW.current.setAttribute("stroke-width", largeur);
      }
      if (p < 1) raf = requestAnimationFrame(image);
    };
    raf = requestAnimationFrame(image);
    const sortie = setTimeout(() => setEtat("sortie"), SORTIE);
    const fin = setTimeout(() => setEtat("fini"), FIN);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(sortie);
      clearTimeout(fin);
      html.classList.remove("nw-intro-active");
    };
  }, [pathname]);

  useEffect(() => {
    if (etat !== "fini") return;
    document.documentElement.classList.remove("nw-intro-active");
    document.documentElement.classList.add("nw-sans-intro");
  }, [etat]);

  function passer() {
    setEtat("sortie");
    setTimeout(() => setEtat("fini"), 450);
  }

  if (pathname !== "/" || etat === "fini") return null;

  return (
    <div className={`nw-intro ${etat}`} onClick={passer} role="presentation">
      <div className="nw-intro-halo" aria-hidden="true" />
      <svg className="nw-intro-svg" viewBox="0 0 640 320" translate="no" aria-hidden="true">
        <defs>
          <linearGradient id="nw-intro-degrade" x1="150" y1="0" x2="490" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#7dd3fc" />
            <stop offset="1" stopColor="#3b82f6" />
          </linearGradient>
          <filter id="nw-intro-lueur" x="-20%" y="-40%" width="140%" height="180%">
            <feGaussianBlur stdDeviation="7" result="flou" />
            <feMerge>
              <feMergeNode in="flou" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <g
          fill="none"
          stroke="url(#nw-intro-degrade)"
          strokeWidth="14"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter="url(#nw-intro-lueur)"
        >
          {AUTRES.map((d, i) => (
            <path
              key={i}
              d={d}
              pathLength="1"
              className="nw-intro-lettre nw-intro-autre"
              style={{ "--i": RETARDS_AUTRES[i] }}
            />
          ))}
          <path ref={refN} d={chemin(N)} pathLength="1" className="nw-intro-lettre" style={{ "--i": ORDRE.N }} />
          <path ref={refW} d={chemin(W)} pathLength="1" className="nw-intro-lettre" style={{ "--i": ORDRE.W }} />
          {[LOGO[0], LOGO[6]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="13" className="nw-intro-noeud" fill="#0b1630" strokeWidth="8" />
          ))}
        </g>
        <text x="326" y="262" textAnchor="middle" className="nw-intro-nom">
          NUMEWEB
        </text>
      </svg>
      <button type="button" className="nw-intro-passer" onClick={passer}>
        Passer
      </button>
    </div>
  );
}
